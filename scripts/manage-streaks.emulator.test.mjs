import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-kairos-phase1';
const AUTH_EMULATOR = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const FIRESTORE_EMULATOR = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const FUNCTIONS_URL = `http://127.0.0.1:5001/${PROJECT_ID}/us-central1/manageStreaks`;

process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_EMULATOR;
process.env.FIRESTORE_EMULATOR_HOST = FIRESTORE_EMULATOR;

const app = getApps().length > 0 ? getApps()[0] : initializeApp({ projectId: PROJECT_ID });
const adminAuth = getAuth(app);
const db = getFirestore(app);

const DOCENTE_UID = 'docente-st1';
const STUDENT_1_UID = 'student-st1';
const STUDENT_POOR_UID = 'student-st-poor';
const WORLD_ID = 'world-st1';
const COURSE_ID = 'course-st1';

async function clearEmulators() {
  const firestoreRes = await fetch(
    `http://${FIRESTORE_EMULATOR}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
    { method: 'DELETE' }
  );
  assert.equal(firestoreRes.ok, true);

  const authRes = await fetch(
    `http://${AUTH_EMULATOR}/emulator/v1/projects/${PROJECT_ID}/accounts`,
    { method: 'DELETE' }
  );
  assert.equal(authRes.ok, true);
}

async function createAndSignInUser(uid, email, password, role, xpTotal = 350) {
  await adminAuth.createUser({ uid, email, password, displayName: uid });
  await db.collection('users').doc(uid).set({
    email,
    name: uid,
    role,
    world_id: WORLD_ID,
    xp_total: xpTotal,
    is_active: true,
    created_at: Timestamp.now(),
    updated_at: Timestamp.now()
  });

  const signInRes = await fetch(
    `http://${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-api-key`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true })
    }
  );
  assert.equal(signInRes.ok, true);
  const payload = await signInRes.json();
  return payload.idToken;
}

async function callManageStreaks(idToken, data) {
  const response = await fetch(FUNCTIONS_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {})
    },
    body: JSON.stringify({ data })
  });
  const body = await response.json();
  return { status: response.status, body };
}

let docenteToken;
let student1Token;
let poorStudentToken;

before(async () => {
  await clearEmulators();
});

beforeEach(async () => {
  await clearEmulators();

  docenteToken = await createAndSignInUser(DOCENTE_UID, 'docente-st@kairos.test', 'Pass1234!', 'docente', 0);
  student1Token = await createAndSignInUser(STUDENT_1_UID, 's1-st@kairos.test', 'Pass1234!', 'estudiante', 350);
  poorStudentToken = await createAndSignInUser(STUDENT_POOR_UID, 'poor-st@kairos.test', 'Pass1234!', 'estudiante', 50);

  await db.collection('worlds').doc(WORLD_ID).set({
    name: 'Mundo Racha',
    timezone: 'America/La_Paz',
    is_active: true
  });

  await db.collection('courses').doc(COURSE_ID).set({
    name: 'Curso Racha',
    world_id: WORLD_ID,
    docente_id: DOCENTE_UID,
    timezone: 'America/La_Paz',
    is_active: true
  });

  for (const uid of [STUDENT_1_UID, STUDENT_POOR_UID]) {
    await db
      .collection('course_memberships')
      .doc(uid)
      .collection('courses')
      .doc(COURSE_ID)
      .set({
        user_id: uid,
        course_id: COURSE_ID,
        is_active: true
      });
  }
});

test('buyShield enforces XP balance, max 3 shields, and writes atomic ledger entry', async () => {
  const poorRes = await callManageStreaks(poorStudentToken, {
    action: 'buyShield',
    courseId: COURSE_ID
  });
  assert.equal(poorRes.status, 200);
  assert.equal(poorRes.body.result.success, false);

  for (let i = 1; i <= 3; i += 1) {
    const buy = await callManageStreaks(student1Token, {
      action: 'buyShield',
      courseId: COURSE_ID
    });
    assert.equal(buy.status, 200);
    assert.equal(buy.body.result.success, true);
    assert.equal(buy.body.result.shieldCount, i);
  }

  // 4to escudo bloqueado por límite de 3
  const maxBlocked = await callManageStreaks(student1Token, {
    action: 'buyShield',
    courseId: COURSE_ID
  });
  assert.equal(maxBlocked.status, 200);
  assert.equal(maxBlocked.body.result.success, false);

  const userAfter = await db.collection('users').doc(STUDENT_1_UID).get();
  assert.equal(userAfter.data().xp_total, 50); // 350 - 300

  const ledgerDoc = await db
    .collection('course_xp_ledger')
    .doc(`shield_${STUDENT_1_UID}_${COURSE_ID}_1`)
    .get();
  assert.equal(ledgerDoc.exists, true);
  assert.equal(ledgerDoc.data().delta, -100);
});

test('activateShield protects course streak with server clock and blocks double activation', async () => {
  await callManageStreaks(student1Token, {
    action: 'buyShield',
    courseId: COURSE_ID
  });

  const act1 = await callManageStreaks(student1Token, {
    action: 'activateShield',
    courseId: COURSE_ID
  });
  assert.equal(act1.status, 200);
  assert.equal(act1.body.result.success, true);
  assert.equal(act1.body.result.shieldCount, 0);
  assert.match(act1.body.result.shieldActiveUntil, /^\d{4}-\d{2}-\d{2}$/);

  const streakSnap = await db.collection('user_streaks').doc(`${STUDENT_1_UID}_${COURSE_ID}`).get();
  assert.equal(streakSnap.data().shield_active_until, act1.body.result.shieldActiveUntil);
  assert.equal(streakSnap.data().shield_used_dates.length, 1);

  // Ya no tiene escudos / ya activo
  const act2 = await callManageStreaks(student1Token, {
    action: 'activateShield',
    courseId: COURSE_ID
  });
  assert.equal(act2.status, 200);
  assert.equal(act2.body.result.success, false);
});

test('createJustification and revokeJustification enforce roles and update course streak log atomically', async () => {
  const denied = await callManageStreaks(student1Token, {
    action: 'createJustification',
    studentId: STUDENT_1_UID,
    courseId: COURSE_ID,
    absenceDate: '2026-05-15',
    reason: 'Cita médica',
    category: 'medical',
    protectsStreak: true
  });
  assert.equal(denied.status, 403);

  const created = await callManageStreaks(docenteToken, {
    action: 'createJustification',
    studentId: STUDENT_1_UID,
    courseId: COURSE_ID,
    absenceDate: '2026-05-15',
    reason: 'Certificado médico validado',
    category: 'medical',
    protectsStreak: true
  });
  assert.equal(created.status, 200);
  const justId = created.body.result.justificationId;

  const streakAfterCreate = await db.collection('user_streaks').doc(`${STUDENT_1_UID}_${COURSE_ID}`).get();
  assert.equal(streakAfterCreate.data().activity_log[0].date, '2026-05-15');
  assert.equal(streakAfterCreate.data().activity_log[0].justified, true);

  // Revocar justificación
  const revoked = await callManageStreaks(docenteToken, {
    action: 'revokeJustification',
    justificationId: justId,
    revokeReason: 'Documento incorrecto'
  });
  assert.equal(revoked.status, 200);

  const justDoc = await db.collection('absence_justifications').doc(justId).get();
  assert.equal(justDoc.data().status, 'revoked');

  const streakAfterRevoke = await db.collection('user_streaks').doc(`${STUDENT_1_UID}_${COURSE_ID}`).get();
  assert.equal(streakAfterRevoke.data().activity_log[0].justified, false);
});

import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-kairos-phase1';
const AUTH_EMULATOR = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const FIRESTORE_EMULATOR = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const FUNCTIONS_URL = `http://127.0.0.1:5001/${PROJECT_ID}/us-central1/manageAttendance`;

process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_EMULATOR;
process.env.FIRESTORE_EMULATOR_HOST = FIRESTORE_EMULATOR;

const app = getApps().length > 0 ? getApps()[0] : initializeApp({ projectId: PROJECT_ID });
const adminAuth = getAuth(app);
const db = getFirestore(app);

const DOCENTE_UID = 'docente-1';
const STUDENT_1_UID = 'student-1';
const STUDENT_2_UID = 'student-2';
const OUTSIDER_UID = 'student-outsider';
const WORLD_ID = 'world-1';
const COURSE_ID = 'course-1';

async function clearEmulators() {
  const firestoreRes = await fetch(
    `http://${FIRESTORE_EMULATOR}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
    { method: 'DELETE' }
  );
  assert.equal(firestoreRes.ok, true, 'Failed to clear Firestore emulator');

  const authRes = await fetch(
    `http://${AUTH_EMULATOR}/emulator/v1/projects/${PROJECT_ID}/accounts`,
    { method: 'DELETE' }
  );
  assert.equal(authRes.ok, true, 'Failed to clear Auth emulator');
}

async function createAndSignInUser(uid, email, password, role) {
  await adminAuth.createUser({
    uid,
    email,
    password,
    displayName: uid
  });

  await db.collection('users').doc(uid).set({
    email,
    name: uid,
    role,
    world_id: WORLD_ID,
    xp_total: 100,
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
  assert.equal(signInRes.ok, true, `Failed sign-in for ${email}`);
  const payload = await signInRes.json();
  return payload.idToken;
}

async function callManageAttendance(idToken, data) {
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
let student2Token;
let outsiderToken;

before(async () => {
  // Confirm emulator endpoints are reachable
  await clearEmulators();
});

beforeEach(async () => {
  await clearEmulators();

  docenteToken = await createAndSignInUser(DOCENTE_UID, 'docente@kairos.test', 'Pass1234!', 'docente');
  student1Token = await createAndSignInUser(STUDENT_1_UID, 's1@kairos.test', 'Pass1234!', 'estudiante');
  student2Token = await createAndSignInUser(STUDENT_2_UID, 's2@kairos.test', 'Pass1234!', 'estudiante');
  outsiderToken = await createAndSignInUser(OUTSIDER_UID, 'outsider@kairos.test', 'Pass1234!', 'estudiante');

  await db.collection('worlds').doc(WORLD_ID).set({
    name: 'Mundo Test',
    timezone: 'America/La_Paz',
    is_active: true
  });

  await db.collection('courses').doc(COURSE_ID).set({
    name: 'Curso Test',
    world_id: WORLD_ID,
    docente_id: DOCENTE_UID,
    ranking_value_id: 'puntualidad',
    timezone: 'America/La_Paz',
    is_active: true
  });

  await db
    .collection('courses')
    .doc(COURSE_ID)
    .collection('value_settings')
    .doc('puntualidad')
    .set({
      value_id: 'puntualidad',
      is_active: true
    });

  for (const studentUid of [STUDENT_1_UID, STUDENT_2_UID]) {
    await db
      .collection('course_memberships')
      .doc(studentUid)
      .collection('courses')
      .doc(COURSE_ID)
      .set({
        user_id: studentUid,
        course_id: COURSE_ID,
        is_active: true
      });
  }
});

test('createSession rejects students and allows course docente', async () => {
  const denied = await callManageAttendance(student1Token, {
    action: 'createSession',
    courseId: COURSE_ID,
    session_number: 1,
    title: 'Clase 1',
    qr_valid_duration: 15,
    total_students: 2
  });
  assert.equal(denied.status, 403);
  assert.equal(denied.body.error.status, 'PERMISSION_DENIED');

  const created = await callManageAttendance(docenteToken, {
    action: 'createSession',
    courseId: COURSE_ID,
    session_number: 1,
    title: 'Clase 1',
    qr_valid_duration: 15,
    total_students: 2,
    punctuality_deadline_ms: Date.now() + 10 * 60_000
  });
  assert.equal(created.status, 200);
  const session = created.body.result.session;
  assert.equal(session.course_id, COURSE_ID);
  assert.equal(session.status, 'active');
  assert.equal(session.qr_token.length, 16);
  assert.match(session.session_code, /^\d{6}$/);
});

test('rotateQr invalidates previous token and allows attendance with new token', async () => {
  const created = await callManageAttendance(docenteToken, {
    action: 'createSession',
    courseId: COURSE_ID,
    session_number: 1,
    title: 'Clase Rotación',
    qr_valid_duration: 15,
    total_students: 2,
    punctuality_deadline_ms: Date.now() + 10 * 60_000
  });
  const session = created.body.result.session;
  const oldToken = session.qr_token;

  const rotated = await callManageAttendance(docenteToken, {
    action: 'rotateQr',
    sessionId: session.id
  });
  assert.equal(rotated.status, 200);
  const newToken = rotated.body.result.qr_token;
  assert.notEqual(newToken, oldToken);

  const oldScan = await callManageAttendance(student1Token, {
    action: 'recordAttendance',
    qrToken: oldToken
  });
  assert.equal(oldScan.status, 200);
  assert.equal(oldScan.body.result.success, false);
  assert.equal(oldScan.body.result.xp_earned, 0);

  const newScan = await callManageAttendance(student1Token, {
    action: 'recordAttendance',
    qrToken: newToken
  });
  assert.equal(newScan.status, 200);
  assert.equal(newScan.body.result.success, true);
  assert.equal(newScan.body.result.is_punctual, true);
  assert.equal(newScan.body.result.xp_earned, 5);
});

test('recordAttendance executes atomically (XP, counters, course streak) and blocks double scan', async () => {
  const created = await callManageAttendance(docenteToken, {
    action: 'createSession',
    courseId: COURSE_ID,
    session_number: 1,
    title: 'Clase Puntual',
    qr_valid_duration: 15,
    total_students: 2,
    punctuality_deadline_ms: Date.now() + 10 * 60_000
  });
  const session = created.body.result.session;

  // 1. Primer escaneo puntual
  const firstScan = await callManageAttendance(student1Token, {
    action: 'recordAttendance',
    qrToken: session.qr_token
  });
  assert.equal(firstScan.status, 200);
  assert.equal(firstScan.body.result.success, true);
  assert.equal(firstScan.body.result.is_punctual, true);
  assert.equal(firstScan.body.result.xp_earned, 5);
  assert.equal(firstScan.body.result.streak.current_streak, 1);

  // Verificar estado persistido en Firestore
  const sessionDoc = await db.collection('class_sessions').doc(session.id).get();
  assert.equal(sessionDoc.data().punctual_count, 1);
  assert.equal(sessionDoc.data().late_count, 0);
  assert.equal(sessionDoc.data().absent_count, 1);

  const studentDoc = await db.collection('users').doc(STUDENT_1_UID).get();
  assert.equal(studentDoc.data().xp_total, 105);

  const streakDoc = await db.collection('user_streaks').doc(`${STUDENT_1_UID}_${COURSE_ID}`).get();
  assert.equal(streakDoc.exists, true);
  assert.equal(streakDoc.data().course_id, COURSE_ID);
  assert.equal(streakDoc.data().current_streak, 1);
  assert.deepEqual(streakDoc.data().activity_log[0].triggers, ['qr']);

  // Confirmar que NO existe racha global ni por mundo
  const allStreaks = await db.collection('user_streaks').where('user_id', '==', STUDENT_1_UID).get();
  assert.equal(allStreaks.size, 1);

  const skillSnap = await db
    .collection('soft_skills_xp')
    .where('student_id', '==', STUDENT_1_UID)
    .where('course_id', '==', COURSE_ID)
    .where('skill_type', '==', 'puntualidad')
    .get();
  assert.equal(skillSnap.size, 1);
  assert.equal(skillSnap.docs[0].data().total_xp, 5);

  // 2. Doble escaneo debe rechazarse sin duplicar XP ni contadores
  const duplicateScan = await callManageAttendance(student1Token, {
    action: 'recordAttendance',
    sessionCode: session.session_code
  });
  assert.equal(duplicateScan.status, 200);
  assert.equal(duplicateScan.body.result.success, false);
  assert.equal(duplicateScan.body.result.xp_earned, 0);

  const studentDocAfter = await db.collection('users').doc(STUDENT_1_UID).get();
  assert.equal(studentDocAfter.data().xp_total, 105);
  const sessionDocAfter = await db.collection('class_sessions').doc(session.id).get();
  assert.equal(sessionDocAfter.data().punctual_count, 1);
});

test('recordAttendance handles late arrivals, ended sessions, invalid codes, and non-enrolled users', async () => {
  const created = await callManageAttendance(docenteToken, {
    action: 'createSession',
    courseId: COURSE_ID,
    session_number: 2,
    title: 'Clase Tarde',
    qr_valid_duration: 1,
    total_students: 2,
    punctuality_deadline_ms: Date.now() - 60_000
  });
  const session = created.body.result.session;

  // Estudiante 2 llega tarde (usa sessionCode de 6 dígitos)
  const lateScan = await callManageAttendance(student2Token, {
    action: 'recordAttendance',
    sessionCode: session.session_code
  });
  assert.equal(lateScan.status, 200);
  assert.equal(lateScan.body.result.success, true);
  assert.equal(lateScan.body.result.is_punctual, false);
  assert.equal(lateScan.body.result.xp_earned, 0);
  assert.equal(lateScan.body.result.streak.current_streak, 1);

  const sessionDoc = await db.collection('class_sessions').doc(session.id).get();
  assert.equal(sessionDoc.data().late_count, 1);
  assert.equal(sessionDoc.data().punctual_count, 0);

  // Estudiante no inscrito
  const outsiderScan = await callManageAttendance(outsiderToken, {
    action: 'recordAttendance',
    qrToken: session.qr_token
  });
  assert.equal(outsiderScan.status, 200);
  assert.equal(outsiderScan.body.result.success, false);

  // Código inexistente
  const invalidScan = await callManageAttendance(student1Token, {
    action: 'recordAttendance',
    qrToken: 'token-inexistente-123'
  });
  assert.equal(invalidScan.status, 200);
  assert.equal(invalidScan.body.result.success, false);

  // Sesión finalizada
  await db.collection('class_sessions').doc(session.id).update({ status: 'ended' });
  const endedScan = await callManageAttendance(student1Token, {
    action: 'recordAttendance',
    qrToken: session.qr_token
  });
  assert.equal(endedScan.status, 200);
  assert.equal(endedScan.body.result.success, false);
});

test('adjustAttendance corrects late arrival to punctual and voids attendance atomically', async () => {
  const created = await callManageAttendance(docenteToken, {
    action: 'createSession',
    courseId: COURSE_ID,
    session_number: 3,
    title: 'Clase Ajuste',
    qr_valid_duration: 1,
    total_students: 2,
    punctuality_deadline_ms: Date.now() - 60_000
  });
  const session = created.body.result.session;

  const lateScan = await callManageAttendance(student2Token, {
    action: 'recordAttendance',
    qrToken: session.qr_token
  });
  const attendanceId = lateScan.body.result.attendance.id;

  // Estudiante no puede ajustar
  const studentAttempt = await callManageAttendance(student2Token, {
    action: 'adjustAttendance',
    attendanceId,
    adjustmentAction: 'correct_punctuality',
    reason: 'Intento no autorizado'
  });
  assert.equal(studentAttempt.status, 403);

  // Docente corrige puntualidad (+5 XP)
  const corrected = await callManageAttendance(docenteToken, {
    action: 'adjustAttendance',
    attendanceId,
    adjustmentAction: 'correct_punctuality',
    reason: 'Falla de red en el aula confirmada por docente'
  });
  assert.equal(corrected.status, 200);
  assert.equal(corrected.body.result.success, true);
  assert.equal(corrected.body.result.xpDelta, 5);

  const studentAfterCorrect = await db.collection('users').doc(STUDENT_2_UID).get();
  assert.equal(studentAfterCorrect.data().xp_total, 105);

  const sessionAfterCorrect = await db.collection('class_sessions').doc(session.id).get();
  assert.equal(sessionAfterCorrect.data().punctual_count, 1);
  assert.equal(sessionAfterCorrect.data().late_count, 0);

  // Docente anula una asistencia puntual y revierte XP
  await db.collection('class_sessions').doc(session.id).update({
    punctuality_deadline: Timestamp.fromMillis(Date.now() + 10 * 60_000)
  });
  const puntualScan = await callManageAttendance(student1Token, {
    action: 'recordAttendance',
    qrToken: session.qr_token
  });
  const puntualAttendanceId = puntualScan.body.result.attendance.id;

  const voided = await callManageAttendance(docenteToken, {
    action: 'adjustAttendance',
    attendanceId: puntualAttendanceId,
    adjustmentAction: 'void',
    reason: 'Registro erróneo fuera de lista'
  });
  assert.equal(voided.status, 200);
  assert.equal(voided.body.result.xpDelta, -5);

  const student1AfterVoid = await db.collection('users').doc(STUDENT_1_UID).get();
  assert.equal(student1AfterVoid.data().xp_total, 100);
});

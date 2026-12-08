import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-kairos-phase1';
const AUTH_EMULATOR = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const FIRESTORE_EMULATOR = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const FUNCTIONS_URL = `http://127.0.0.1:5001/${PROJECT_ID}/us-central1/manageSoftSkills`;

process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_EMULATOR;
process.env.FIRESTORE_EMULATOR_HOST = FIRESTORE_EMULATOR;

const app = getApps().length > 0 ? getApps()[0] : initializeApp({ projectId: PROJECT_ID });
const adminAuth = getAuth(app);
const db = getFirestore(app);

const DOCENTE_UID = 'docente-ss1';
const STUDENT_1_UID = 'student-ss1';
const OUTSIDER_UID = 'student-ss-out';
const WORLD_ID = 'world-ss1';
const COURSE_ID = 'course-ss1';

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

async function createAndSignInUser(uid, email, password, role) {
  await adminAuth.createUser({ uid, email, password, displayName: uid });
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
  assert.equal(signInRes.ok, true);
  const payload = await signInRes.json();
  return payload.idToken;
}

async function callManageSoftSkills(idToken, data) {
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

before(async () => {
  await clearEmulators();
});

beforeEach(async () => {
  await clearEmulators();

  docenteToken = await createAndSignInUser(DOCENTE_UID, 'docente-ss@kairos.test', 'Pass1234!', 'docente');
  student1Token = await createAndSignInUser(STUDENT_1_UID, 's1-ss@kairos.test', 'Pass1234!', 'estudiante');
  await createAndSignInUser(OUTSIDER_UID, 'out-ss@kairos.test', 'Pass1234!', 'estudiante');

  await db.collection('courses').doc(COURSE_ID).set({
    name: 'Curso Soft Skills',
    world_id: WORLD_ID,
    docente_id: DOCENTE_UID,
    ranking_value_id: 'iniciativa',
    is_active: true
  });

  await db
    .collection('courses')
    .doc(COURSE_ID)
    .collection('value_settings')
    .doc('iniciativa')
    .set({
      course_id: COURSE_ID,
      value_id: 'iniciativa',
      name_snapshot: 'Iniciativa',
      is_active: true
    });

  await db
    .collection('course_memberships')
    .doc(STUDENT_1_UID)
    .collection('courses')
    .doc(COURSE_ID)
    .set({
      user_id: STUDENT_1_UID,
      course_id: COURSE_ID,
      is_active: true
    });
});

test('grantSkillXp enforces permissions, active settings, ranking ledger, and idempotency', async () => {
  // Estudiante no puede otorgar XP
  const denied = await callManageSoftSkills(student1Token, {
    action: 'grantSkillXp',
    studentId: STUDENT_1_UID,
    courseId: COURSE_ID,
    valueId: 'iniciativa',
    xpAmount: 20,
    recognitionReason: 'Propuesta destacada'
  });
  assert.equal(denied.status, 403);

  // Valor no configurado falla
  const unconfigured = await callManageSoftSkills(docenteToken, {
    action: 'grantSkillXp',
    studentId: STUDENT_1_UID,
    courseId: COURSE_ID,
    valueId: 'valor_inexistente',
    xpAmount: 20,
    recognitionReason: 'Motivo válido'
  });
  assert.equal(unconfigured.status, 400);

  // Otorgamiento válido con ranking_value_id='iniciativa'
  const grant1 = await callManageSoftSkills(docenteToken, {
    action: 'grantSkillXp',
    studentId: STUDENT_1_UID,
    courseId: COURSE_ID,
    valueId: 'iniciativa',
    xpAmount: 20,
    recognitionReason: 'Lideró la demo del equipo',
    idempotencyKey: 'grant-init-1'
  });
  assert.equal(grant1.status, 200);
  assert.equal(grant1.body.result.alreadyGranted, false);
  assert.equal(grant1.body.result.xpEarned, 20);
  assert.equal(grant1.body.result.addedToRanking, true);
  assert.equal(grant1.body.result.thermometerAxis, 'proactividad_iniciativa');

  assert.equal((await db.collection('users').doc(STUDENT_1_UID).get()).data().xp_total, 120);

  // Idempotencia ante doble clic
  const grant2 = await callManageSoftSkills(docenteToken, {
    action: 'grantSkillXp',
    studentId: STUDENT_1_UID,
    courseId: COURSE_ID,
    valueId: 'iniciativa',
    xpAmount: 20,
    recognitionReason: 'Lideró la demo del equipo',
    idempotencyKey: 'grant-init-1'
  });
  assert.equal(grant2.status, 200);
  assert.equal(grant2.body.result.alreadyGranted, true);
  assert.equal(grant2.body.result.xpEarned, 0);
  assert.equal((await db.collection('users').doc(STUDENT_1_UID).get()).data().xp_total, 120);
});

test('grantBadgeInsignia validates XP bounds and updates metadata atomically with idempotency', async () => {
  const invalidRange = await callManageSoftSkills(docenteToken, {
    action: 'grantBadgeInsignia',
    studentId: STUDENT_1_UID,
    courseId: COURSE_ID,
    skillType: 'innovacion',
    xpAmount: 250
  });
  assert.equal(invalidRange.status, 400);

  const badge1 = await callManageSoftSkills(docenteToken, {
    action: 'grantBadgeInsignia',
    studentId: STUDENT_1_UID,
    courseId: COURSE_ID,
    skillType: 'innovacion',
    xpAmount: 30,
    innovationLevel: 'disruptivo',
    comment: 'Solución disruptiva',
    idempotencyKey: 'badge-inno-1'
  });
  assert.equal(badge1.status, 200);
  assert.equal(badge1.body.result.alreadyGranted, false);
  assert.equal(badge1.body.result.xpEarned, 30);
  assert.equal(badge1.body.result.thermometerAxis, 'complementario');

  const xpSnap = await db
    .collection('soft_skills_xp')
    .where('student_id', '==', STUDENT_1_UID)
    .where('course_id', '==', COURSE_ID)
    .where('skill_type', '==', 'innovacion')
    .get();
  assert.equal(xpSnap.size, 1);
  assert.equal(xpSnap.docs[0].data().total_xp, 30);
  assert.equal(xpSnap.docs[0].data().metadata.disruptivo_count, 1);
  assert.equal(xpSnap.docs[0].data().metadata.quality_ratio, 100);

  // Reintento idempotente
  const badge2 = await callManageSoftSkills(docenteToken, {
    action: 'grantBadgeInsignia',
    studentId: STUDENT_1_UID,
    courseId: COURSE_ID,
    skillType: 'innovacion',
    xpAmount: 30,
    innovationLevel: 'disruptivo',
    idempotencyKey: 'badge-inno-1'
  });
  assert.equal(badge2.status, 200);
  assert.equal(badge2.body.result.alreadyGranted, true);
});

test('importAsertivaXp enforces permissions and guarantees idempotency across retries', async () => {
  const denied = await callManageSoftSkills(student1Token, {
    action: 'importAsertivaXp',
    importBatchId: 'batch-1',
    fileName: 'asertiva.csv',
    cutoffDate: '2026-01-01',
    minimumCutoffDate: '2026-01-01',
    rows: []
  });
  assert.equal(denied.status, 403);

  const payload = {
    action: 'importAsertivaXp',
    importBatchId: 'batch-asertiva-1',
    fileName: 'asertiva-mayo.csv',
    cutoffDate: '2026-05-01',
    minimumCutoffDate: '2026-01-01',
    rows: [
      {
        rowNumber: 1,
        studentId: STUDENT_1_UID,
        courseId: COURSE_ID,
        xp: 40,
        occurredAt: '2026-05-10T10:00:00.000Z',
        source: 'asertiva',
        activityId: 'act-1'
      },
      {
        rowNumber: 2,
        eventId: 'evt-asertiva-2',
        studentId: STUDENT_1_UID,
        courseId: COURSE_ID,
        xp: 25,
        occurredAt: '2026-05-11T10:00:00.000Z',
        source: 'asertiva',
        activityId: 'act-2'
      },
      {
        rowNumber: 3,
        eventId: 'evt-outsider-3',
        studentId: OUTSIDER_UID,
        courseId: COURSE_ID,
        xp: 15,
        occurredAt: '2026-05-11T10:00:00.000Z',
        source: 'asertiva',
        activityId: 'act-3'
      }
    ]
  };

  const firstImport = await callManageSoftSkills(docenteToken, payload);
  assert.equal(firstImport.status, 200);
  assert.equal(firstImport.body.result.importedCount, 2);
  assert.equal(firstImport.body.result.rejectedCount, 1);
  assert.equal(firstImport.body.result.xpTotal, 65);
  assert.equal((await db.collection('users').doc(STUDENT_1_UID).get()).data().xp_total, 165);

  const deterministicDoc = await db
    .collection('course_xp_ledger')
    .doc(`asertiva_batch-asertiva-1_${STUDENT_1_UID}`)
    .get();
  assert.equal(deterministicDoc.exists, true);
  assert.equal(deterministicDoc.data().delta, 40);

  // Reintento del mismo archivo -> idempotente (0 XP adicional)
  const retryImport = await callManageSoftSkills(docenteToken, payload);
  assert.equal(retryImport.status, 200);
  assert.equal(retryImport.body.result.importedCount, 0);
  assert.equal(retryImport.body.result.alreadyImportedCount, 2);
  assert.equal(retryImport.body.result.rejectedCount, 1);
  assert.equal(retryImport.body.result.xpTotal, 0);
  assert.equal((await db.collection('users').doc(STUDENT_1_UID).get()).data().xp_total, 165);
});

import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-kairos-phase1';
const AUTH_EMULATOR = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const FIRESTORE_EMULATOR = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const FUNCTIONS_URL = `http://127.0.0.1:5001/${PROJECT_ID}/us-central1/manageDailyMissions`;

process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_EMULATOR;
process.env.FIRESTORE_EMULATOR_HOST = FIRESTORE_EMULATOR;

const app = getApps().length > 0 ? getApps()[0] : initializeApp({ projectId: PROJECT_ID });
const adminAuth = getAuth(app);
const db = getFirestore(app);

const DOCENTE_UID = 'docente-dm1';
const STUDENT_1_UID = 'student-dm1';
const STUDENT_2_UID = 'student-dm2';
const OUTSIDER_UID = 'student-dm-outsider';
const WORLD_ID = 'world-dm1';
const COURSE_ID = 'course-dm1';

function todayLaPaz() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/La_Paz',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const y = parts.find(p => p.type === 'year')?.value;
  const m = parts.find(p => p.type === 'month')?.value;
  const d = parts.find(p => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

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

async function callManageDailyMissions(idToken, data) {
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
  await clearEmulators();
});

beforeEach(async () => {
  await clearEmulators();

  docenteToken = await createAndSignInUser(DOCENTE_UID, 'docente-dm@kairos.test', 'Pass1234!', 'docente');
  student1Token = await createAndSignInUser(STUDENT_1_UID, 's1-dm@kairos.test', 'Pass1234!', 'estudiante');
  student2Token = await createAndSignInUser(STUDENT_2_UID, 's2-dm@kairos.test', 'Pass1234!', 'estudiante');
  outsiderToken = await createAndSignInUser(OUTSIDER_UID, 'out-dm@kairos.test', 'Pass1234!', 'estudiante');

  await db.collection('worlds').doc(WORLD_ID).set({
    name: 'Mundo Bitácora',
    timezone: 'America/La_Paz',
    is_active: true
  });

  await db.collection('courses').doc(COURSE_ID).set({
    name: 'Curso Bitácora',
    world_id: WORLD_ID,
    docente_id: DOCENTE_UID,
    streak_value_id: 'responsabilidad',
    ranking_value_id: 'responsabilidad',
    timezone: 'America/La_Paz',
    is_active: true
  });

  await db
    .collection('courses')
    .doc(COURSE_ID)
    .collection('value_settings')
    .doc('responsabilidad')
    .set({
      value_id: 'responsabilidad',
      is_active: true
    });

  for (const uid of [STUDENT_1_UID, STUDENT_2_UID]) {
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

test('completeDailyMission auto-approves atomically with XP, responsabilidad, and course streak', async () => {
  const today = todayLaPaz();
  await db.collection('daily_missions').doc('dm-auto').set({
    course_id: COURSE_ID,
    stage_id: 'stage-1',
    world_id: WORLD_ID,
    created_by: DOCENTE_UID,
    title: 'Reflexión del día',
    description: 'Describe tu avance',
    value_tag: 'responsabilidad',
    audience_type: 'course',
    type: 'reflection',
    day_date: today,
    requires_approval: false,
    is_session_linked: false,
    allow_late_submission: false,
    xp_reward: 10,
    is_active: true
  });

  // Outsider no inscrito es rechazado
  const outsiderRes = await callManageDailyMissions(outsiderToken, {
    action: 'completeDailyMission',
    dailyMissionId: 'dm-auto',
    response_text: 'Intento externo'
  });
  assert.equal(outsiderRes.status, 200);
  assert.equal(outsiderRes.body.result.success, false);

  // Estudiante inscrito completa misión
  const res = await callManageDailyMissions(student1Token, {
    action: 'completeDailyMission',
    dailyMissionId: 'dm-auto',
    response_text: 'Hoy avancé el prototipo funcional'
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.result.success, true);
  assert.equal(res.body.result.isAutoApproved, true);
  assert.equal(res.body.result.contributesToStreak, true);
  assert.equal(res.body.result.streakCurrent, 1);

  // +10 daily_mission + 5 responsabilidad (ranking_value_id='responsabilidad')
  const studentDoc = await db.collection('users').doc(STUDENT_1_UID).get();
  assert.equal(studentDoc.data().xp_total, 115);

  const streakDoc = await db.collection('user_streaks').doc(`${STUDENT_1_UID}_${COURSE_ID}`).get();
  assert.equal(streakDoc.exists, true);
  assert.equal(streakDoc.data().current_streak, 1);
  assert.deepEqual(streakDoc.data().activity_log[0].triggers, ['daily_mission']);

  // Solo racha por curso (no global)
  const allStreaks = await db.collection('user_streaks').where('user_id', '==', STUDENT_1_UID).get();
  assert.equal(allStreaks.size, 1);

  // Doble envío bloqueado sin duplicar XP
  const duplicateRes = await callManageDailyMissions(student1Token, {
    action: 'completeDailyMission',
    dailyMissionId: 'dm-auto',
    response_text: 'Otro intento'
  });
  assert.equal(duplicateRes.status, 200);
  assert.equal(duplicateRes.body.result.success, false);
  assert.equal((await db.collection('users').doc(STUDENT_1_UID).get()).data().xp_total, 115);
});

test('late daily mission approval awards XP and course streak atomically with idempotency', async () => {
  await db.collection('daily_missions').doc('dm-late-closed').set({
    course_id: COURSE_ID,
    stage_id: 'stage-1',
    world_id: WORLD_ID,
    created_by: DOCENTE_UID,
    title: 'Cerrada',
    description: 'Solo ayer',
    value_tag: 'responsabilidad',
    audience_type: 'course',
    type: 'reading',
    day_date: '2020-01-01',
    requires_approval: false,
    is_session_linked: false,
    allow_late_submission: false,
    xp_reward: 5,
    is_active: true
  });

  const closedRes = await callManageDailyMissions(student2Token, {
    action: 'completeDailyMission',
    dailyMissionId: 'dm-late-closed'
  });
  assert.equal(closedRes.status, 200);
  assert.equal(closedRes.body.result.success, false);

  // Misión atrasada con aprobación docente
  await db.collection('daily_missions').doc('dm-late-approval').set({
    course_id: COURSE_ID,
    stage_id: 'stage-1',
    world_id: WORLD_ID,
    created_by: DOCENTE_UID,
    title: 'Atrasada con revisión',
    description: 'Reto práctico',
    value_tag: 'responsabilidad',
    audience_type: 'selected',
    type: 'challenge',
    day_date: '2020-01-01',
    requires_approval: true,
    is_session_linked: false,
    allow_late_submission: true,
    xp_reward: 15,
    is_active: true
  });

  await db
    .collection('daily_missions')
    .doc('dm-late-approval')
    .collection('assignees')
    .doc(STUDENT_2_UID)
    .set({ user_id: STUDENT_2_UID });

  // Student 1 no asignado es rechazado
  const unassignedRes = await callManageDailyMissions(student1Token, {
    action: 'completeDailyMission',
    dailyMissionId: 'dm-late-approval',
    response_text: 'No asignado'
  });
  assert.equal(unassignedRes.status, 200);
  assert.equal(unassignedRes.body.result.success, false);

  // Student 2 envía tarde
  const submitRes = await callManageDailyMissions(student2Token, {
    action: 'completeDailyMission',
    dailyMissionId: 'dm-late-approval',
    response_text: 'Mi evidencia tardía'
  });
  assert.equal(submitRes.status, 200);
  assert.equal(submitRes.body.result.success, true);
  assert.equal(submitRes.body.result.isAutoApproved, false);
  assert.equal(submitRes.body.result.isLate, true);
  const completionId = submitRes.body.result.completionId;

  // Estudiante no puede aprobar
  const deniedApprove = await callManageDailyMissions(student2Token, {
    action: 'approveDailyMission',
    completionId
  });
  assert.equal(deniedApprove.status, 403);

  // Docente aprueba atómicamente (+15 XP, racha = 1)
  const approve1 = await callManageDailyMissions(docenteToken, {
    action: 'approveDailyMission',
    completionId
  });
  assert.equal(approve1.status, 200);
  assert.equal(approve1.body.result.alreadyApproved, false);
  assert.equal(approve1.body.result.xpEarned, 15);
  assert.equal(approve1.body.result.streakCurrent, 1);

  assert.equal((await db.collection('users').doc(STUDENT_2_UID).get()).data().xp_total, 115);

  // Idempotencia ante doble clic
  const approve2 = await callManageDailyMissions(docenteToken, {
    action: 'approveDailyMission',
    completionId
  });
  assert.equal(approve2.status, 200);
  assert.equal(approve2.body.result.alreadyApproved, true);
  assert.equal(approve2.body.result.xpEarned, 0);
  assert.equal((await db.collection('users').doc(STUDENT_2_UID).get()).data().xp_total, 115);
});

test('completeDailyMission supports retries after rejection up to limit', async () => {
  const today = todayLaPaz();
  await db.collection('daily_missions').doc('dm-retry').set({
    course_id: COURSE_ID,
    stage_id: 'stage-1',
    world_id: WORLD_ID,
    created_by: DOCENTE_UID,
    title: 'Misión Reintento',
    description: 'Mejora tu respuesta',
    value_tag: 'responsabilidad',
    audience_type: 'course',
    type: 'reflection',
    day_date: today,
    requires_approval: true,
    is_session_linked: false,
    allow_late_submission: false,
    xp_reward: 10,
    is_active: true
  });

  await db.collection('daily_mission_completions').doc(`${STUDENT_1_UID}_dm-retry`).set({
    user_id: STUDENT_1_UID,
    daily_mission_id: 'dm-retry',
    course_id: COURSE_ID,
    stage_id: 'stage-1',
    world_id: WORLD_ID,
    approval_status: 'rejected',
    retry_count: 1,
    xp_earned: 0
  });

  const retryOk = await callManageDailyMissions(student1Token, {
    action: 'completeDailyMission',
    dailyMissionId: 'dm-retry',
    response_text: 'Respuesta mejorada'
  });
  assert.equal(retryOk.status, 200);
  assert.equal(retryOk.body.result.success, true);

  const compDoc = await db.collection('daily_mission_completions').doc(`${STUDENT_1_UID}_dm-retry`).get();
  assert.equal(compDoc.data().retry_count, 2);
  assert.equal(compDoc.data().approval_status, 'pending_approval');

  // Simular segundo rechazo -> retry_count ya es 2, 4to intento bloqueado
  await compDoc.ref.update({ approval_status: 'rejected' });
  const retryBlocked = await callManageDailyMissions(student1Token, {
    action: 'completeDailyMission',
    dailyMissionId: 'dm-retry',
    response_text: 'Cuarto intento'
  });
  assert.equal(retryBlocked.status, 200);
  assert.equal(retryBlocked.body.result.success, false);
});

import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-kairos-phase1';
const AUTH_EMULATOR = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const FIRESTORE_EMULATOR = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const FUNCTIONS_URL = `http://127.0.0.1:5001/${PROJECT_ID}/us-central1/manageMissions`;

process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_EMULATOR;
process.env.FIRESTORE_EMULATOR_HOST = FIRESTORE_EMULATOR;

const app = getApps().length > 0 ? getApps()[0] : initializeApp({ projectId: PROJECT_ID });
const adminAuth = getAuth(app);
const db = getFirestore(app);

const DOCENTE_UID = 'docente-m1';
const STUDENT_1_UID = 'student-m1';
const STUDENT_2_UID = 'student-m2';
const WORLD_ID = 'world-m1';
const COURSE_ID = 'course-m1';
const SYNDICATE_ID = 'syndicate-m1';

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

async function callManageMissions(idToken, data) {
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

before(async () => {
  await clearEmulators();
});

beforeEach(async () => {
  await clearEmulators();

  docenteToken = await createAndSignInUser(DOCENTE_UID, 'docente-m@kairos.test', 'Pass1234!', 'docente');
  student1Token = await createAndSignInUser(STUDENT_1_UID, 's1-m@kairos.test', 'Pass1234!', 'estudiante');
  student2Token = await createAndSignInUser(STUDENT_2_UID, 's2-m@kairos.test', 'Pass1234!', 'estudiante');

  await db.collection('worlds').doc(WORLD_ID).set({
    name: 'Mundo Misiones',
    timezone: 'America/La_Paz',
    is_active: true
  });

  await db.collection('courses').doc(COURSE_ID).set({
    name: 'Curso Misiones',
    world_id: WORLD_ID,
    docente_id: DOCENTE_UID,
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

  await db.collection('syndicates').doc(SYNDICATE_ID).set({
    name: 'Equipo Alpha',
    course_id: COURSE_ID,
    world_id: WORLD_ID,
    total_xp: 0
  });

  await db
    .collection('course_team_memberships')
    .doc(STUDENT_1_UID)
    .collection('course_teams')
    .doc(COURSE_ID)
    .set({
      user_id: STUDENT_1_UID,
      course_id: COURSE_ID,
      syndicate_id: SYNDICATE_ID,
      is_active: true
    });
});

test('submitTask + approveTask executes atomically with idempotency and course streak', async () => {
  await db.collection('missions').doc('m-approval').set({
    world_id: WORLD_ID,
    course_id: COURSE_ID,
    title: 'Misión con Aprobación',
    start_time: Timestamp.fromMillis(Date.now() - 3600_000),
    end_time: Timestamp.fromMillis(Date.now() + 3600_000),
    xp_reward: 80,
    syndicate_xp: 1,
    requires_approval: true,
    is_active: true
  });

  await db.collection('tasks').doc('t-approval').set({
    mission_id: 'm-approval',
    title: 'Tarea 1',
    xp_value: 30
  });

  await db.collection('progress').doc('p-approval').set({
    world_id: WORLD_ID,
    user_id: STUDENT_1_UID,
    task_id: 't-approval',
    mission_id: 'm-approval',
    status: 'pending',
    xp_earned: 0,
    completed_at: null
  });

  // Otro estudiante no puede entregar progreso ajeno
  const foreignSubmit = await callManageMissions(student2Token, {
    action: 'submitTask',
    progressId: 'p-approval'
  });
  assert.equal(foreignSubmit.status, 403);

  // Estudiante dueño entrega a tiempo (no da XP hasta aprobación)
  const submit = await callManageMissions(student1Token, {
    action: 'submitTask',
    progressId: 'p-approval'
  });
  assert.equal(submit.status, 200);
  assert.equal(submit.body.result.requiresApproval, true);
  assert.equal(submit.body.result.isOnTime, true);
  assert.equal(submit.body.result.xpEarned, 0);

  const studentBeforeApprove = await db.collection('users').doc(STUDENT_1_UID).get();
  assert.equal(studentBeforeApprove.data().xp_total, 100);

  // Estudiante no puede aprobar
  const studentApprove = await callManageMissions(student1Token, {
    action: 'approveTask',
    progressId: 'p-approval'
  });
  assert.equal(studentApprove.status, 403);

  // Docente aprueba atómicamente: +30 tarea + 5 responsabilidad (ranking_value_id='responsabilidad')
  const approve1 = await callManageMissions(docenteToken, {
    action: 'approveTask',
    progressId: 'p-approval'
  });
  assert.equal(approve1.status, 200);
  assert.equal(approve1.body.result.alreadyApproved, false);
  assert.equal(approve1.body.result.xpEarned, 30);
  assert.equal(approve1.body.result.responsabilidadXp, 5);
  assert.equal(approve1.body.result.streakCurrent, 1);

  const studentAfterApprove = await db.collection('users').doc(STUDENT_1_UID).get();
  assert.equal(studentAfterApprove.data().xp_total, 135);

  const syndicateAfter = await db.collection('syndicates').doc(SYNDICATE_ID).get();
  assert.equal(syndicateAfter.data().total_xp, 30);

  const streakDoc = await db.collection('user_streaks').doc(`${STUDENT_1_UID}_${COURSE_ID}`).get();
  assert.equal(streakDoc.exists, true);
  assert.equal(streakDoc.data().current_streak, 1);
  assert.deepEqual(streakDoc.data().activity_log[0].triggers, ['mission_delivery']);

  const allStreaks = await db.collection('user_streaks').where('user_id', '==', STUDENT_1_UID).get();
  assert.equal(allStreaks.size, 1);

  // Idempotencia ante doble clic en approveTask
  const approve2 = await callManageMissions(docenteToken, {
    action: 'approveTask',
    progressId: 'p-approval'
  });
  assert.equal(approve2.status, 200);
  assert.equal(approve2.body.result.alreadyApproved, true);
  assert.equal(approve2.body.result.xpEarned, 0);

  const studentAfterDoubleApprove = await db.collection('users').doc(STUDENT_1_UID).get();
  assert.equal(studentAfterDoubleApprove.data().xp_total, 135);
});

test('submitTask auto-approves late delivery with 0 responsabilidad XP and updates course streak', async () => {
  await db.collection('missions').doc('m-auto').set({
    world_id: WORLD_ID,
    course_id: COURSE_ID,
    title: 'Misión Auto',
    start_time: Timestamp.fromMillis(Date.now() - 7200_000),
    end_time: Timestamp.fromMillis(Date.now() - 60_000),
    xp_reward: 50,
    requires_approval: false,
    is_active: true
  });

  await db.collection('tasks').doc('t-auto').set({
    mission_id: 'm-auto',
    title: 'Tarea Auto',
    xp_value: 20
  });

  await db.collection('progress').doc('p-auto').set({
    world_id: WORLD_ID,
    user_id: STUDENT_2_UID,
    task_id: 't-auto',
    mission_id: 'm-auto',
    status: 'pending',
    xp_earned: 0,
    completed_at: null
  });

  const submit1 = await callManageMissions(student2Token, {
    action: 'submitTask',
    progressId: 'p-auto'
  });
  assert.equal(submit1.status, 200);
  assert.equal(submit1.body.result.requiresApproval, false);
  assert.equal(submit1.body.result.isOnTime, false);
  assert.equal(submit1.body.result.xpEarned, 20);
  assert.equal(submit1.body.result.streakCurrent, 1);

  const studentDoc = await db.collection('users').doc(STUDENT_2_UID).get();
  assert.equal(studentDoc.data().xp_total, 120);

  const respSnap = await db
    .collection('soft_skills_xp')
    .where('student_id', '==', STUDENT_2_UID)
    .where('course_id', '==', COURSE_ID)
    .where('skill_type', '==', 'responsabilidad')
    .get();
  assert.equal(respSnap.size, 1);
  assert.equal(respSnap.docs[0].data().total_xp, 0);
  assert.equal(respSnap.docs[0].data().metadata.late_delivery_count, 1);

  // Idempotencia en re-envío
  const submit2 = await callManageMissions(student2Token, {
    action: 'submitTask',
    progressId: 'p-auto'
  });
  assert.equal(submit2.status, 200);
  assert.equal(submit2.body.result.alreadySubmitted, true);
  assert.equal((await db.collection('users').doc(STUDENT_2_UID).get()).data().xp_total, 120);
});

test('rejectTask resets progress to pending with reason and blocks rejecting approved tasks', async () => {
  await db.collection('missions').doc('m-rej').set({
    world_id: WORLD_ID,
    course_id: COURSE_ID,
    title: 'Misión Rechazo',
    start_time: Timestamp.fromMillis(Date.now() - 3600_000),
    end_time: Timestamp.fromMillis(Date.now() + 3600_000),
    xp_reward: 40,
    requires_approval: true,
    is_active: true
  });
  await db.collection('tasks').doc('t-rej').set({
    mission_id: 'm-rej',
    title: 'Tarea R',
    xp_value: 15
  });
  await db.collection('progress').doc('p-rej').set({
    world_id: WORLD_ID,
    user_id: STUDENT_1_UID,
    task_id: 't-rej',
    mission_id: 'm-rej',
    status: 'completed',
    approval_status: 'pending_approval',
    xp_earned: 15
  });

  const rejected = await callManageMissions(docenteToken, {
    action: 'rejectTask',
    progressId: 'p-rej',
    reason: 'Falta adjuntar evidencia del experimento'
  });
  assert.equal(rejected.status, 200);
  assert.equal(rejected.body.result.rejectionReason, 'Falta adjuntar evidencia del experimento');

  const progressAfterReject = await db.collection('progress').doc('p-rej').get();
  assert.equal(progressAfterReject.data().approval_status, 'rejected');
  assert.equal(progressAfterReject.data().status, 'pending');
  assert.equal(progressAfterReject.data().completed_at, null);

  // Estudiante reenvía y docente aprueba
  await callManageMissions(student1Token, { action: 'submitTask', progressId: 'p-rej' });
  await callManageMissions(docenteToken, { action: 'approveTask', progressId: 'p-rej' });

  // No se puede rechazar una tarea ya aprobada
  const rejectApproved = await callManageMissions(docenteToken, {
    action: 'rejectTask',
    progressId: 'p-rej',
    reason: 'Intento tardío'
  });
  assert.equal(rejectApproved.status, 400);
  assert.equal(rejectApproved.body.error.status, 'FAILED_PRECONDITION');
});

test('awardMissionXp and awardManualXp enforce roles, idempotency, and course streak', async () => {
  await db.collection('missions').doc('m-bonus').set({
    world_id: WORLD_ID,
    course_id: COURSE_ID,
    title: 'Misión Bonus',
    start_time: Timestamp.fromMillis(Date.now() - 3600_000),
    end_time: Timestamp.fromMillis(Date.now() + 3600_000),
    xp_reward: 100,
    syndicate_xp: 1,
    is_active: true
  });

  await db.collection('progress').doc('p-bonus').set({
    world_id: WORLD_ID,
    user_id: STUDENT_1_UID,
    task_id: 't-any',
    mission_id: 'm-bonus',
    status: 'completed',
    approval_status: 'approved',
    xp_earned: 10
  });

  const denied = await callManageMissions(student1Token, {
    action: 'awardMissionXp',
    studentId: STUDENT_1_UID,
    missionId: 'm-bonus'
  });
  assert.equal(denied.status, 403);

  const bonus1 = await callManageMissions(docenteToken, {
    action: 'awardMissionXp',
    studentId: STUDENT_1_UID,
    missionId: 'm-bonus'
  });
  assert.equal(bonus1.status, 200);
  assert.equal(bonus1.body.result.alreadyAwarded, false);
  assert.equal(bonus1.body.result.xpAwarded, 100);
  assert.equal(bonus1.body.result.streakCurrent, 1);

  const bonus2 = await callManageMissions(docenteToken, {
    action: 'awardMissionXp',
    studentId: STUDENT_1_UID,
    missionId: 'm-bonus'
  });
  assert.equal(bonus2.status, 200);
  assert.equal(bonus2.body.result.alreadyAwarded, true);

  const manual1 = await callManageMissions(docenteToken, {
    action: 'awardManualXp',
    studentId: STUDENT_1_UID,
    missionId: 'm-bonus',
    customXp: 45,
    idempotencyKey: 'batch-1'
  });
  assert.equal(manual1.status, 200);
  assert.equal(manual1.body.result.xpAwarded, 45);

  const manual2 = await callManageMissions(docenteToken, {
    action: 'awardManualXp',
    studentId: STUDENT_1_UID,
    missionId: 'm-bonus',
    customXp: 45,
    idempotencyKey: 'batch-1'
  });
  assert.equal(manual2.status, 200);
  assert.equal(manual2.body.result.alreadyAwarded, true);

  const userAfter = await db.collection('users').doc(STUDENT_1_UID).get();
  assert.equal(userAfter.data().xp_total, 245); // 100 + 100 + 45

  const syndicateAfter = await db.collection('syndicates').doc(SYNDICATE_ID).get();
  assert.equal(syndicateAfter.data().total_xp, 145);
});

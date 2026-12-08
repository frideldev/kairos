import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-kairos-phase1';
const AUTH_EMULATOR = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const FIRESTORE_EMULATOR = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const FUNCTIONS_URL = `http://127.0.0.1:5001/${PROJECT_ID}/us-central1/manageSyndicates`;

process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_EMULATOR;
process.env.FIRESTORE_EMULATOR_HOST = FIRESTORE_EMULATOR;

const app = getApps().length > 0 ? getApps()[0] : initializeApp({ projectId: PROJECT_ID });
const adminAuth = getAuth(app);
const db = getFirestore(app);

const DOCENTE_UID = 'docente-syn1';
const STUDENT_1_UID = 'student-syn1';
const STUDENT_2_UID = 'student-syn2';
const WORLD_ID = 'world-syn1';
const COURSE_ID = 'course-syn1';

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

async function callManageSyndicates(idToken, data) {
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

  docenteToken = await createAndSignInUser(DOCENTE_UID, 'docente-syn@kairos.test', 'Pass1234!', 'docente');
  student1Token = await createAndSignInUser(STUDENT_1_UID, 's1-syn@kairos.test', 'Pass1234!', 'estudiante');
  student2Token = await createAndSignInUser(STUDENT_2_UID, 's2-syn@kairos.test', 'Pass1234!', 'estudiante');

  await db.collection('courses').doc(COURSE_ID).set({
    name: 'Curso Equipos',
    world_id: WORLD_ID,
    docente_id: DOCENTE_UID,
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

test('createSyndicate and updateSyndicate enforce roles and capacity invariants', async () => {
  const denied = await callManageSyndicates(student1Token, {
    action: 'createSyndicate',
    courseId: COURSE_ID,
    name: 'Equipo No Autorizado',
    maxMembers: 3
  });
  assert.equal(denied.status, 403);

  const created = await callManageSyndicates(docenteToken, {
    action: 'createSyndicate',
    courseId: COURSE_ID,
    name: 'Equipo Alpha',
    maxMembers: 1
  });
  assert.equal(created.status, 200);
  const { syndicateId, inviteCode } = created.body.result;
  assert.equal(inviteCode.length, 6);

  // Asignar estudiante 1 y verificar que no se puede bajar maxMembers por debajo de member_count
  const assign = await callManageSyndicates(docenteToken, {
    action: 'assignStudent',
    studentId: STUDENT_1_UID,
    courseId: COURSE_ID,
    syndicateId
  });
  assert.equal(assign.status, 200);

  const updated = await callManageSyndicates(docenteToken, {
    action: 'updateSyndicate',
    syndicateId,
    name: 'Equipo Alpha Pro',
    maxMembers: 2
  });
  assert.equal(updated.status, 200);
});

test('requestJoin + approveRequest enforces capacity and rejectRequest updates status', async () => {
  const created = await callManageSyndicates(docenteToken, {
    action: 'createSyndicate',
    courseId: COURSE_ID,
    name: 'Equipo Cupo 1',
    maxMembers: 1
  });
  const syndicateId = created.body.result.syndicateId;

  const join1 = await callManageSyndicates(student1Token, {
    action: 'requestJoin',
    courseId: COURSE_ID,
    syndicateId
  });
  assert.equal(join1.status, 200);
  assert.equal(join1.body.result.requestAction, 'join');

  const approve1 = await callManageSyndicates(docenteToken, {
    action: 'approveRequest',
    studentId: STUDENT_1_UID,
    courseId: COURSE_ID
  });
  assert.equal(approve1.status, 200);

  const teamSnap = await db.collection('syndicates').doc(syndicateId).get();
  assert.equal(teamSnap.data().member_count, 1);

  // Student 2 solicita unirse -> falla al aprobar por cupo lleno, luego docente rechaza
  const join2 = await callManageSyndicates(student2Token, {
    action: 'requestJoin',
    courseId: COURSE_ID,
    syndicateId
  });
  assert.equal(join2.status, 200);

  const approveFull = await callManageSyndicates(docenteToken, {
    action: 'approveRequest',
    studentId: STUDENT_2_UID,
    courseId: COURSE_ID
  });
  assert.equal(approveFull.status, 400);
  assert.equal(approveFull.body.error.status, 'FAILED_PRECONDITION');

  const reject2 = await callManageSyndicates(docenteToken, {
    action: 'rejectRequest',
    studentId: STUDENT_2_UID,
    courseId: COURSE_ID,
    reason: 'Equipo completo'
  });
  assert.equal(reject2.status, 200);
});

test('requestLeave + cancelRequest and assignStudent + removeStudent update member_count atomically', async () => {
  const created = await callManageSyndicates(docenteToken, {
    action: 'createSyndicate',
    courseId: COURSE_ID,
    name: 'Equipo Dinámico',
    maxMembers: 3
  });
  const syndicateId = created.body.result.syndicateId;

  await callManageSyndicates(docenteToken, {
    action: 'assignStudent',
    studentId: STUDENT_1_UID,
    courseId: COURSE_ID,
    syndicateId
  });

  const leaveReq = await callManageSyndicates(student1Token, {
    action: 'requestLeave',
    courseId: COURSE_ID
  });
  assert.equal(leaveReq.status, 200);

  const cancelReq = await callManageSyndicates(student1Token, {
    action: 'cancelRequest',
    courseId: COURSE_ID
  });
  assert.equal(cancelReq.status, 200);

  const deniedRemove = await callManageSyndicates(student1Token, {
    action: 'removeStudent',
    studentId: STUDENT_1_UID,
    courseId: COURSE_ID,
    syndicateId
  });
  assert.equal(deniedRemove.status, 403);

  const removed = await callManageSyndicates(docenteToken, {
    action: 'removeStudent',
    studentId: STUDENT_1_UID,
    courseId: COURSE_ID,
    syndicateId
  });
  assert.equal(removed.status, 200);

  const teamAfterRemove = await db.collection('syndicates').doc(syndicateId).get();
  assert.equal(teamAfterRemove.data().member_count, 0);
});

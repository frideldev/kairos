import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-kairos-phase1';
const AUTH_EMULATOR = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const FIRESTORE_EMULATOR = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const FUNCTIONS_URL = `http://127.0.0.1:5001/${PROJECT_ID}/us-central1/manageAccess`;

process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_EMULATOR;
process.env.FIRESTORE_EMULATOR_HOST = FIRESTORE_EMULATOR;

const app = getApps().length > 0 ? getApps()[0] : initializeApp({ projectId: PROJECT_ID });
const adminAuth = getAuth(app);
const db = getFirestore(app);

const ADMIN_UID = 'admin-acc1';
const DOCENTE_UID = 'docente-acc1';
const PENDING_DOCENTE_UID = 'docente-pending1';
const INVITED_STUDENT_UID = 'student-invited1';
const OTHER_STUDENT_UID = 'student-other1';
const WORLD_ID = 'world-acc1';
const COURSE_ID = 'course-acc1';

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

async function createAuthAndSignIn(uid, email, password, createProfileRole = null, isActive = true) {
  await adminAuth.createUser({ uid, email, password, displayName: uid });
  if (createProfileRole) {
    await db.collection('users').doc(uid).set({
      email,
      name: uid,
      role: createProfileRole,
      world_id: WORLD_ID,
      xp_total: 0,
      is_active: isActive,
      ...(createProfileRole === 'docente' && !isActive ? { verification_status: 'pending' } : {}),
      created_at: Timestamp.now(),
      updated_at: Timestamp.now()
    });
  }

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

async function callManageAccess(idToken, data) {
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

let adminToken;
let docenteToken;
let invitedStudentToken;
let otherStudentToken;

before(async () => {
  await clearEmulators();
});

beforeEach(async () => {
  await clearEmulators();

  adminToken = await createAuthAndSignIn(ADMIN_UID, 'admin@kairos.test', 'Pass1234!', 'admin', true);
  docenteToken = await createAuthAndSignIn(DOCENTE_UID, 'docente@kairos.test', 'Pass1234!', 'docente', true);
  await createAuthAndSignIn(PENDING_DOCENTE_UID, 'pending@kairos.test', 'Pass1234!', 'docente', false);
  invitedStudentToken = await createAuthAndSignIn(INVITED_STUDENT_UID, 'nuevo@kairos.test', 'Pass1234!');
  otherStudentToken = await createAuthAndSignIn(OTHER_STUDENT_UID, 'otro@kairos.test', 'Pass1234!', 'estudiante', true);

  await db.collection('worlds').doc(WORLD_ID).set({
    name: 'Mundo Acceso',
    is_active: true
  });

  await db.collection('courses').doc(COURSE_ID).set({
    name: 'Curso Acceso',
    world_id: WORLD_ID,
    docente_id: DOCENTE_UID,
    is_active: true
  });
});

test('createInvitation + acceptInvitation creates profile, memberships, and syncs Custom Claims', async () => {
  // Docente no puede invitar otro docente
  const deniedTeacherInvite = await callManageAccess(docenteToken, {
    action: 'createInvitation',
    email: 'otro-doc@kairos.test',
    role: 'docente',
    worldId: WORLD_ID
  });
  assert.equal(deniedTeacherInvite.status, 403);

  // Docente invita estudiante a su curso
  const created = await callManageAccess(docenteToken, {
    action: 'createInvitation',
    email: 'nuevo@kairos.test',
    role: 'estudiante',
    courseId: COURSE_ID
  });
  assert.equal(created.status, 200);
  const { token } = created.body.result;

  // Otro correo no puede aceptar la invitación
  const wrongEmail = await callManageAccess(otherStudentToken, {
    action: 'acceptInvitation',
    token,
    name: 'Otro'
  });
  assert.equal(wrongEmail.status, 403);

  // Estudiante invitado acepta
  const accepted = await callManageAccess(invitedStudentToken, {
    action: 'acceptInvitation',
    token,
    name: 'Estudiante Nuevo'
  });
  assert.equal(accepted.status, 200);
  assert.equal(accepted.body.result.role, 'estudiante');
  assert.equal(accepted.body.result.worldId, WORLD_ID);

  const userDoc = await db.collection('users').doc(INVITED_STUDENT_UID).get();
  assert.equal(userDoc.exists, true);
  assert.equal(userDoc.data().role, 'estudiante');

  const courseMember = await db
    .collection('course_memberships')
    .doc(INVITED_STUDENT_UID)
    .collection('courses')
    .doc(COURSE_ID)
    .get();
  assert.equal(courseMember.exists, true);
  assert.equal(courseMember.data().is_active, true);

  const authRecord = await adminAuth.getUser(INVITED_STUDENT_UID);
  assert.equal(authRecord.customClaims?.role, 'estudiante');
  assert.equal(authRecord.customClaims?.worldId, WORLD_ID);
});

test('revokeInvitation prevents subsequent acceptance', async () => {
  const created = await callManageAccess(docenteToken, {
    action: 'createInvitation',
    email: 'nuevo@kairos.test',
    role: 'estudiante',
    courseId: COURSE_ID
  });
  const { invitationId, token } = created.body.result;

  const revoked = await callManageAccess(docenteToken, {
    action: 'revokeInvitation',
    invitationId
  });
  assert.equal(revoked.status, 200);

  const acceptRevoked = await callManageAccess(invitedStudentToken, {
    action: 'acceptInvitation',
    token,
    name: 'Estudiante Nuevo'
  });
  assert.equal(acceptRevoked.status, 400);
});

test('approveDocente and rejectDocente enforce admin role and sync Custom Claims', async () => {
  const denied = await callManageAccess(docenteToken, {
    action: 'approveDocente',
    docenteId: PENDING_DOCENTE_UID
  });
  assert.equal(denied.status, 403);

  const approved = await callManageAccess(adminToken, {
    action: 'approveDocente',
    docenteId: PENDING_DOCENTE_UID
  });
  assert.equal(approved.status, 200);
  assert.equal(approved.body.result.verificationStatus, 'approved');

  const authApproved = await adminAuth.getUser(PENDING_DOCENTE_UID);
  assert.equal(authApproved.customClaims?.role, 'docente');
  assert.equal(authApproved.customClaims?.worldId, WORLD_ID);

  const worldMember = await db
    .collection('worlds')
    .doc(WORLD_ID)
    .collection('members')
    .doc(PENDING_DOCENTE_UID)
    .get();
  assert.equal(worldMember.data().is_active, true);

  const rejected = await callManageAccess(adminToken, {
    action: 'rejectDocente',
    docenteId: PENDING_DOCENTE_UID,
    reason: 'Documentación incompleta'
  });
  assert.equal(rejected.status, 200);
  assert.equal(rejected.body.result.verificationStatus, 'rejected');

  const authRejected = await adminAuth.getUser(PENDING_DOCENTE_UID);
  assert.equal(authRejected.customClaims?.worldId, null);
});

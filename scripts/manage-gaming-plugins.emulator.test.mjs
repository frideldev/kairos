import assert from 'node:assert/strict';
import { before, beforeEach, test } from 'node:test';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-kairos-phase1';
const AUTH_EMULATOR = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const FIRESTORE_EMULATOR = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const FUNCTIONS_URL = `http://127.0.0.1:5001/${PROJECT_ID}/us-central1/manageGamingPlugins`;

process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_EMULATOR;
process.env.FIRESTORE_EMULATOR_HOST = FIRESTORE_EMULATOR;

const app = getApps().length > 0 ? getApps()[0] : initializeApp({ projectId: PROJECT_ID });
const adminAuth = getAuth(app);
const db = getFirestore(app);

const ADMIN_UID = 'admin-gp1';
const DOCENTE_UID = 'docente-gp1';
const AUDITED_STUDENT_UID = 'student-gp-audited';
const AUDITOR_STUDENT_UID = 'student-gp-auditor';
const WORLD_ID = 'world-gp1';
const COURSE_ID = 'course-gp1';
const TEAM_AUDITED_ID = 'team-gp-audited';
const TEAM_AUDITOR_ID = 'team-gp-auditor';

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

async function callManageGamingPlugins(idToken, data) {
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
let auditedToken;
let auditorToken;

before(async () => {
  await clearEmulators();
});

beforeEach(async () => {
  await clearEmulators();

  adminToken = await createAndSignInUser(ADMIN_UID, 'admin-gp@kairos.test', 'Pass1234!', 'admin');
  docenteToken = await createAndSignInUser(DOCENTE_UID, 'docente-gp@kairos.test', 'Pass1234!', 'docente');
  auditedToken = await createAndSignInUser(AUDITED_STUDENT_UID, 'audited-gp@kairos.test', 'Pass1234!', 'estudiante');
  auditorToken = await createAndSignInUser(AUDITOR_STUDENT_UID, 'auditor-gp@kairos.test', 'Pass1234!', 'estudiante');

  await db.collection('courses').doc(COURSE_ID).set({
    name: 'Curso Gaming',
    world_id: WORLD_ID,
    docente_id: DOCENTE_UID,
    is_active: true
  });

  await db.collection('syndicates').doc(TEAM_AUDITED_ID).set({
    course_id: COURSE_ID,
    name: 'Team Auditado',
    total_xp: 0,
    member_count: 1,
    is_active: true
  });
  await db.collection('syndicates').doc(TEAM_AUDITOR_ID).set({
    course_id: COURSE_ID,
    name: 'Team Auditor',
    total_xp: 0,
    member_count: 1,
    is_active: true
  });

  await db
    .collection('course_team_memberships')
    .doc(AUDITED_STUDENT_UID)
    .collection('course_teams')
    .doc(COURSE_ID)
    .set({
      user_id: AUDITED_STUDENT_UID,
      course_id: COURSE_ID,
      syndicate_id: TEAM_AUDITED_ID,
      is_active: true
    });

  await db
    .collection('course_team_memberships')
    .doc(AUDITOR_STUDENT_UID)
    .collection('course_teams')
    .doc(COURSE_ID)
    .set({
      user_id: AUDITOR_STUDENT_UID,
      course_id: COURSE_ID,
      syndicate_id: TEAM_AUDITOR_ID,
      is_active: true
    });
});

async function setupOpenInstance() {
  await callManageGamingPlugins(adminToken, {
    action: 'setCatalogEnabled',
    pluginId: 'competitive-audit',
    isEnabled: true
  });
  await callManageGamingPlugins(docenteToken, {
    action: 'setCoursePluginEnabled',
    courseId: COURSE_ID,
    pluginId: 'competitive-audit',
    isEnabled: true
  });
  const created = await callManageGamingPlugins(docenteToken, {
    action: 'createInstance',
    courseId: COURSE_ID,
    pluginId: 'competitive-audit',
    draft: {
      display_name: 'Auditoría 1',
      mission: 'Validar MVP',
      instructions: 'Subir evidencia',
      acceptance_criteria: 'Tests en verde',
      parameters: {},
      team_assignments: [
        { audited_team_id: TEAM_AUDITED_ID, auditor_team_id: TEAM_AUDITOR_ID }
      ]
    }
  });
  const instanceId = created.body.result.instanceId;

  await callManageGamingPlugins(docenteToken, {
    action: 'updateDraft',
    instanceId,
    draft: {
      display_name: 'Auditoría 1 Actualizada',
      mission: 'Validar MVP v2',
      instructions: 'Subir evidencia clara',
      acceptance_criteria: 'Tests en verde',
      parameters: {},
      team_assignments: [
        { audited_team_id: TEAM_AUDITED_ID, auditor_team_id: TEAM_AUDITOR_ID }
      ]
    }
  });

  const opened = await callManageGamingPlugins(docenteToken, {
    action: 'transitionInstance',
    instanceId,
    nextStatus: 'open'
  });
  assert.equal(opened.status, 200);
  return instanceId;
}

test('competitive-audit accepted flow awards 300 XP atomically with idempotency and closes instance', async () => {
  const deniedCatalog = await callManageGamingPlugins(docenteToken, {
    action: 'setCatalogEnabled',
    pluginId: 'competitive-audit',
    isEnabled: true
  });
  assert.equal(deniedCatalog.status, 403);

  const instanceId = await setupOpenInstance();

  // Auditor no puede entregar como auditado
  const deniedSubmit = await callManageGamingPlugins(auditorToken, {
    action: 'submitWork',
    instanceId,
    teamId: TEAM_AUDITED_ID,
    text: 'Intento ajeno',
    evidence: 'https://example.com/1'
  });
  assert.equal(deniedSubmit.status, 403);

  const submitted = await callManageGamingPlugins(auditedToken, {
    action: 'submitWork',
    instanceId,
    teamId: TEAM_AUDITED_ID,
    text: 'Entrega completada',
    evidence: 'https://example.com/mvp'
  });
  assert.equal(submitted.status, 200);

  // Auditado no puede auto-aceptarse
  const deniedAccept = await callManageGamingPlugins(auditedToken, {
    action: 'acceptSubmission',
    instanceId,
    teamId: TEAM_AUDITED_ID
  });
  assert.equal(deniedAccept.status, 403);

  const accepted = await callManageGamingPlugins(auditorToken, {
    action: 'acceptSubmission',
    instanceId,
    teamId: TEAM_AUDITED_ID
  });
  assert.equal(accepted.status, 200);

  const reward1 = await callManageGamingPlugins(docenteToken, {
    action: 'recordReward',
    instanceId,
    auditedTeamId: TEAM_AUDITED_ID
  });
  assert.equal(reward1.status, 200);
  assert.equal(reward1.body.result.alreadyRewarded, false);
  assert.equal(reward1.body.result.xpDelta, 300);

  assert.equal((await db.collection('syndicates').doc(TEAM_AUDITED_ID).get()).data().total_xp, 300);
  assert.equal((await db.collection('users').doc(AUDITED_STUDENT_UID).get()).data().xp_total, 400);

  // Idempotencia ante segundo recordReward
  const reward2 = await callManageGamingPlugins(docenteToken, {
    action: 'recordReward',
    instanceId,
    auditedTeamId: TEAM_AUDITED_ID
  });
  assert.equal(reward2.status, 200);
  assert.equal(reward2.body.result.alreadyRewarded, true);
  assert.equal((await db.collection('users').doc(AUDITED_STUDENT_UID).get()).data().xp_total, 400);

  const closed = await callManageGamingPlugins(docenteToken, {
    action: 'transitionInstance',
    instanceId,
    nextStatus: 'closed'
  });
  assert.equal(closed.status, 200);
  assert.equal(closed.body.result.status, 'closed');
});

test('competitive-audit objection + dispute + teacher resolution awards 150 XP when founded', async () => {
  const instanceId = await setupOpenInstance();

  await callManageGamingPlugins(auditedToken, {
    action: 'submitWork',
    instanceId,
    teamId: TEAM_AUDITED_ID,
    text: 'Entrega inicial',
    evidence: 'https://example.com/ev1'
  });

  await callManageGamingPlugins(auditorToken, {
    action: 'objectSubmission',
    instanceId,
    teamId: TEAM_AUDITED_ID,
    reason: 'Falta caso borde',
    evidence: 'https://example.com/obs'
  });

  await callManageGamingPlugins(auditedToken, {
    action: 'respondToObjection',
    instanceId,
    teamId: TEAM_AUDITED_ID,
    decision: 'disputed',
    response: 'El caso sí estaba cubierto',
    evidence: 'https://example.com/proof'
  });

  // Estudiante no puede resolver disputa
  const deniedResolve = await callManageGamingPlugins(auditedToken, {
    action: 'resolveObjection',
    instanceId,
    teamId: TEAM_AUDITED_ID,
    resolution: 'founded',
    note: 'Auto resolución'
  });
  assert.equal(deniedResolve.status, 403);

  const resolved = await callManageGamingPlugins(docenteToken, {
    action: 'resolveObjection',
    instanceId,
    teamId: TEAM_AUDITED_ID,
    resolution: 'founded',
    note: 'Objeción fundada por falta de prueba'
  });
  assert.equal(resolved.status, 200);

  const reward = await callManageGamingPlugins(docenteToken, {
    action: 'recordReward',
    instanceId,
    auditedTeamId: TEAM_AUDITED_ID
  });
  assert.equal(reward.status, 200);
  assert.equal(reward.body.result.xpDelta, 150);
  assert.equal((await db.collection('users').doc(AUDITED_STUDENT_UID).get()).data().xp_total, 250);
});

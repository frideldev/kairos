import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  getIdTokenResult,
  signInWithEmailAndPassword
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
  terminate
} from 'firebase/firestore';
import {
  connectFunctionsEmulator,
  getFunctions,
  httpsCallable
} from 'firebase/functions';
import { deleteApp as deleteAdminApp, getApps, initializeApp as initializeAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { getFirestore as getAdminFirestore, Timestamp } from 'firebase-admin/firestore';

const PROJECT_ID = process.env.GCLOUD_PROJECT || 'demo-kairos-phase1';
const AUTH_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099';
const FIRESTORE_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const FUNCTIONS_HOST = '127.0.0.1';
const FUNCTIONS_PORT = 5001;

process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_HOST;
process.env.FIRESTORE_EMULATOR_HOST = FIRESTORE_HOST;

const adminApp = getApps().length > 0 ? getApps()[0] : initializeAdminApp({ projectId: PROJECT_ID });
const adminAuth = getAdminAuth(adminApp);
const adminDb = getAdminFirestore(adminApp);

const actors = [];

function createClientActor(name) {
  const app = initializeApp(
    {
      apiKey: 'fake-api-key',
      authDomain: 'localhost',
      projectId: PROJECT_ID
    },
    name
  );
  const auth = getAuth(app);
  const db = getFirestore(app);
  const functions = getFunctions(app, 'us-central1');
  connectAuthEmulator(auth, `http://${AUTH_HOST}`, { disableWarnings: true });
  const [fsHost, fsPort] = FIRESTORE_HOST.split(':');
  connectFirestoreEmulator(db, fsHost, Number(fsPort));
  connectFunctionsEmulator(functions, FUNCTIONS_HOST, FUNCTIONS_PORT);
  const actor = { app, auth, db, functions };
  actors.push(actor);
  return actor;
}

after(async () => {
  await Promise.all(
    actors.map(async (actor) => {
      await terminate(actor.db).catch(() => {});
      await deleteApp(actor.app).catch(() => {});
    })
  );
  await deleteAdminApp(adminApp).catch(() => {});
});

async function clearEmulators() {
  const fsRes = await fetch(
    `http://${FIRESTORE_HOST}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
    { method: 'DELETE' }
  );
  assert.equal(fsRes.ok, true);

  const authRes = await fetch(
    `http://${AUTH_HOST}/emulator/v1/projects/${PROJECT_ID}/accounts`,
    { method: 'DELETE' }
  );
  assert.equal(authRes.ok, true);
}

before(async () => {
  await clearEmulators();
});

test('E2E full flow: UI Client SDK -> 8 Cloud Functions -> real Firestore Rules', async () => {
  const admin = createClientActor('e2e-admin');
  const teacher = createClientActor('e2e-teacher');
  const student1 = createClientActor('e2e-student-1');
  const student2 = createClientActor('e2e-student-2');

  // Bootstrap initial admin user (only seed that cannot self-register)
  const adminUid = 'e2e-admin-1';
  await adminAuth.createUser({
    uid: adminUid,
    email: 'admin@kairos.test',
    password: 'Password123!'
  });
  await adminDb.collection('users').doc(adminUid).set({
    email: 'admin@kairos.test',
    name: 'Admin Kairos',
    role: 'admin',
    is_active: true,
    xp_total: 0,
    created_at: Timestamp.now(),
    updated_at: Timestamp.now()
  });
  await signInWithEmailAndPassword(admin.auth, 'admin@kairos.test', 'Password123!');

  // Admin creates world and course_access flag through real Firestore Rules
  const worldId = 'world-e2e-1';
  await setDoc(doc(admin.db, 'worlds', worldId), {
    name: 'Mundo E2E',
    category: 'emprendimiento',
    is_active: true,
    created_at: serverTimestamp()
  });
  await setDoc(doc(admin.db, 'system_settings', 'course_access'), {
    enabled: true
  });

  // 1. Access + Custom Claims propagation (manageAccess)
  const adminAccess = httpsCallable(admin.functions, 'manageAccess');
  const teacherAccess = httpsCallable(teacher.functions, 'manageAccess');
  const student1Access = httpsCallable(student1.functions, 'manageAccess');
  const student2Access = httpsCallable(student2.functions, 'manageAccess');

  const teacherInvRes = await adminAccess({
    action: 'createInvitation',
    email: 'docente@kairos.test',
    role: 'docente',
    worldId
  });
  assert.ok(teacherInvRes.data.token);

  const teacherCred = await createUserWithEmailAndPassword(
    teacher.auth,
    'docente@kairos.test',
    'Password123!'
  );
  await teacherAccess({
    action: 'acceptInvitation',
    token: teacherInvRes.data.token,
    name: 'Docente E2E'
  });
  await adminAccess({
    action: 'approveDocente',
    docenteId: teacherCred.user.uid
  });
  const teacherToken = await getIdTokenResult(teacher.auth.currentUser, true);
  assert.equal(teacherToken.claims.role, 'docente');

  // Teacher creates course-e2e-1 directly under Firestore Rules
  const courseId = 'course-e2e-1';
  await setDoc(doc(teacher.db, 'courses', courseId), {
    name: 'Emprendimiento E2E',
    world_id: worldId,
    docente_id: teacherCred.user.uid,
    is_active: true,
    modules: {
      rankings: true,
      qrAttendance: true,
      softSkills: true,
      justifications: true,
      teams: true,
      gaming: true
    },
    created_at: serverTimestamp()
  });

  // Invite & onboard 2 students via manageAccess
  const stu1Inv = await teacherAccess({
    action: 'createInvitation',
    email: 'student1@kairos.test',
    role: 'estudiante',
    worldId,
    courseId
  });
  const stu1Cred = await createUserWithEmailAndPassword(
    student1.auth,
    'student1@kairos.test',
    'Password123!'
  );
  await student1Access({
    action: 'acceptInvitation',
    token: stu1Inv.data.token,
    name: 'Estudiante Uno'
  });
  const stu1Token = await getIdTokenResult(student1.auth.currentUser, true);
  assert.equal(stu1Token.claims.role, 'estudiante');

  const stu2Inv = await teacherAccess({
    action: 'createInvitation',
    email: 'student2@kairos.test',
    role: 'estudiante',
    worldId,
    courseId
  });
  const stu2Cred = await createUserWithEmailAndPassword(
    student2.auth,
    'student2@kairos.test',
    'Password123!'
  );
  await student2Access({
    action: 'acceptInvitation',
    token: stu2Inv.data.token,
    name: 'Estudiante Dos'
  });

  // Verify student1 can read course via real Firestore Rules
  const courseSnap = await getDoc(doc(student1.db, 'courses', courseId));
  assert.equal(courseSnap.exists(), true);

  // Confirm direct client write to CF-protected collection is denied by Firestore Rules
  await assert.rejects(
    setDoc(doc(student1.db, 'enrollments', `${stu1Cred.user.uid}_${courseId}`), {
      tampered: true
    }),
    /permission-denied|PERMISSION_DENIED/i
  );

  // 2. Attendance + Course Streak (manageAttendance)
  const teacherAttendance = httpsCallable(teacher.functions, 'manageAttendance');
  const student1Attendance = httpsCallable(student1.functions, 'manageAttendance');

  const sessionRes = await teacherAttendance({
    action: 'createSession',
    courseId,
    session_number: 1,
    title: 'Clase Inaugural',
    qr_valid_duration: 15,
    total_students: 2,
    scheduled_start_time_ms: Date.now() - 60_000,
    punctuality_deadline_ms: Date.now() + 300_000
  });
  assert.ok(sessionRes.data.session?.qr_token);

  const attRes = await student1Attendance({
    action: 'recordAttendance',
    qrToken: sessionRes.data.session.qr_token
  });
  assert.equal(attRes.data.success, true);
  assert.equal(attRes.data.is_punctual, true);

  const streakSnap = await getDoc(doc(student1.db, 'user_streaks', `${stu1Cred.user.uid}_${courseId}`));
  assert.equal(streakSnap.exists(), true);
  assert.equal(streakSnap.data().current_streak, 1);

  // 3. Missions & Daily Missions (manageMissions + manageDailyMissions)
  await setDoc(doc(teacher.db, 'missions', 'mission-e2e-1'), {
    course_id: courseId,
    world_id: worldId,
    title: 'Mision E2E',
    xp_reward: 50,
    requires_approval: true,
    audience_type: 'course',
    is_active: true,
    created_at: serverTimestamp()
  });
  await setDoc(doc(teacher.db, 'tasks', 'task-e2e-1'), {
    mission_id: 'mission-e2e-1',
    course_id: courseId,
    title: 'Tarea E2E',
    xp_value: 100,
    audience_type: 'inherit',
    is_active: true,
    created_at: serverTimestamp()
  });
  // Seed initial progress doc (created on task view/assignment) via adminDb
  const progressId = `${stu1Cred.user.uid}_task-e2e-1`;
  await adminDb.collection('progress').doc(progressId).set({
    user_id: stu1Cred.user.uid,
    task_id: 'task-e2e-1',
    mission_id: 'mission-e2e-1',
    course_id: courseId,
    world_id: worldId,
    status: 'pending',
    xp_awarded: 0,
    created_at: Timestamp.now()
  });

  const student1Missions = httpsCallable(student1.functions, 'manageMissions');
  const teacherMissions = httpsCallable(teacher.functions, 'manageMissions');

  await student1Missions({ action: 'submitTask', progressId });
  const approveRes = await teacherMissions({ action: 'approveTask', progressId });
  assert.equal(approveRes.data.success, true);
  assert.equal(approveRes.data.xpEarned, 100);

  // Daily mission (Bitácora del Héroe)
  await setDoc(doc(teacher.db, 'daily_missions', 'dm-e2e-1'), {
    course_id: courseId,
    world_id: worldId,
    title: 'Bitacora E2E',
    xp_reward: 15,
    audience_type: 'course',
    is_active: true,
    requires_approval: false,
    allow_late_submission: true,
    created_at: serverTimestamp()
  });
  const student1Daily = httpsCallable(student1.functions, 'manageDailyMissions');
  const dmRes = await student1Daily({
    action: 'completeDailyMission',
    dailyMissionId: 'dm-e2e-1',
    response_text: 'Reflexión del día E2E'
  });
  assert.equal(dmRes.data.success, true);

  // 4. Soft Skills & Streaks (manageSoftSkills + manageStreaks)
  await setDoc(doc(admin.db, 'value_catalog', 'proactividad'), {
    name: 'Proactividad',
    description: 'Iniciativa emprendedora',
    age_groups: ['superior'],
    is_active: true,
    is_reserved: false,
    created_by: adminUid,
    created_at: serverTimestamp(),
    updated_by: adminUid,
    updated_at: serverTimestamp()
  });
  await setDoc(doc(teacher.db, 'courses', courseId, 'value_settings', 'proactividad'), {
    course_id: courseId,
    value_id: 'proactividad',
    name: 'Proactividad',
    is_active: true,
    counts_for_ranking: true,
    thermometer_axis: 'proactividad',
    updated_at: serverTimestamp()
  });

  const teacherSoftSkills = httpsCallable(teacher.functions, 'manageSoftSkills');
  const skillRes = await teacherSoftSkills({
    action: 'grantSkillXp',
    studentId: stu1Cred.user.uid,
    courseId,
    valueId: 'proactividad',
    xpAmount: 25,
    recognitionReason: 'Liderazgo en equipo E2E'
  });
  assert.equal(skillRes.data.success, true);

  // Student1 buys a streak shield and teacher creates an absence justification
  const student1Streaks = httpsCallable(student1.functions, 'manageStreaks');
  const teacherStreaks = httpsCallable(teacher.functions, 'manageStreaks');

  const shieldRes = await student1Streaks({
    action: 'buyShield',
    courseId
  });
  assert.equal(shieldRes.data.success, true);

  const justRes = await teacherStreaks({
    action: 'createJustification',
    studentId: stu1Cred.user.uid,
    courseId,
    absenceDate: '2026-12-07',
    reason: 'Representación académica',
    category: 'academic',
    protectsStreak: true
  });
  assert.equal(justRes.data.success, true);

  // 5. Syndicates & Gaming Plugins (manageSyndicates + manageGamingPlugins)
  const teacherSyndicates = httpsCallable(teacher.functions, 'manageSyndicates');
  const syn1Res = await teacherSyndicates({
    action: 'createSyndicate',
    courseId,
    name: 'Equipo Alfa',
    maxMembers: 5,
    isActive: true
  });
  assert.ok(syn1Res.data.syndicateId);
  const syndicateId = syn1Res.data.syndicateId;

  const syn2Res = await teacherSyndicates({
    action: 'createSyndicate',
    courseId,
    name: 'Equipo Beta',
    maxMembers: 5,
    isActive: true
  });
  assert.ok(syn2Res.data.syndicateId);
  const auditorSyndicateId = syn2Res.data.syndicateId;

  await teacherSyndicates({
    action: 'assignStudent',
    studentId: stu1Cred.user.uid,
    courseId,
    syndicateId
  });
  await teacherSyndicates({
    action: 'assignStudent',
    studentId: stu2Cred.user.uid,
    courseId,
    syndicateId: auditorSyndicateId
  });

  const adminGaming = httpsCallable(admin.functions, 'manageGamingPlugins');
  const teacherGaming = httpsCallable(teacher.functions, 'manageGamingPlugins');
  const student1Gaming = httpsCallable(student1.functions, 'manageGamingPlugins');
  const student2Gaming = httpsCallable(student2.functions, 'manageGamingPlugins');

  await adminGaming({
    action: 'setCatalogEnabled',
    pluginId: 'competitive-audit',
    isEnabled: true
  });
  await teacherGaming({
    action: 'setCoursePluginEnabled',
    courseId,
    pluginId: 'competitive-audit',
    isEnabled: true
  });
  const instRes = await teacherGaming({
    action: 'createInstance',
    courseId,
    pluginId: 'competitive-audit',
    draft: {
      display_name: 'Auditoría E2E',
      mission: 'Validar entregable E2E',
      instructions: 'Subir evidencia y auditar al par.',
      acceptance_criteria: 'Evidencia verificable.',
      parameters: {},
      team_assignments: [
        {
          audited_team_id: syndicateId,
          auditor_team_id: auditorSyndicateId
        }
      ]
    }
  });
  assert.ok(instRes.data.instanceId);
  const instanceId = instRes.data.instanceId;

  await teacherGaming({
    action: 'transitionInstance',
    instanceId,
    nextStatus: 'open'
  });
  await student1Gaming({
    action: 'submitWork',
    instanceId,
    teamId: syndicateId,
    text: 'Entrega completa E2E',
    evidence: 'https://example.test/e2e-work'
  });
  await student2Gaming({
    action: 'acceptSubmission',
    instanceId,
    teamId: syndicateId
  });
  const rewardRes = await teacherGaming({
    action: 'recordReward',
    instanceId,
    auditedTeamId: syndicateId
  });
  assert.ok(rewardRes.data);
  await teacherGaming({
    action: 'transitionInstance',
    instanceId,
    nextStatus: 'closed'
  });

  // 6. Verify final student1 XP and client read access under real Firestore Rules
  const finalUserSnap = await getDoc(doc(student1.db, 'users', stu1Cred.user.uid));
  assert.equal(finalUserSnap.exists(), true);
  assert.ok(finalUserSnap.data().xp_total > 0);
});

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds
} from '@firebase/rules-unit-testing';
import {
  collection,
  collectionGroup,
  doc,
  getDocs,
  getDoc,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';

const projectId = 'demo-kairos-phase1';
const timestamp = serverTimestamp();
let environment;

before(async () => {
  environment = await initializeTestEnvironment({
    projectId,
    firestore: {
      rules: await readFile(new URL('../firestore.rules', import.meta.url), 'utf8')
    }
  });
});

beforeEach(async () => {
  await environment.clearFirestore();
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'admin-1'), {
      role: 'admin',
      is_active: true
    });
    await setDoc(doc(firestore, 'worlds', 'world-1'), {
      name: 'Legacy world',
      is_active: true
    });
    await setDoc(doc(firestore, 'worlds', 'world-2'), {
      name: 'Classified world',
      category: 'educativo',
      is_active: true
    });
    await setDoc(doc(firestore, 'courses', 'course-1'), {
      name: 'Invited course',
      world_id: 'world-1',
      docente_id: 'teacher-1',
      is_active: true
    });
  });
});

after(async () => {
  await environment?.cleanup();
});

function membership(userId, worldId = 'world-1', role = 'estudiante', isActive = true) {
  return {
    user_id: userId,
    world_id: worldId,
    role,
    is_active: isActive,
    created_at: timestamp,
    updated_at: timestamp
  };
}

function profile(userId, worldId = 'world-1', role = 'estudiante', isActive = true) {
  return {
    email: `${userId}@example.test`,
    name: userId,
    role,
    world_id: worldId,
    is_active: isActive
  };
}

test('allows profile, world membership, and course enrollment only through a matching invitation', async () => {
  const expiresAt = Timestamp.fromDate(new Date(Date.now() + 24 * 60 * 60 * 1000));
  await environment.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), 'invitations', 'student-invite'), {
      email: 'student-1@example.test',
      role: 'estudiante',
      world_id: 'world-1',
      course_id: 'course-1',
      created_by: 'admin-1',
      created_at: Timestamp.now(),
      expires_at: expiresAt,
      status: 'pending'
    });
  });
  const firestore = environment.authenticatedContext('student-1', {
    email: 'student-1@example.test'
  }).firestore();
  await assertFails(getDoc(doc(firestore, 'courses', 'course-1')));
  const batch = writeBatch(firestore);
  batch.set(doc(firestore, 'users', 'student-1'), {
    ...profile('student-1'),
    invitation_id: 'student-invite',
    invitation_course_id: 'course-1'
  });
  batch.set(
    doc(firestore, 'worlds', 'world-1', 'members', 'student-1'),
    { ...membership('student-1'), last_invitation_id: 'student-invite' }
  );
  batch.set(
    doc(firestore, 'course_memberships', 'student-1', 'courses', 'course-1'),
    {
      user_id: 'student-1',
      course_id: 'course-1',
      invitation_id: 'student-invite',
      is_active: true
    }
  );
  batch.set(doc(firestore, 'enrollments', 'student-enrollment'), {
    user_id: 'student-1',
    course_id: 'course-1',
    world_id: 'world-1',
    role: 'estudiante',
    invitation_id: 'student-invite',
    is_active: true
  });
  batch.update(doc(firestore, 'invitations', 'student-invite'), {
    status: 'accepted',
    accepted_by: 'student-1',
    accepted_at: serverTimestamp()
  });
  await assertSucceeds(batch.commit());

  const uninvited = environment.authenticatedContext('student-2', {
    email: 'student-2@example.test'
  }).firestore();
  await assertFails(setDoc(
    doc(uninvited, 'users', 'student-2'),
    profile('student-2')
  ));
});

test('blocks public self-profile and self-enrollment creation without an invitation', async () => {
  const firestore = environment.authenticatedContext('legacy-student', {
    email: 'legacy-student@example.test'
  }).firestore();
  await assertFails(setDoc(
    doc(firestore, 'users', 'legacy-student'),
    profile('legacy-student')
  ));
  await assertFails(setDoc(doc(firestore, 'enrollments', 'legacy-enrollment'), {
    user_id: 'legacy-student',
    course_id: 'course-1',
    is_active: true
  }));
});

test('allows a docente invitation to grant a private space in one world', async () => {
  const expiresAt = Timestamp.fromDate(new Date(Date.now() + 24 * 60 * 60 * 1000));
  await environment.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), 'invitations', 'teacher-invite'), {
      email: 'teacher-2@example.test',
      role: 'docente',
      world_id: 'world-1',
      created_by: 'admin-1',
      created_at: Timestamp.now(),
      expires_at: expiresAt,
      status: 'pending'
    });
  });

  const firestore = environment.authenticatedContext('teacher-2', {
    email: 'teacher-2@example.test'
  }).firestore();
  await assertSucceeds(getDoc(doc(firestore, 'invitations', 'teacher-invite')));
  await assertFails(getDoc(doc(firestore, 'courses', 'course-1')));
  const batch = writeBatch(firestore);
  batch.set(doc(firestore, 'users', 'teacher-2'), {
    ...profile('teacher-2', 'world-1', 'docente'),
    invitation_id: 'teacher-invite',
    invitation_world_id: 'world-1'
  });
  batch.set(
    doc(firestore, 'worlds', 'world-1', 'members', 'teacher-2'),
    { ...membership('teacher-2', 'world-1', 'docente'), last_invitation_id: 'teacher-invite' }
  );
  batch.update(doc(firestore, 'invitations', 'teacher-invite'), {
    status: 'accepted',
    accepted_by: 'teacher-2',
    accepted_at: serverTimestamp()
  });
  await assertSucceeds(batch.commit());
  await assertFails(getDoc(doc(firestore, 'courses', 'course-1')));
  await assertSucceeds(setDoc(doc(firestore, 'courses', 'teacher-course'), {
    name: 'Private course',
    docente_id: 'teacher-2',
    world_id: 'world-1',
    is_active: true,
    modules: {}
  }));
  await assertFails(setDoc(doc(firestore, 'courses', 'outside-world-course'), {
    name: 'Unauthorized course',
    docente_id: 'teacher-2',
    world_id: 'world-2',
    is_active: true,
    modules: {}
  }));
  await assertSucceeds(getDocs(query(
    collection(firestore, 'invitations'),
    where('accepted_by', '==', 'teacher-2'),
    where('role', '==', 'docente'),
    where('status', '==', 'accepted')
  )));
});

test('accepts a legacy course-based docente invite as world-only membership', async () => {
  const expiresAt = Timestamp.fromDate(new Date(Date.now() + 24 * 60 * 60 * 1000));
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'teacher-3'), profile('teacher-3', 'world-1', 'docente'));
    await setDoc(doc(firestore, 'invitations', 'legacy-teacher-invite'), {
      email: 'teacher-3@example.test',
      role: 'docente',
      world_id: 'world-1',
      course_id: 'course-1',
      course_name: 'Invited course',
      created_by: 'admin-1',
      created_at: Timestamp.now(),
      expires_at: expiresAt,
      status: 'pending'
    });
  });

  const firestore = environment.authenticatedContext('teacher-3', {
    email: 'teacher-3@example.test'
  }).firestore();
  const batch = writeBatch(firestore);
  batch.set(
    doc(firestore, 'worlds', 'world-1', 'members', 'teacher-3'),
    { ...membership('teacher-3', 'world-1', 'docente'), last_invitation_id: 'legacy-teacher-invite' }
  );
  batch.update(doc(firestore, 'invitations', 'legacy-teacher-invite'), {
    status: 'accepted',
    accepted_by: 'teacher-3',
    accepted_at: serverTimestamp()
  });
  await assertSucceeds(batch.commit());
  await assertFails(getDoc(doc(firestore, 'courses', 'course-1')));
});

test('rejects wrong-email, expired, revoked, and reused invitations', async () => {
  const now = Date.now();
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    const invite = (email, status, expiresAt) => ({
      email,
      role: 'estudiante',
      world_id: 'world-1',
      course_id: 'course-1',
      created_by: 'admin-1',
      created_at: Timestamp.fromMillis(now - 60_000),
      expires_at: Timestamp.fromMillis(expiresAt),
      status
    });
    await setDoc(doc(firestore, 'invitations', 'wrong-email'), invite(
      'intended@example.test', 'pending', now + 60_000
    ));
    await setDoc(doc(firestore, 'invitations', 'expired'), invite(
      'student-1@example.test', 'pending', now - 60_000
    ));
    await setDoc(doc(firestore, 'invitations', 'revoked'), invite(
      'student-1@example.test', 'revoked', now + 60_000
    ));
    await setDoc(doc(firestore, 'invitations', 'reused'), {
      ...invite('student-1@example.test', 'accepted', now + 60_000),
      accepted_by: 'student-1',
      accepted_at: Timestamp.fromMillis(now - 30_000)
    });
  });

  const wrongEmail = environment.authenticatedContext('student-1', {
    email: 'another@example.test'
  }).firestore();
  const matchingEmail = environment.authenticatedContext('student-1', {
    email: 'student-1@example.test'
  }).firestore();
  const tryAcceptance = (firestore, invitationId) => updateDoc(
    doc(firestore, 'invitations', invitationId),
    {
      status: 'accepted',
      accepted_by: 'student-1',
      accepted_at: serverTimestamp()
    }
  );

  await assertFails(tryAcceptance(wrongEmail, 'wrong-email'));
  await assertFails(tryAcceptance(matchingEmail, 'expired'));
  await assertFails(tryAcceptance(matchingEmail, 'revoked'));
  await assertFails(tryAcceptance(matchingEmail, 'reused'));
});

test('limits docentes to courses they own, even when legacy sharing lists them', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'teacher-1'), profile('teacher-1', 'world-1', 'docente'));
    await setDoc(doc(firestore, 'missions', 'mission-1'), {
      course_id: 'course-1',
      title: 'Assigned course mission'
    });
    await setDoc(doc(firestore, 'stages', 'stage-1'), {
      course_id: 'course-1',
      name: 'Assigned course stage'
    });
    await setDoc(doc(firestore, 'tasks', 'task-1'), {
      mission_id: 'mission-1',
      title: 'Assigned course task'
    });
    await setDoc(doc(firestore, 'progress', 'progress-1'), {
      user_id: 'student-1',
      mission_id: 'mission-1',
      task_id: 'task-1',
      status: 'completed'
    });
    await setDoc(doc(firestore, 'courses', 'course-2'), {
      name: 'Another course',
      world_id: 'world-1',
      docente_id: 'teacher-2',
      is_active: true
    });
    await setDoc(doc(firestore, 'courses', 'course-3'), {
      name: 'Shared course',
      world_id: 'world-1',
      docente_id: 'teacher-2',
      docente_ids: ['teacher-1'],
      is_active: true
    });
    await setDoc(doc(firestore, 'missions', 'mission-2'), {
      course_id: 'course-2',
      title: 'Another course mission'
    });
    await setDoc(doc(firestore, 'stages', 'stage-2'), {
      course_id: 'course-2',
      name: 'Another course stage'
    });
    await setDoc(doc(firestore, 'tasks', 'task-2'), {
      mission_id: 'mission-2',
      title: 'Another course task'
    });
    await setDoc(doc(firestore, 'progress', 'progress-2'), {
      user_id: 'student-1',
      mission_id: 'mission-2',
      task_id: 'task-2',
      status: 'completed'
    });
    await setDoc(doc(firestore, 'daily_mission_completions', 'completion-1'), {
      user_id: 'student-1',
      course_id: 'course-1',
      approval_status: 'pending_approval'
    });
    await setDoc(doc(firestore, 'daily_mission_completions', 'completion-2'), {
      user_id: 'student-1',
      course_id: 'course-2',
      approval_status: 'pending_approval'
    });
  });

  const teacher = environment.authenticatedContext('teacher-1').firestore();
  await assertSucceeds(getDocs(query(
    collection(teacher, 'courses'),
    where('docente_id', '==', 'teacher-1'),
    where('is_active', '==', true)
  )));
  await assertSucceeds(getDoc(doc(teacher, 'courses', 'course-1')));
  await assertFails(getDoc(doc(teacher, 'courses', 'course-3')));
  await assertFails(getDoc(
    doc(teacher, 'course_memberships', 'student-1', 'courses', 'course-3')
  ));
  await assertFails(setDoc(
    doc(teacher, 'course_memberships', 'student-1', 'courses', 'course-3'),
    {
      user_id: 'student-1',
      course_id: 'course-3',
      is_active: true
    }
  ));
  await assertSucceeds(getDocs(query(
    collection(teacher, 'missions'),
    where('course_id', '==', 'course-1')
  )));
  await assertSucceeds(getDocs(query(
    collection(teacher, 'stages'),
    where('course_id', '==', 'course-1')
  )));
  await assertSucceeds(getDocs(query(
    collection(teacher, 'tasks'),
    where('mission_id', '==', 'mission-1')
  )));
  await assertSucceeds(getDoc(doc(teacher, 'progress', 'progress-1')));
  await assertFails(getDoc(doc(teacher, 'progress', 'progress-2')));
  await assertSucceeds(updateDoc(doc(teacher, 'progress', 'progress-1'), {
    approval_status: 'approved'
  }));
  await assertFails(updateDoc(doc(teacher, 'progress', 'progress-2'), {
    approval_status: 'approved'
  }));
  await assertSucceeds(updateDoc(
    doc(teacher, 'daily_mission_completions', 'completion-1'),
    { approval_status: 'approved' }
  ));
  await assertFails(updateDoc(
    doc(teacher, 'daily_mission_completions', 'completion-2'),
    { approval_status: 'approved' }
  ));
  await assertSucceeds(setDoc(doc(teacher, 'syndicates', 'syndicate-1'), {
    course_id: 'course-1',
    name: 'Assigned'
  }));
  await assertFails(setDoc(doc(teacher, 'syndicates', 'syndicate-2'), {
    course_id: 'course-2',
    name: 'Not assigned'
  }));
  await assertFails(getDoc(doc(teacher, 'courses', 'course-2')));
  await assertFails(getDocs(query(
    collection(teacher, 'missions'),
    where('course_id', '==', 'course-2')
  )));
  await assertFails(getDoc(doc(teacher, 'missions', 'mission-2')));
  await assertFails(getDoc(doc(teacher, 'stages', 'stage-2')));
  await assertFails(getDoc(doc(teacher, 'tasks', 'task-2')));
  await assertFails(setDoc(doc(teacher, 'enrollments', 'outside-course'), {
    user_id: 'student-1',
    course_id: 'course-2',
    is_active: true
  }));
  await assertFails(setDoc(
    doc(teacher, 'course_memberships', 'student-1', 'courses', 'course-2'),
    {
      user_id: 'student-1',
      course_id: 'course-2',
      is_active: true
    }
  ));
  await assertFails(getDoc(
    doc(teacher, 'course_memberships', 'student-1', 'courses', 'course-2')
  ));

  const studentInvitation = {
    email: 'student-3@example.test',
    role: 'estudiante',
    world_id: 'world-1',
    course_id: 'course-1',
    course_name: 'Invited course',
    created_by: 'teacher-1',
    created_at: serverTimestamp(),
    expires_at: Timestamp.fromDate(new Date(Date.now() + 24 * 60 * 60 * 1000)),
    status: 'pending'
  };
  await assertSucceeds(setDoc(
    doc(teacher, 'invitations', 'teacher-student-invite'),
    studentInvitation
  ));
  await assertFails(setDoc(
    doc(teacher, 'invitations', 'teacher-outside-course-invite'),
    { ...studentInvitation, course_id: 'course-2' }
  ));
  await assertFails(setDoc(
    doc(teacher, 'invitations', 'teacher-role-invite'),
    { ...studentInvitation, role: 'docente' }
  ));
  await assertFails(setDoc(
    doc(teacher, 'invitations', 'teacher-course-name-mismatch'),
    { ...studentInvitation, course_name: 'Different course' }
  ));

  await assertSucceeds(getDocs(query(
    collection(teacher, 'invitations'),
    where('created_by', '==', 'teacher-1')
  )));
  await assertSucceeds(updateDoc(
    doc(teacher, 'invitations', 'teacher-student-invite'),
    {
      status: 'revoked',
      revoked_by: 'teacher-1',
      revoked_at: serverTimestamp(),
      updated_at: serverTimestamp()
    }
  ));
});

test('limits teacher roster reads and audited removals to the owned course', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'teacher-1'), profile('teacher-1', 'world-1', 'docente'));
    await setDoc(doc(firestore, 'users', 'student-1'), profile('student-1'));
    await setDoc(doc(firestore, 'users', 'student-2'), profile('student-2'));
    await setDoc(doc(firestore, 'courses', 'course-2'), {
      name: 'Other course',
      world_id: 'world-1',
      docente_id: 'teacher-2',
      is_active: true
    });
    await setDoc(doc(firestore, 'course_memberships', 'student-1', 'courses', 'course-1'), {
      user_id: 'student-1',
      course_id: 'course-1',
      is_active: true
    });
    await setDoc(doc(firestore, 'course_memberships', 'student-2', 'courses', 'course-2'), {
      user_id: 'student-2',
      course_id: 'course-2',
      is_active: true
    });
    await setDoc(doc(firestore, 'enrollments', 'student-1-course-1'), {
      user_id: 'student-1',
      course_id: 'course-1',
      is_active: true
    });
    await setDoc(doc(firestore, 'enrollments', 'student-2-course-2'), {
      user_id: 'student-2',
      course_id: 'course-2',
      is_active: true
    });
  });

  const teacher = environment.authenticatedContext('teacher-1').firestore();
  await assertSucceeds(getDocs(query(
    collection(teacher, 'course_memberships', 'student-1', 'courses'),
    where('course_id', '==', 'course-1'),
    where('is_active', '==', true)
  )));
  await assertFails(getDocs(query(
    collection(teacher, 'course_memberships', 'student-2', 'courses'),
    where('course_id', '==', 'course-2'),
    where('is_active', '==', true)
  )));
  await assertSucceeds(getDocs(query(
    collection(teacher, 'enrollments'),
    where('course_id', '==', 'course-1'),
    where('is_active', '==', true)
  )));
  await assertFails(getDocs(query(
    collection(teacher, 'enrollments'),
    where('course_id', '==', 'course-2'),
    where('is_active', '==', true)
  )));

  const auditRef = doc(teacher, 'student_association_audit', 'teacher-course-removal');
  const ownRemoval = writeBatch(teacher);
  ownRemoval.update(
    doc(teacher, 'course_memberships', 'student-1', 'courses', 'course-1'),
    { is_active: false, last_admin_audit_id: auditRef.id }
  );
  ownRemoval.update(doc(teacher, 'enrollments', 'student-1-course-1'), {
    is_active: false,
    last_admin_audit_id: auditRef.id
  });
  ownRemoval.set(auditRef, {
    user_id: 'student-1',
    actor_uid: 'teacher-1',
    entity_type: 'course_enrollment',
    entity_id: 'student-1/course-1',
    action: 'deactivated',
    reason: 'Retiro solicitado',
    course_id: 'course-1',
    changed_at: serverTimestamp()
  });
  await assertSucceeds(ownRemoval.commit());

  const reactivationAudit = doc(teacher, 'student_association_audit', 'teacher-reactivation');
  const reactivation = writeBatch(teacher);
  reactivation.update(
    doc(teacher, 'course_memberships', 'student-1', 'courses', 'course-1'),
    { is_active: true, last_admin_audit_id: reactivationAudit.id }
  );
  await assertFails(reactivation.commit());
  const outsideRemoval = writeBatch(teacher);
  const outsideAudit = doc(teacher, 'student_association_audit', 'teacher-outside-removal');
  outsideRemoval.update(
    doc(teacher, 'course_memberships', 'student-2', 'courses', 'course-2'),
    { is_active: false, last_admin_audit_id: outsideAudit.id }
  );
  await assertFails(outsideRemoval.commit());
});

test('prevents anonymous profiles, self-assigned admin roles, and additional self-granted memberships', async () => {
  const anonymous = environment.unauthenticatedContext().firestore();
  await assertFails(setDoc(doc(anonymous, 'users', 'anonymous-1'), profile('anonymous-1')));

  const admin = environment.authenticatedContext('admin-1').firestore();
  await assertFails(setDoc(
    doc(admin, 'users', 'direct-teacher'),
    profile('direct-teacher', 'world-1', 'docente')
  ));
  await assertFails(setDoc(
    doc(admin, 'worlds', 'world-1', 'members', 'direct-teacher'),
    membership('direct-teacher', 'world-1', 'docente')
  ));

  const student = environment.authenticatedContext('student-1').firestore();
  await assertFails(setDoc(
    doc(student, 'users', 'student-1'),
    profile('student-1', 'world-1', 'admin')
  ));

  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'student-1'), profile('student-1'));
  });
  await assertFails(setDoc(
    doc(student, 'worlds', 'world-2', 'members', 'student-1'),
    membership('student-1', 'world-2')
  ));
});

test('limits membership reads and writes to the owner or an admin', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    await setDoc(
      doc(context.firestore(), 'worlds', 'world-1', 'members', 'student-1'),
      membership('student-1')
    );
  });

  const owner = environment.authenticatedContext('student-1').firestore();
  const otherStudent = environment.authenticatedContext('student-2').firestore();
  const admin = environment.authenticatedContext('admin-1').firestore();
  const memberPath = ['worlds', 'world-1', 'members', 'student-1'];

  await assertSucceeds(getDoc(doc(owner, ...memberPath)));
  await assertFails(getDoc(doc(otherStudent, ...memberPath)));
  await assertFails(updateDoc(doc(owner, ...memberPath), { is_active: false }));
  await assertFails(updateDoc(doc(admin, ...memberPath), { is_active: false }));

  const adminBatch = writeBatch(admin);
  const auditRef = doc(admin, 'student_association_audit', 'world-membership-change');
  adminBatch.update(doc(admin, ...memberPath), {
    is_active: false,
    last_admin_audit_id: auditRef.id,
    updated_at: serverTimestamp()
  });
  adminBatch.set(auditRef, {
    user_id: 'student-1',
    actor_uid: 'admin-1',
    entity_type: 'world_membership',
    entity_id: 'world-1/student-1',
    action: 'deactivated',
    reason: 'Cambio administrativo aprobado',
    world_id: 'world-1',
    changed_at: serverTimestamp()
  });
  await assertSucceeds(adminBatch.commit());
});

test('moves legacy membership without deleting the old relation or changing the UID history', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'student-1'), {
      ...profile('student-1'),
      xp_total: 80
    });
    await setDoc(
      doc(firestore, 'worlds', 'world-1', 'members', 'student-1'),
      membership('student-1')
    );
  });

  const admin = environment.authenticatedContext('admin-1').firestore();
  const userRef = doc(admin, 'users', 'student-1');
  const previousMemberRef = doc(admin, 'worlds', 'world-1', 'members', 'student-1');
  const nextMemberRef = doc(admin, 'worlds', 'world-2', 'members', 'student-1');
  const previousAuditRef = doc(admin, 'student_association_audit', 'move-from-world');
  const nextAuditRef = doc(admin, 'student_association_audit', 'move-to-world');
  const timestamp = serverTimestamp();

  await assertSucceeds(runTransaction(admin, async transaction => {
      const [userSnapshot, previousMember] = await Promise.all([
        transaction.get(userRef),
        transaction.get(previousMemberRef)
      ]);
      transaction.update(userRef, { world_id: 'world-2' });
      transaction.update(previousMemberRef, {
        is_active: false,
        last_admin_audit_id: previousAuditRef.id,
        updated_at: timestamp
      });
      transaction.set(nextMemberRef, {
        ...membership('student-1', 'world-2'),
        last_admin_audit_id: nextAuditRef.id,
        created_at: timestamp,
        updated_at: timestamp
      });
      transaction.set(previousAuditRef, {
        user_id: 'student-1',
        actor_uid: 'admin-1',
        entity_type: 'world_membership',
        entity_id: 'world-1/student-1',
        action: 'deactivated',
        reason: 'Cambio de mundo solicitado',
        world_id: 'world-1',
        changed_at: timestamp
      });
      transaction.set(nextAuditRef, {
        user_id: 'student-1',
        actor_uid: 'admin-1',
        entity_type: 'world_membership',
        entity_id: 'world-2/student-1',
        action: 'activated',
        reason: 'Cambio de mundo solicitado',
        world_id: 'world-2',
        changed_at: timestamp
      });
      assert.equal(userSnapshot.data().xp_total, 80);
      assert.equal(previousMember.data().is_active, true);
    }));

  const [user, previousMember, nextMember] = await Promise.all([
    getDoc(userRef),
    getDoc(previousMemberRef),
    getDoc(nextMemberRef)
  ]);
  assert.equal(user.id, 'student-1');
  assert.equal(user.data().xp_total, 80);
  assert.equal(previousMember.exists(), true);
  assert.equal(previousMember.data().is_active, false);
  assert.equal(nextMember.data().world_id, 'world-2');
});

test('adds a second world membership under the same UID without modifying the legacy profile', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'student-1'), {
      ...profile('student-1'),
      xp_total: 215
    });
    await setDoc(
      doc(firestore, 'worlds', 'world-1', 'members', 'student-1'),
      membership('student-1')
    );
  });

  const student = environment.authenticatedContext('student-1').firestore();
  await assertFails(setDoc(
    doc(student, 'worlds', 'world-2', 'members', 'student-1'),
    membership('student-1', 'world-2')
  ));

  const admin = environment.authenticatedContext('admin-1').firestore();
  const worldRef = doc(admin, 'worlds', 'world-2');
  const memberRef = doc(admin, 'worlds', 'world-2', 'members', 'student-1');
  const auditRef = doc(admin, 'student_association_audit', 'second-world-membership');
  await assertSucceeds(runTransaction(admin, async transaction => {
    const [worldSnapshot, memberSnapshot] = await Promise.all([
      transaction.get(worldRef),
      transaction.get(memberRef)
    ]);
    assert.equal(worldSnapshot.data().is_active, true);
    assert.equal(memberSnapshot.exists(), false);
    transaction.set(memberRef, {
      ...membership('student-1', 'world-2'),
      last_admin_audit_id: auditRef.id
    });
    transaction.set(auditRef, {
      user_id: 'student-1',
      actor_uid: 'admin-1',
      entity_type: 'world_membership',
      entity_id: 'world-2/student-1',
      action: 'activated',
      reason: 'Segunda membresía autorizada',
      world_id: 'world-2',
      changed_at: serverTimestamp()
    });
  }));

  const user = await getDoc(doc(admin, 'users', 'student-1'));
  const userMemberships = await getDocs(query(
    collectionGroup(student, 'members'),
    where('user_id', '==', 'student-1')
  ));
  assert.equal(user.id, 'student-1');
  assert.equal(user.data().world_id, 'world-1');
  assert.equal(user.data().xp_total, 215);
  assert.equal(userMemberships.size, 2);
});

test('preserves legacy world creation while validating assigned categories and preventing changes', async () => {
  const admin = environment.authenticatedContext('admin-1').firestore();

  await assertSucceeds(setDoc(doc(admin, 'worlds', 'legacy-unclassified'), {
    name: 'Missing category',
    is_active: true
  }));
  await assertFails(setDoc(doc(admin, 'worlds', 'invalid-category'), {
    name: 'Invalid category',
    category: 'unknown',
    is_active: true
  }));
  await assertSucceeds(setDoc(doc(admin, 'worlds', 'new-world'), {
    name: 'New world',
    category: 'emprendimiento',
    is_active: true
  }));
  await assertSucceeds(updateDoc(doc(admin, 'worlds', 'world-1'), {
    category: 'educativo'
  }));
  await assertFails(updateDoc(doc(admin, 'worlds', 'world-2'), {
    category: 'emprendimiento'
  }));
});

test('allows only owner-filtered membership queries for non-admin users', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(
      doc(firestore, 'worlds', 'world-1', 'members', 'student-1'),
      membership('student-1')
    );
    await setDoc(
      doc(firestore, 'worlds', 'world-1', 'members', 'student-2'),
      membership('student-2')
    );
  });

  const student = environment.authenticatedContext('student-1').firestore();
  await assertSucceeds(getDoc(doc(student, 'worlds', 'world-1', 'members', 'student-1')));
  await assertFails(getDoc(doc(student, 'worlds', 'world-1', 'members', 'student-2')));
  await assertSucceeds(getDocs(query(
    collection(student, 'worlds', 'world-1', 'members'),
    where('user_id', '==', 'student-1')
  )));
  await assertSucceeds(getDocs(query(
    collectionGroup(student, 'members'),
    where('user_id', '==', 'student-1')
  )));
  await assertFails(getDocs(collectionGroup(student, 'members')));
  await assertFails(getDocs(collection(student, 'worlds', 'world-1', 'members')));
});

test('enforces explicit course memberships for direct course, mission, and task reads', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'system_settings', 'course_access'), { enabled: true });
    await setDoc(doc(firestore, 'users', 'enrolled-student'), {
      ...profile('enrolled-student')
    });
    await setDoc(doc(firestore, 'users', 'unassigned-student'), {
      ...profile('unassigned-student')
    });
    await setDoc(doc(firestore, 'users', 'teacher-1'), {
      ...profile('teacher-1', 'world-1', 'docente')
    });
    await setDoc(doc(firestore, 'courses', 'course-1'), {
      name: 'Authorized course',
      world_id: 'world-1',
      docente_id: 'teacher-1',
      is_active: true
    });
    await setDoc(doc(firestore, 'missions', 'mission-1'), {
      course_id: 'course-1',
      world_id: 'world-1',
      title: 'Authorized mission'
    });
    await setDoc(doc(firestore, 'tasks', 'task-1'), {
      mission_id: 'mission-1',
      title: 'Authorized task'
    });
    await setDoc(doc(firestore, 'daily_missions', 'daily-mission-1'), {
      course_id: 'course-1',
      title: 'Authorized daily mission'
    });
    await setDoc(doc(firestore, 'daily_mission_completions', 'completion-1'), {
      user_id: 'enrolled-student',
      daily_mission_id: 'daily-mission-1',
      course_id: 'course-1'
    });
    await setDoc(doc(firestore, 'class_sessions', 'class-session-1'), {
      course_id: 'course-1',
      title: 'Authorized class session'
    });
    await setDoc(
      doc(firestore, 'course_memberships', 'enrolled-student', 'courses', 'course-1'),
      {
        user_id: 'enrolled-student',
        course_id: 'course-1',
        is_active: true
      }
    );
    await setDoc(doc(firestore, 'enrollments', 'legacy-enrollment-1'), {
      user_id: 'enrolled-student',
      course_id: 'course-1',
      is_active: true
    });
  });

  const enrolled = environment.authenticatedContext('enrolled-student').firestore();
  const unassigned = environment.authenticatedContext('unassigned-student').firestore();
  const teacher = environment.authenticatedContext('teacher-1').firestore();

  await assertSucceeds(getDoc(doc(enrolled, 'courses', 'course-1')));
  await assertSucceeds(getDoc(doc(enrolled, 'missions', 'mission-1')));
  await assertSucceeds(getDoc(doc(enrolled, 'tasks', 'task-1')));
  await assertSucceeds(getDocs(query(
    collection(enrolled, 'missions'),
    where('course_id', '==', 'course-1')
  )));
  await assertSucceeds(getDocs(query(
    collection(enrolled, 'daily_missions'),
    where('course_id', '==', 'course-1')
  )));
  await assertSucceeds(getDocs(query(
    collection(enrolled, 'daily_mission_completions'),
    where('user_id', '==', 'enrolled-student'),
    where('course_id', '==', 'course-1')
  )));
  await assertFails(getDocs(query(
    collection(enrolled, 'courses'),
    where('world_id', '==', 'world-1'),
    where('is_active', '==', true)
  )));
  await assertSucceeds(getDocs(query(
    collection(enrolled, 'tasks'),
    where('mission_id', '==', 'mission-1')
  )));
  await assertSucceeds(getDoc(doc(enrolled, 'daily_missions', 'daily-mission-1')));
  await assertSucceeds(getDoc(doc(enrolled, 'class_sessions', 'class-session-1')));
  await assertSucceeds(getDoc(doc(teacher, 'courses', 'course-1')));
  await assertFails(getDoc(doc(unassigned, 'courses', 'course-1')));
  await assertFails(getDoc(doc(unassigned, 'missions', 'mission-1')));
  await assertFails(getDocs(query(
    collection(unassigned, 'missions'),
    where('course_id', '==', 'course-1')
  )));
  await assertFails(getDoc(doc(unassigned, 'tasks', 'task-1')));
  await assertFails(getDocs(collection(unassigned, 'courses')));
  await assertFails(getDoc(doc(unassigned, 'daily_missions', 'daily-mission-1')));
  await assertFails(getDocs(query(
    collection(unassigned, 'daily_missions'),
    where('course_id', '==', 'course-1')
  )));
  await assertFails(getDoc(doc(unassigned, 'class_sessions', 'class-session-1')));
  await assertFails(setDoc(doc(unassigned, 'enrollments', 'self-enrollment'), {
    user_id: 'unassigned-student',
    course_id: 'course-1',
    is_active: true
  }));
  await assertFails(setDoc(
    doc(unassigned, 'course_memberships', 'unassigned-student', 'courses', 'course-1'),
    { user_id: 'unassigned-student', course_id: 'course-1', is_active: true }
  ));

  const admin = environment.authenticatedContext('admin-1').firestore();
  const canonicalEnrollmentRef = doc(
    admin, 'course_memberships', 'enrolled-student', 'courses', 'course-1'
  );
  const legacyEnrollmentRef = doc(admin, 'enrollments', 'legacy-enrollment-1');
  await assertFails(updateDoc(canonicalEnrollmentRef, { is_active: false }));
  await assertFails(updateDoc(legacyEnrollmentRef, { is_active: false }));
  const enrollmentBatch = writeBatch(admin);
  const auditRef = doc(admin, 'student_association_audit', 'course-enrollment-change');
  enrollmentBatch.update(
    canonicalEnrollmentRef,
    { is_active: false, last_admin_audit_id: auditRef.id }
  );
  enrollmentBatch.update(legacyEnrollmentRef, {
    is_active: false,
    last_admin_audit_id: auditRef.id
  });
  enrollmentBatch.set(auditRef, {
    user_id: 'enrolled-student',
    actor_uid: 'admin-1',
    entity_type: 'course_enrollment',
    entity_id: 'enrolled-student/course-1',
    action: 'deactivated',
    reason: 'Retiro administrativo aprobado',
    course_id: 'course-1',
    changed_at: serverTimestamp()
  });
  await assertSucceeds(enrollmentBatch.commit());
  const noOpAuditRef = doc(admin, 'student_association_audit', 'course-no-op-audit');
  const noOpEnrollmentBatch = writeBatch(admin);
  noOpEnrollmentBatch.update(canonicalEnrollmentRef, {
    last_admin_audit_id: noOpAuditRef.id,
    updated_at: serverTimestamp()
  });
  noOpEnrollmentBatch.set(noOpAuditRef, {
    user_id: 'enrolled-student',
    actor_uid: 'admin-1',
    entity_type: 'course_enrollment',
    entity_id: 'enrolled-student/course-1',
    action: 'deactivated',
    reason: 'Intento de cambio sin transición',
    course_id: 'course-1',
    changed_at: serverTimestamp()
  });
  await assertFails(noOpEnrollmentBatch.commit());
  await assertFails(getDoc(doc(enrolled, 'courses', 'course-1')));
});

test('requires every admin-created association audit entry to match an atomic association change', async () => {
  const admin = environment.authenticatedContext('admin-1').firestore();
  const auditRef = doc(admin, 'student_association_audit', 'audit-1');
  await assertFails(setDoc(auditRef, {
    user_id: 'student-1',
    actor_uid: 'admin-1',
    entity_type: 'world_membership',
    entity_id: 'world-1/student-1',
    action: 'activated',
    reason: 'Asignación autorizada',
    world_id: 'world-1',
    changed_at: serverTimestamp()
  }));

  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'student-1'), profile('student-1'));
  });
  const memberRef = doc(admin, 'worlds', 'world-1', 'members', 'student-1');
  const matchingAuditRef = doc(admin, 'student_association_audit', 'matching-audit');
  const membershipBatch = writeBatch(admin);
  membershipBatch.set(memberRef, {
    ...membership('student-1'),
    last_admin_audit_id: matchingAuditRef.id
  });
  membershipBatch.set(matchingAuditRef, {
    user_id: 'student-1',
    actor_uid: 'admin-1',
    entity_type: 'world_membership',
    entity_id: 'world-1/student-1',
    action: 'activated',
    reason: 'Asignación autorizada',
    world_id: 'world-1',
    changed_at: serverTimestamp()
  });
  await assertSucceeds(membershipBatch.commit());
  await assertFails(updateDoc(memberRef, { is_active: false }));

  const noOpAuditRef = doc(admin, 'student_association_audit', 'no-op-audit');
  const noOpBatch = writeBatch(admin);
  noOpBatch.update(memberRef, {
    last_admin_audit_id: noOpAuditRef.id,
    updated_at: serverTimestamp()
  });
  noOpBatch.set(noOpAuditRef, {
    user_id: 'student-1',
    actor_uid: 'admin-1',
    entity_type: 'world_membership',
    entity_id: 'world-1/student-1',
    action: 'activated',
    reason: 'Intento de cambio sin transición',
    world_id: 'world-1',
    changed_at: serverTimestamp()
  });
  await assertFails(noOpBatch.commit());

  const student = environment.authenticatedContext('student-1').firestore();
  await assertFails(getDoc(doc(student, 'student_association_audit', matchingAuditRef.id)));

  const tamperedAudit = doc(admin, 'student_association_audit', 'forged-actor');
  const tamperedBatch = writeBatch(admin);
  tamperedBatch.update(memberRef, {
    is_active: false,
    last_admin_audit_id: tamperedAudit.id,
    updated_at: serverTimestamp()
  });
  tamperedBatch.set(tamperedAudit, {
    user_id: 'student-1',
    actor_uid: 'another-admin',
    entity_type: 'world_membership',
    entity_id: 'world-1/student-1',
    action: 'deactivated',
    reason: 'Cambio no asociado',
    world_id: 'world-1',
    changed_at: serverTimestamp()
  });
  await assertFails(tamperedBatch.commit());
});

test('allows admin collection-group reads of canonical course memberships only', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(
      doc(firestore, 'course_memberships', 'student-1', 'courses', 'course-1'),
      { user_id: 'student-1', course_id: 'course-1', is_active: true }
    );
    await setDoc(doc(firestore, 'courses', 'course-1'), {
      name: 'Course document',
      is_active: true
    });
    await setDoc(doc(firestore, 'users', 'student-1'), profile('student-1'));
  });

  const admin = environment.authenticatedContext('admin-1').firestore();
  const student = environment.authenticatedContext('student-1').firestore();
  const memberships = await getDocs(collectionGroup(admin, 'courses'));
  assert.equal(memberships.size, 2);
  await assertFails(getDocs(collectionGroup(student, 'courses')));
});

test('keeps student association audit entries immutable', async () => {
  const admin = environment.authenticatedContext('admin-1').firestore();
  const auditRef = doc(admin, 'student_association_audit', 'audit-immutable');
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'student-1'), profile('student-1'));
  });
  const memberRef = doc(admin, 'worlds', 'world-1', 'members', 'student-1');
  const batch = writeBatch(admin);
  batch.set(memberRef, {
    ...membership('student-1'),
    last_admin_audit_id: auditRef.id
  });
  batch.set(auditRef, {
    user_id: 'student-1',
    actor_uid: 'admin-1',
    entity_type: 'world_membership',
    entity_id: 'world-1/student-1',
    action: 'activated',
    reason: 'Registro válido de auditoría',
    world_id: 'world-1',
    changed_at: serverTimestamp()
  });
  await assertSucceeds(batch.commit());
  await assertFails(updateDoc(auditRef, { reason: 'Alterado' }));
});

test('enforces course module writes while preserving legacy access and historical reads', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'courses', 'course-1'), {
      name: 'Modules disabled course',
      world_id: 'world-1',
      docente_id: 'teacher-1',
      is_active: true,
      modules: {
        rankings: false,
        qrAttendance: false,
        softSkills: false,
        justifications: false,
        teams: false,
        gaming: false
      }
    });
    await setDoc(doc(firestore, 'courses', 'legacy-course'), {
      name: 'Legacy course',
      world_id: 'world-1',
      docente_id: 'teacher-1',
      is_active: true
    });
    await setDoc(doc(firestore, 'courses', 'enabled-course'), {
      name: 'Enabled course',
      world_id: 'world-1',
      docente_id: 'teacher-1',
      is_active: true,
      modules: {
        rankings: true,
        qrAttendance: true,
        softSkills: true,
        justifications: true,
        teams: true,
        gaming: true
      }
    });
    await setDoc(doc(firestore, 'users', 'student-1'), profile('student-1'));
    await setDoc(doc(firestore, 'syndicates', 'disabled-team'), {
      name: 'Disabled team',
      course_id: 'course-1',
      world_id: 'world-1'
    });
    await setDoc(doc(firestore, 'syndicates', 'legacy-team'), {
      name: 'Legacy team',
      course_id: 'legacy-course',
      world_id: 'world-1'
    });
    await setDoc(doc(firestore, 'class_sessions', 'disabled-session'), {
      course_id: 'course-1',
      title: 'Historical disabled session'
    });
    await setDoc(doc(firestore, 'soft_skills_xp', 'historical-soft-skill'), {
      student_id: 'student-1',
      course_id: 'course-1',
      skill_type: 'innovacion',
      total_xp: 10
    });
    await setDoc(doc(firestore, 'absence_justifications', 'historical-justification'), {
      student_id: 'student-1',
      course_id: 'course-1',
      status: 'active'
    });
  });

  const admin = environment.authenticatedContext('admin-1').firestore();
  const student = environment.authenticatedContext('student-1').firestore();

  await assertFails(updateDoc(doc(admin, 'courses', 'course-1'), {
    modules: { teams: 'disabled' }
  }));
  await assertFails(updateDoc(doc(admin, 'courses', 'course-1'), {
    modules: { teams: false, unsupported: true }
  }));
  await assertFails(updateDoc(doc(admin, 'users', 'student-1'), {
    syndicate_id: 'disabled-team'
  }));

  await assertFails(setDoc(doc(admin, 'syndicates', 'new-disabled-team'), {
    name: 'New team',
    course_id: 'course-1'
  }));
  await assertSucceeds(setDoc(doc(admin, 'syndicates', 'new-legacy-team'), {
    name: 'New legacy team',
    course_id: 'legacy-course'
  }));
  await assertSucceeds(setDoc(doc(admin, 'syndicates', 'new-enabled-team'), {
    name: 'New enabled team',
    course_id: 'enabled-course'
  }));
  await assertFails(updateDoc(doc(student, 'users', 'student-1'), {
    syndicate_id: 'disabled-team'
  }));
  await assertSucceeds(updateDoc(doc(student, 'users', 'student-1'), {
    syndicate_id: 'legacy-team'
  }));

  await assertFails(setDoc(doc(student, 'syndicate_members', 'disabled-member'), {
    user_id: 'student-1',
    syndicate_id: 'disabled-team'
  }));
  await assertSucceeds(setDoc(doc(student, 'syndicate_members', 'legacy-member'), {
    user_id: 'student-1',
    syndicate_id: 'legacy-team'
  }));
  await assertSucceeds(setDoc(doc(student, 'syndicate_members', 'enabled-member'), {
    user_id: 'student-1',
    syndicate_id: 'new-enabled-team'
  }));

  await assertFails(setDoc(doc(admin, 'class_sessions', 'new-disabled-session'), {
    course_id: 'course-1',
    title: 'New session'
  }));
  await assertSucceeds(setDoc(doc(admin, 'class_sessions', 'new-legacy-session'), {
    course_id: 'legacy-course',
    title: 'Legacy session'
  }));
  await assertSucceeds(setDoc(doc(admin, 'class_sessions', 'new-enabled-session'), {
    course_id: 'enabled-course',
    title: 'Enabled session'
  }));
  await assertFails(setDoc(doc(student, 'attendance_records', 'disabled-attendance'), {
    student_id: 'student-1',
    course_id: 'course-1',
    session_id: 'disabled-session'
  }));
  await assertSucceeds(setDoc(doc(student, 'attendance_records', 'legacy-attendance'), {
    student_id: 'student-1',
    course_id: 'legacy-course',
    session_id: 'new-legacy-session'
  }));
  await assertSucceeds(setDoc(doc(student, 'attendance_records', 'enabled-attendance'), {
    student_id: 'student-1',
    course_id: 'enabled-course',
    session_id: 'new-enabled-session'
  }));

  await assertFails(setDoc(doc(student, 'soft_skills_xp', 'disabled-xp'), {
    student_id: 'student-1',
    course_id: 'course-1',
    skill_type: 'innovacion',
    total_xp: 5
  }));
  await assertFails(updateDoc(doc(student, 'soft_skills_xp', 'historical-soft-skill'), {
    skill_type: 'responsabilidad'
  }));
  await assertSucceeds(setDoc(doc(student, 'soft_skills_xp', 'responsabilidad-xp'), {
    student_id: 'student-1',
    course_id: 'course-1',
    skill_type: 'responsabilidad',
    total_xp: 5
  }));
  await assertSucceeds(setDoc(doc(student, 'soft_skills_log', 'responsabilidad-log'), {
    student_id: 'student-1',
    course_id: 'course-1',
    skill_type: 'responsabilidad',
    xp_earned: 5
  }));
  await assertSucceeds(setDoc(doc(student, 'soft_skills_xp', 'enabled-xp'), {
    student_id: 'student-1',
    course_id: 'enabled-course',
    skill_type: 'innovacion',
    total_xp: 5
  }));

  await assertFails(setDoc(doc(admin, 'absence_justifications', 'disabled-justification'), {
    student_id: 'student-1',
    course_id: 'course-1',
    status: 'active'
  }));
  await assertSucceeds(setDoc(doc(admin, 'absence_justifications', 'legacy-justification'), {
    student_id: 'student-1',
    course_id: 'legacy-course',
    status: 'active'
  }));
  await assertSucceeds(setDoc(doc(admin, 'absence_justifications', 'enabled-justification'), {
    student_id: 'student-1',
    course_id: 'enabled-course',
    status: 'active'
  }));

  await assertSucceeds(getDoc(doc(student, 'syndicates', 'disabled-team')));
  await assertSucceeds(getDoc(doc(student, 'class_sessions', 'disabled-session')));
  await assertSucceeds(getDoc(doc(student, 'soft_skills_xp', 'historical-soft-skill')));
  await assertSucceeds(getDoc(doc(student, 'absence_justifications', 'historical-justification')));
});

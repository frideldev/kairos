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
  deleteField,
  doc,
  getDocs,
  getDoc,
  increment,
  orderBy,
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

test('TV panel settings are private to the course manager and validate display options', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'teacher-1'), profile('teacher-1', 'world-1', 'docente'));
    await setDoc(doc(firestore, 'users', 'teacher-2'), profile('teacher-2', 'world-1', 'docente'));
    await setDoc(doc(firestore, 'users', 'student-1'), profile('student-1'));
    await setDoc(doc(firestore, 'courses', 'course-2'), {
      name: 'Another course',
      world_id: 'world-1',
      docente_id: 'teacher-2',
      is_active: true
    });
  });

  const settings = {
    course_id: 'course-1',
    privacy_mode: 'first_initial',
    visible_sections: {
      teams: true,
      ranking: true,
      activity: false,
      challenges: true,
      qr: true
    },
    updated_by: 'teacher-1',
    updated_at: serverTimestamp()
  };
  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const student = environment.authenticatedContext('student-1').firestore();
  const otherTeacher = environment.authenticatedContext('teacher-2').firestore();
  const admin = environment.authenticatedContext('admin-1').firestore();
  const settingsRef = doc(teacher, 'courses', 'course-1', 'tv_panel_settings', 'display');

  await assertSucceeds(setDoc(settingsRef, settings));
  await assertSucceeds(getDoc(settingsRef));
  const adminSettingsRef = doc(admin, 'courses', 'course-1', 'tv_panel_settings', 'display');
  await assertSucceeds(getDoc(adminSettingsRef));
  await assertSucceeds(setDoc(adminSettingsRef, {
    ...settings,
    updated_by: 'admin-1',
    updated_at: serverTimestamp()
  }));
  await assertFails(getDoc(doc(student, 'courses', 'course-1', 'tv_panel_settings', 'display')));
  await assertFails(setDoc(
    doc(student, 'courses', 'course-1', 'tv_panel_settings', 'display'),
    settings
  ));
  await assertFails(setDoc(
    doc(otherTeacher, 'courses', 'course-1', 'tv_panel_settings', 'display'),
    { ...settings, updated_by: 'teacher-2', updated_at: serverTimestamp() }
  ));
  await assertFails(setDoc(
    doc(teacher, 'courses', 'course-1', 'tv_panel_settings', 'display'),
    {
      ...settings,
      privacy_mode: 'show_everything',
      updated_at: serverTimestamp()
    }
  ));
  await assertFails(setDoc(
    settingsRef,
    {
      ...settings,
      visible_sections: {
        teams: false,
        ranking: false,
        activity: false,
        challenges: false,
        qr: false
      },
      updated_at: serverTimestamp()
    }
  ));
  await assertFails(setDoc(
    settingsRef,
    {
      ...settings,
      visible_sections: {
        ...settings.visible_sections,
        private_notes: true
      },
      updated_at: serverTimestamp()
    }
  ));
});

test('TV panel subscriptions are readable by the assigned course teacher', async () => {
  const now = Timestamp.now();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dayStart = Timestamp.fromDate(today);
  const dayDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'teacher-1'), profile('teacher-1', 'world-1', 'docente'));
    await setDoc(doc(firestore, 'class_sessions', 'tv-session'), {
      course_id: 'course-1',
      status: 'active'
    });
    await setDoc(doc(firestore, 'attendance_records', 'tv-attendance'), {
      course_id: 'course-1',
      session_id: 'tv-session'
    });
    await setDoc(doc(firestore, 'syndicates', 'tv-team'), {
      course_id: 'course-1'
    });
    await setDoc(doc(
      firestore,
      'course_team_memberships',
      'student-1',
      'course_teams',
      'course-1'
    ), {
      user_id: 'student-1',
      course_id: 'course-1',
      syndicate_id: 'tv-team',
      is_active: true
    });
    await setDoc(doc(firestore, 'course_xp_ledger', 'tv-xp'), {
      course_id: 'course-1',
      created_at: now
    });
    await setDoc(doc(firestore, 'soft_skills_log', 'tv-soft-skill'), {
      course_id: 'course-1',
      granted_at: now
    });
    await setDoc(doc(firestore, 'daily_missions', 'tv-activity'), {
      course_id: 'course-1',
      day_date: dayDate,
      audience_type: 'course',
      audience_ready: true,
      is_active: true
    });
    await setDoc(doc(firestore, 'gaming_plugin_instances', 'tv-instance'), {
      course_id: 'course-1'
    });
    await setDoc(doc(
      firestore,
      'gaming_plugin_instances',
      'tv-instance',
      'participants',
      'tv-team',
      'rewards',
      'final'
    ), {
      course_id: 'course-1',
      created_at: now,
      instance_id: 'tv-instance',
      audited_team_id: 'tv-team'
    });
  });

  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const subscriptions = [
    ['sessions', query(
      collection(teacher, 'class_sessions'),
      where('course_id', '==', 'course-1')
    )],
    ['attendance', query(
      collection(teacher, 'attendance_records'),
      where('session_id', 'in', ['tv-session'])
    )],
    ['teams', query(
      collection(teacher, 'syndicates'),
      where('course_id', '==', 'course-1')
    )],
    ['memberships', query(
      collectionGroup(teacher, 'course_teams'),
      where('course_id', '==', 'course-1')
    )],
    ['ledger', query(
      collection(teacher, 'course_xp_ledger'),
      where('course_id', '==', 'course-1'),
      where('created_at', '>=', dayStart)
    )],
    ['soft skills', query(
      collection(teacher, 'soft_skills_log'),
      where('course_id', '==', 'course-1'),
      where('granted_at', '>=', dayStart)
    )],
    ['activities', query(
      collection(teacher, 'daily_missions'),
      where('course_id', '==', 'course-1'),
      where('day_date', '==', dayDate)
    )],
    ['gaming instances', query(
      collection(teacher, 'gaming_plugin_instances'),
      where('course_id', '==', 'course-1')
    )],
    ['gaming rewards', query(
      collectionGroup(teacher, 'rewards'),
      where('course_id', '==', 'course-1'),
      where('created_at', '>=', dayStart)
    )]
  ];

  for (const [subscription, request] of subscriptions) {
    try {
      await assertSucceeds(getDocs(request));
    } catch (error) {
      throw new Error(`TV panel subscription "${subscription}" was denied.`, {
        cause: error
      });
    }
  }
});

async function seedCourseTeamFlow(studentIds, {
  teamId = 'team-1',
  maxMembers = 5,
  memberCount = 0,
  isActive = true
} = {}) {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'syndicates', teamId), {
      course_id: 'course-1',
      name: teamId,
      is_active: isActive,
      max_members: maxMembers,
      member_count: memberCount
    });
    for (const studentId of studentIds) {
      await setDoc(doc(firestore, 'users', studentId), profile(studentId));
      await setDoc(
        doc(firestore, 'course_memberships', studentId, 'courses', 'course-1'),
        { user_id: studentId, course_id: 'course-1', is_active: true }
      );
    }
  });
}

async function createJoinRequest(firestore, userId, teamId = 'team-1') {
  const requestRef = doc(
    firestore,
    'team_membership_requests',
    userId,
    'course_requests',
    'course-1'
  );
  const eventRef = doc(collection(
    firestore,
    'team_membership_requests',
    userId,
    'course_requests',
    'course-1',
    'history'
  ));
  const batch = writeBatch(firestore);
  batch.set(requestRef, {
    user_id: userId,
    course_id: 'course-1',
    action: 'join',
    syndicate_id: teamId,
    proposed_member_ids: [userId],
    status: 'pending',
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
    last_event_id: eventRef.id
  });
  batch.set(eventRef, {
    id: eventRef.id,
    user_id: userId,
    course_id: 'course-1',
    request_action: 'join',
    request_status: 'pending',
    syndicate_id: teamId,
    actor_id: userId,
    created_at: serverTimestamp()
  });
  await batch.commit();
  return { requestRef, eventRef };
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
    await setDoc(doc(firestore, 'users', 'student-3'), profile('student-3'));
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
      title: 'Authorized class session',
      status: 'active',
      qr_token: 'student-session-token',
      session_code: '123456'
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
  await assertSucceeds(getDocs(query(
    collection(enrolled, 'class_sessions'),
    where('course_id', '==', 'course-1'),
    where('qr_token', '==', 'student-session-token'),
    where('status', '==', 'active')
  )));
  await assertFails(getDocs(query(
    collection(enrolled, 'class_sessions'),
    where('qr_token', '==', 'student-session-token'),
    where('status', '==', 'active')
  )));
  await assertSucceeds(getDocs(query(
    collection(enrolled, 'class_sessions'),
    where('course_id', '==', 'course-1'),
    where('session_code', '==', '123456'),
    where('status', '==', 'active')
  )));
  await assertFails(getDocs(query(
    collection(enrolled, 'class_sessions'),
    where('session_code', '==', '123456'),
    where('status', '==', 'active')
  )));
  const attendanceRef = doc(
    enrolled,
    'attendance_records',
    'class-session-1_enrolled-student'
  );
  await assertSucceeds(runTransaction(enrolled, async transaction => {
    const existing = await transaction.get(attendanceRef);
    assert.equal(existing.exists(), false);
    transaction.set(attendanceRef, {
      session_id: 'class-session-1',
      student_id: 'enrolled-student',
      course_id: 'course-1',
      scanned_at: Timestamp.now(),
      is_punctual: true,
      xp_earned: 5,
      created_at: Timestamp.now()
    });
  }));
  await assertFails(setDoc(doc(unassigned, 'attendance_records', 'forged-attendance'), {
    session_id: 'class-session-1',
    student_id: 'unassigned-student',
    course_id: 'course-1',
    scanned_at: Timestamp.now(),
    is_punctual: true,
    xp_earned: 5,
    created_at: Timestamp.now()
  }));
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

test('rejecting an inactive teacher does not require a redundant membership update', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(
      doc(firestore, 'users', 'pending-teacher'),
      {
        ...profile('pending-teacher', 'world-1', 'docente', false),
        verification_status: 'pending'
      }
    );
    await setDoc(
      doc(firestore, 'worlds', 'world-1', 'members', 'pending-teacher'),
      membership('pending-teacher', 'world-1', 'docente', false)
    );
  });

  const admin = environment.authenticatedContext('admin-1').firestore();
  const userRef = doc(admin, 'users', 'pending-teacher');
  const memberRef = doc(admin, 'worlds', 'world-1', 'members', 'pending-teacher');
  const rejection = {
    is_active: false,
    verification_status: 'rejected',
    rejection_reason: 'Documentación incompleta',
    verified_by: 'admin-1'
  };
  const redundantBatch = writeBatch(admin);
  redundantBatch.update(userRef, rejection);
  redundantBatch.update(memberRef, {
    is_active: false,
    updated_at: serverTimestamp()
  });
  await assertFails(redundantBatch.commit());

  await assertSucceeds(updateDoc(userRef, rejection));
  assert.equal((await getDoc(memberRef)).data().is_active, false);
});

test('allows authorized collection-group reads of canonical course memberships', async () => {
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

test('limits teacher collection-group roster reads to courses they own', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(
      doc(firestore, 'users', 'teacher-1'),
      profile('teacher-1', 'world-1', 'docente')
    );
    await setDoc(doc(firestore, 'courses', 'course-1'), {
      docente_id: 'teacher-1',
      is_active: true
    });
    await setDoc(doc(firestore, 'courses', 'course-2'), {
      docente_id: 'teacher-2',
      is_active: true
    });
    await setDoc(
      doc(firestore, 'course_memberships', 'student-1', 'courses', 'course-1'),
      { user_id: 'student-1', course_id: 'course-1', is_active: true }
    );
    await setDoc(
      doc(firestore, 'course_memberships', 'student-2', 'courses', 'course-1'),
      { user_id: 'student-2', course_id: 'course-1', is_active: false }
    );
    await setDoc(
      doc(firestore, 'course_memberships', 'student-3', 'courses', 'course-2'),
      { user_id: 'student-3', course_id: 'course-2', is_active: true }
    );
  });

  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const roster = await getDocs(query(
    collectionGroup(teacher, 'courses'),
    where('course_id', '==', 'course-1'),
    where('is_active', '==', true)
  ));
  assert.deepEqual(roster.docs.map(enrollment => enrollment.id), ['course-1']);
  await assertFails(getDocs(query(
    collectionGroup(teacher, 'courses'),
    where('course_id', '==', 'course-2'),
    where('is_active', '==', true)
  )));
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

test('enforces course module writes and keeps legacy Team associations read-only', async () => {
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
      title: 'Historical disabled session',
      status: 'active'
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
  await assertFails(updateDoc(doc(student, 'users', 'student-1'), {
    syndicate_id: 'legacy-team'
  }));

  await assertFails(setDoc(doc(student, 'syndicate_members', 'disabled-member'), {
    user_id: 'student-1',
    syndicate_id: 'disabled-team'
  }));
  await assertFails(setDoc(doc(student, 'syndicate_members', 'legacy-member'), {
    user_id: 'student-1',
    syndicate_id: 'legacy-team'
  }));
  await assertFails(setDoc(doc(student, 'syndicate_members', 'enabled-member'), {
    user_id: 'student-1',
    syndicate_id: 'new-enabled-team'
  }));

  await assertFails(setDoc(doc(admin, 'class_sessions', 'new-disabled-session'), {
    course_id: 'course-1',
    title: 'New session'
  }));
  await assertSucceeds(setDoc(doc(admin, 'class_sessions', 'new-legacy-session'), {
    course_id: 'legacy-course',
    title: 'Legacy session',
    status: 'active'
  }));
  await assertSucceeds(setDoc(doc(admin, 'class_sessions', 'new-enabled-session'), {
    course_id: 'enabled-course',
    title: 'Enabled session',
    status: 'active'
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

test('course team membership reads are scoped and direct student writes remain denied', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'student-1'), profile('student-1'));
    await setDoc(doc(firestore, 'users', 'teacher-1'), profile('teacher-1', 'world-1', 'docente'));
    await setDoc(doc(firestore, 'course_memberships', 'student-1', 'courses', 'course-1'), {
      user_id: 'student-1',
      course_id: 'course-1',
      is_active: true
    });
    await setDoc(doc(firestore, 'course_team_memberships', 'student-1', 'course_teams', 'course-1'), {
      user_id: 'student-1',
      course_id: 'course-1',
      syndicate_id: 'team-1',
      is_active: true
    });
  });

  const student = environment.authenticatedContext('student-1').firestore();
  const otherStudent = environment.authenticatedContext('student-2').firestore();
  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const manager = environment.authenticatedContext('admin-1').firestore();
  const membershipRef = doc(
    student,
    'course_team_memberships',
    'student-1',
    'course_teams',
    'course-1'
  );

  await assertSucceeds(getDoc(membershipRef));
  await assertSucceeds(getDoc(doc(
    manager,
    'course_team_memberships',
    'student-2',
    'course_teams',
    'course-1'
  )));
  await assertSucceeds(getDocs(query(
    collectionGroup(student, 'course_teams'),
    where('course_id', '==', 'course-1')
  )));
  await assertSucceeds(getDocs(query(
    collectionGroup(teacher, 'course_teams'),
    where('course_id', '==', 'course-1')
  )));
  await assertFails(getDoc(doc(
    otherStudent,
    'course_team_memberships',
    'student-1',
    'course_teams',
    'course-1'
  )));
  await assertSucceeds(getDoc(doc(
    manager,
    'course_team_memberships',
    'student-1',
    'course_teams',
    'course-1'
  )));
  await assertFails(setDoc(doc(
    student,
    'course_team_memberships',
    'student-1',
    'course_teams',
    'course-1'
  ), {
    user_id: 'student-1',
    course_id: 'course-1',
    syndicate_id: 'forged-team',
    is_active: true
  }));
});

test('enrolled students can read active course rosters only for ranking-enabled courses', async () => {
  await seedCourseTeamFlow(['student-1', 'student-2']);
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'courses', 'course-1'), {
      name: 'Invited course',
      world_id: 'world-1',
      docente_id: 'teacher-1',
      is_active: true,
      modules: { rankings: true }
    });
    await setDoc(doc(firestore, 'courses', 'course-2'), {
      name: 'Private roster course',
      world_id: 'world-1',
      docente_id: 'teacher-1',
      is_active: true,
      modules: { rankings: false }
    });
    await setDoc(doc(firestore, 'course_memberships', 'student-1', 'courses', 'course-2'), {
      user_id: 'student-1',
      course_id: 'course-2',
      is_active: true
    });
  });

  const student = environment.authenticatedContext('student-1').firestore();
  const queryForCourse = courseId => getDocs(query(
    collectionGroup(student, 'courses'),
    where('course_id', '==', courseId),
    where('is_active', '==', true)
  ));
  const rankingRoster = await assertSucceeds(queryForCourse('course-1'));
  assert.equal(rankingRoster.size, 2);
  await assertFails(queryForCourse('course-2'));
  await assertFails(queryForCourse('course-3'));
});

test('student and admin clients cannot change the legacy global Team assignment', async () => {
  await seedCourseTeamFlow(['student-1']);
  const student = environment.authenticatedContext('student-1').firestore();
  const admin = environment.authenticatedContext('admin-1').firestore();
  const profileRef = doc(student, 'users', 'student-1');

  await assertFails(updateDoc(profileRef, { syndicate_id: 'team-1' }));
  await assertFails(updateDoc(doc(admin, 'users', 'student-1'), { syndicate_id: null }));
});

test('students can create and cancel a course Team request with matching history', async () => {
  await seedCourseTeamFlow(['student-1']);
  const student = environment.authenticatedContext('student-1').firestore();
  const { requestRef } = await createJoinRequest(student, 'student-1');
  assert.equal((await getDoc(requestRef)).data().status, 'pending');

  const cancelEventRef = doc(collection(
    student,
    'team_membership_requests',
    'student-1',
    'course_requests',
    'course-1',
    'history'
  ));
  const batch = writeBatch(student);
  batch.update(requestRef, {
    status: 'cancelled',
    updated_at: serverTimestamp(),
    last_event_id: cancelEventRef.id
  });
  batch.set(cancelEventRef, {
    id: cancelEventRef.id,
    user_id: 'student-1',
    course_id: 'course-1',
    request_action: 'join',
    request_status: 'cancelled',
    syndicate_id: 'team-1',
    actor_id: 'student-1',
    created_at: serverTimestamp()
  });
  await assertSucceeds(batch.commit());
  assert.equal((await getDoc(requestRef)).data().status, 'cancelled');
});

test('a multi-student Team request cannot exceed the configured team capacity', async () => {
  await seedCourseTeamFlow(['student-1', 'student-2'], { maxMembers: 1 });
  const student = environment.authenticatedContext('student-1').firestore();
  const requestRef = doc(
    student,
    'team_membership_requests',
    'student-1',
    'course_requests',
    'course-1'
  );
  const eventRef = doc(collection(
    student,
    'team_membership_requests',
    'student-1',
    'course_requests',
    'course-1',
    'history'
  ));
  const batch = writeBatch(student);
  batch.set(requestRef, {
    user_id: 'student-1',
    course_id: 'course-1',
    action: 'join',
    syndicate_id: 'team-1',
    proposed_member_ids: ['student-1', 'student-2'],
    status: 'pending',
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
    last_event_id: eventRef.id
  });
  batch.set(eventRef, {
    id: eventRef.id,
    user_id: 'student-1',
    course_id: 'course-1',
    request_action: 'join',
    request_status: 'pending',
    syndicate_id: 'team-1',
    actor_id: 'student-1',
    created_at: serverTimestamp()
  });
  await assertFails(batch.commit());
});

test('teacher approval atomically records membership, request history, and member count', async () => {
  await seedCourseTeamFlow(['student-1']);
  const student = environment.authenticatedContext('student-1').firestore();
  const { requestRef } = await createJoinRequest(student, 'student-1');
  const manager = environment.authenticatedContext('admin-1').firestore();
  const managerRequestRef = doc(
    manager,
    'team_membership_requests',
    'student-1',
    'course_requests',
    'course-1'
  );
  const membershipRef = doc(
    manager,
    'course_team_memberships',
    'student-1',
    'course_teams',
    'course-1'
  );
  const membershipEventRef = doc(collection(
    manager,
    'course_team_memberships',
    'student-1',
    'course_teams',
    'course-1',
    'history'
  ));
  const requestEventRef = doc(collection(
    manager,
    'team_membership_requests',
    'student-1',
    'course_requests',
    'course-1',
    'history'
  ));
  const batch = writeBatch(manager);
  batch.set(membershipRef, {
    user_id: 'student-1',
    course_id: 'course-1',
    syndicate_id: 'team-1',
    is_active: true,
    created_at: serverTimestamp(),
    joined_at: serverTimestamp(),
    updated_at: serverTimestamp(),
    updated_by: 'admin-1',
    last_event_id: membershipEventRef.id
  });
  batch.set(membershipEventRef, {
    id: membershipEventRef.id,
    user_id: 'student-1',
    course_id: 'course-1',
    action: 'joined',
    from_syndicate_id: null,
    to_syndicate_id: 'team-1',
    actor_id: 'admin-1',
    created_at: serverTimestamp()
  });
  batch.update(doc(manager, 'syndicates', 'team-1'), {
    member_count: 1
  });
  batch.update(managerRequestRef, {
    status: 'approved',
    reviewed_by: 'admin-1',
    reviewed_at: serverTimestamp(),
    updated_at: serverTimestamp(),
    last_event_id: requestEventRef.id
  });
  batch.set(requestEventRef, {
    id: requestEventRef.id,
    user_id: 'student-1',
    course_id: 'course-1',
    request_action: 'join',
    request_status: 'approved',
    syndicate_id: 'team-1',
    actor_id: 'admin-1',
    created_at: serverTimestamp()
  });
  await assertSucceeds(batch.commit());
  assert.equal((await getDoc(membershipRef)).data().is_active, true);
  assert.equal((await getDoc(requestRef)).data().status, 'approved');
  assert.equal((await getDoc(doc(manager, 'syndicates', 'team-1'))).data().member_count, 1);
});

test('course managers can assign and remove students only with atomic membership history', async () => {
  await seedCourseTeamFlow(['student-1']);
  const manager = environment.authenticatedContext('admin-1').firestore();
  const membershipRef = doc(
    manager,
    'course_team_memberships',
    'student-1',
    'course_teams',
    'course-1'
  );
  const teamRef = doc(manager, 'syndicates', 'team-1');
  const joinedEventRef = doc(collection(
    manager,
    'course_team_memberships',
    'student-1',
    'course_teams',
    'course-1',
    'history'
  ));
  const assignBatch = writeBatch(manager);
  assignBatch.set(membershipRef, {
    user_id: 'student-1',
    course_id: 'course-1',
    syndicate_id: 'team-1',
    is_active: true,
    created_at: serverTimestamp(),
    joined_at: serverTimestamp(),
    updated_at: serverTimestamp(),
    updated_by: 'admin-1',
    last_event_id: joinedEventRef.id
  });
  assignBatch.set(joinedEventRef, {
    id: joinedEventRef.id,
    user_id: 'student-1',
    course_id: 'course-1',
    action: 'joined',
    from_syndicate_id: null,
    to_syndicate_id: 'team-1',
    actor_id: 'admin-1',
    created_at: serverTimestamp()
  });
  assignBatch.update(teamRef, { member_count: 1, updated_at: serverTimestamp() });
  await assertSucceeds(assignBatch.commit());
  assert.equal((await getDoc(membershipRef)).data().is_active, true);

  const removedEventRef = doc(collection(
    manager,
    'course_team_memberships',
    'student-1',
    'course_teams',
    'course-1',
    'history'
  ));
  const removeBatch = writeBatch(manager);
  removeBatch.update(membershipRef, {
    is_active: false,
    updated_at: serverTimestamp(),
    updated_by: 'admin-1',
    last_event_id: removedEventRef.id
  });
  removeBatch.set(removedEventRef, {
    id: removedEventRef.id,
    user_id: 'student-1',
    course_id: 'course-1',
    action: 'removed',
    from_syndicate_id: 'team-1',
    to_syndicate_id: null,
    actor_id: 'admin-1',
    created_at: serverTimestamp()
  });
  removeBatch.update(teamRef, { member_count: 0, updated_at: serverTimestamp() });
  await assertSucceeds(removeBatch.commit());
  assert.equal((await getDoc(membershipRef)).data().is_active, false);
  assert.equal((await getDoc(teamRef)).data().member_count, 0);
});

test('students can add Team XP only once for a completed task in their course Team', async () => {
  await seedCourseTeamFlow(['student-1']);
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await updateDoc(doc(firestore, 'users', 'student-1'), { xp_total: 0 });
    await setDoc(doc(firestore, 'syndicates', 'team-1'), {
      course_id: 'course-1',
      name: 'team-1',
      is_active: true,
      max_members: 5,
      member_count: 1,
      total_xp: 0
    });
    await setDoc(doc(
      firestore,
      'course_team_memberships',
      'student-1',
      'course_teams',
      'course-1'
    ), {
      user_id: 'student-1',
      course_id: 'course-1',
      syndicate_id: 'team-1',
      is_active: true
    });
    await setDoc(doc(firestore, 'missions', 'mission-1'), {
      course_id: 'course-1',
      world_id: 'world-1',
      is_active: true,
      audience_type: 'course',
      syndicate_xp: true
    });
    await setDoc(doc(firestore, 'tasks', 'task-1'), {
      course_id: 'course-1',
      mission_id: 'mission-1',
      is_active: true,
      xp_value: 25
    });
    await setDoc(doc(firestore, 'progress', 'progress-1'), {
      world_id: 'world-1',
      user_id: 'student-1',
      task_id: 'task-1',
      mission_id: 'mission-1',
      status: 'pending',
      completed_at: null,
      xp_earned: 0
    });
  });

  const student = environment.authenticatedContext('student-1').firestore();
  const batch = writeBatch(student);
  const taskXPEventId = 'task_progress-1';
  batch.update(doc(student, 'progress', 'progress-1'), {
    status: 'completed',
    completed_at: serverTimestamp(),
    xp_earned: 25,
    approval_status: 'approved',
    course_xp_event_id: taskXPEventId,
    team_xp_progress_id: 'progress-1',
    updated_at: serverTimestamp()
  });
  batch.update(doc(student, 'users', 'student-1'), {
    xp_total: 25,
    last_course_xp_event_id: taskXPEventId,
    updated_at: serverTimestamp()
  });
  batch.set(doc(student, 'course_xp_ledger', taskXPEventId), {
    student_id: 'student-1',
    course_id: 'course-1',
    delta: 25,
    source_type: 'task',
    source_id: 'progress-1',
    actor_id: 'student-1',
    created_at: serverTimestamp()
  });
  batch.update(doc(student, 'syndicates', 'team-1'), {
    total_xp: 25,
    last_xp_progress_id: 'progress-1',
    updated_at: serverTimestamp()
  });
  await assertSucceeds(batch.commit());

  const duplicateBatch = writeBatch(student);
  duplicateBatch.update(doc(student, 'progress', 'progress-1'), {
    status: 'completed',
    completed_at: serverTimestamp(),
    xp_earned: 25,
    approval_status: 'approved',
    team_xp_progress_id: 'progress-1',
    updated_at: serverTimestamp()
  });
  duplicateBatch.update(doc(student, 'users', 'student-1'), {
    xp_total: 50,
    updated_at: serverTimestamp()
  });
  duplicateBatch.update(doc(student, 'syndicates', 'team-1'), {
    total_xp: 50,
    last_xp_progress_id: 'progress-1',
    updated_at: serverTimestamp()
  });
  await assertFails(duplicateBatch.commit());
});

test('teacher rejection records a request event without creating membership', async () => {
  await seedCourseTeamFlow(['student-1']);
  const student = environment.authenticatedContext('student-1').firestore();
  const { requestRef } = await createJoinRequest(student, 'student-1');
  const manager = environment.authenticatedContext('admin-1').firestore();
  const managerRequestRef = doc(
    manager,
    'team_membership_requests',
    'student-1',
    'course_requests',
    'course-1'
  );
  const requestEventRef = doc(collection(
    manager,
    'team_membership_requests',
    'student-1',
    'course_requests',
    'course-1',
    'history'
  ));
  const batch = writeBatch(manager);
  batch.update(managerRequestRef, {
    status: 'rejected',
    reviewed_by: 'admin-1',
    reviewed_at: serverTimestamp(),
    updated_at: serverTimestamp(),
    rejection_reason: 'Cupo completo',
    last_event_id: requestEventRef.id
  });
  batch.set(requestEventRef, {
    id: requestEventRef.id,
    user_id: 'student-1',
    course_id: 'course-1',
    request_action: 'join',
    request_status: 'rejected',
    syndicate_id: 'team-1',
    actor_id: 'admin-1',
    created_at: serverTimestamp()
  });
  await assertSucceeds(batch.commit());
  assert.equal((await getDoc(requestRef)).data().status, 'rejected');
  assert.equal((await getDoc(doc(
    student,
    'course_team_memberships',
    'student-1',
    'course_teams',
    'course-1'
  ))).exists(), false);
});

test('students cannot create membership history through nullable source or destination fields', async () => {
  await seedCourseTeamFlow(['student-1']);
  const student = environment.authenticatedContext('student-1').firestore();
  const eventRef = doc(collection(
    student,
    'course_team_memberships',
    'student-1',
    'course_teams',
    'course-1',
    'history'
  ));
  await assertFails(setDoc(eventRef, {
    id: eventRef.id,
    user_id: 'student-1',
    course_id: 'course-1',
    action: 'joined',
    from_syndicate_id: null,
    to_syndicate_id: 'team-1',
    actor_id: 'student-1',
    created_at: serverTimestamp()
  }));
});

test('allows an XP record to be initialized and updated in one transaction', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    const xpRef = doc(firestore, 'soft_skills_xp', 'transactional-xp');

    await runTransaction(firestore, async transaction => {
      const snapshot = await transaction.get(xpRef);
      assert.equal(snapshot.exists(), false);
      transaction.set(xpRef, { total_xp: 0 });
      transaction.update(xpRef, { total_xp: 5 });
    });

    assert.equal((await getDoc(xpRef)).data().total_xp, 5);
  });
});

test('allows authorized teachers to award custom XP to any active course value', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(
      doc(firestore, 'users', 'teacher-1'),
      profile('teacher-1', 'world-1', 'docente')
    );
    await setDoc(doc(firestore, 'users', 'student-1'), profile('student-1'));
    await setDoc(
      doc(firestore, 'course_memberships', 'student-1', 'courses', 'course-1'),
      { user_id: 'student-1', course_id: 'course-1', is_active: true }
    );
    await setDoc(
      doc(firestore, 'courses', 'course-1', 'value_settings', 'valor-personalizado'),
      {
        course_id: 'course-1',
        value_id: 'valor-personalizado',
        name_snapshot: 'Valor personalizado',
        is_active: true
      }
    );
    await setDoc(
      doc(firestore, 'courses', 'course-1', 'value_settings', 'puntualidad'),
      {
        course_id: 'course-1',
        value_id: 'puntualidad',
        name_snapshot: 'Puntualidad',
        is_active: true
      }
    );
  });

  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const student = environment.authenticatedContext('student-1').firestore();
  const xpReference = doc(teacher, 'soft_skills_xp', 'custom-value-xp');
  const createLogReference = doc(teacher, 'soft_skills_log', 'custom-value-log-create');
  const createBatch = writeBatch(teacher);
  createBatch.set(xpReference, {
    student_id: 'student-1',
    course_id: 'course-1',
    world_id: 'world-1',
    skill_type: 'valor-personalizado',
    total_xp: 37,
    metadata: {},
    last_manual_log_id: createLogReference.id,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp()
  });
  createBatch.set(createLogReference, {
    student_id: 'student-1',
    course_id: 'course-1',
    world_id: 'world-1',
    skill_type: 'valor-personalizado',
    skill_name_snapshot: 'Valor personalizado',
    xp_record_id: xpReference.id,
    xp_earned: 37,
    granted_by: 'teacher-1',
    granted_at: serverTimestamp(),
    context: { recognition_reason: 'Ayudó a su equipo con evidencia.' },
    created_at: serverTimestamp()
  });
  await assertSucceeds(createBatch.commit());

  const updateLogReference = doc(teacher, 'soft_skills_log', 'custom-value-log-update');
  const updateBatch = writeBatch(teacher);
  updateBatch.update(xpReference, {
    total_xp: 79,
    updated_at: serverTimestamp(),
    last_manual_log_id: updateLogReference.id
  });
  updateBatch.set(updateLogReference, {
    student_id: 'student-1',
    course_id: 'course-1',
    world_id: 'world-1',
    skill_type: 'valor-personalizado',
    skill_name_snapshot: 'Valor personalizado',
    xp_record_id: xpReference.id,
    xp_earned: 42,
    granted_by: 'teacher-1',
    granted_at: serverTimestamp(),
    context: { recognition_reason: 'Ayudó a su equipo con evidencia.' },
    created_at: serverTimestamp()
  });
  await assertSucceeds(updateBatch.commit());
  await assertFails(updateDoc(xpReference, {
    total_xp: 21,
    updated_at: serverTimestamp()
  }));
  const mismatchedSnapshotReference = doc(
    teacher,
    'soft_skills_log',
    'custom-value-log-mismatched-name'
  );
  const mismatchedSnapshotBatch = writeBatch(teacher);
  mismatchedSnapshotBatch.update(xpReference, {
    total_xp: 25,
    updated_at: serverTimestamp(),
    last_manual_log_id: mismatchedSnapshotReference.id
  });
  mismatchedSnapshotBatch.set(mismatchedSnapshotReference, {
    student_id: 'student-1',
    course_id: 'course-1',
    world_id: 'world-1',
    skill_type: 'valor-personalizado',
    skill_name_snapshot: 'Nombre incorrecto',
    xp_record_id: xpReference.id,
    xp_earned: 5,
    granted_by: 'teacher-1',
    granted_at: serverTimestamp(),
    context: { recognition_reason: 'Ayudó a su equipo con evidencia.' },
    created_at: serverTimestamp()
  });
  await assertFails(mismatchedSnapshotBatch.commit());

  await assertFails(setDoc(doc(teacher, 'soft_skills_log', 'unlinked-custom-value-log'), {
    student_id: 'student-1',
    course_id: 'course-1',
    world_id: 'world-1',
    skill_type: 'valor-personalizado',
    xp_record_id: xpReference.id,
    xp_earned: 15,
    granted_by: 'teacher-1',
    granted_at: serverTimestamp(),
    context: { recognition_reason: 'Ayudó a su equipo con evidencia.' },
    created_at: serverTimestamp()
  }));
  await assertFails(setDoc(doc(student, 'soft_skills_xp', 'forged-custom-value-xp'), {
    student_id: 'student-1',
    course_id: 'course-1',
    world_id: 'world-1',
    skill_type: 'valor-personalizado',
    xp_record_id: xpReference.id,
    total_xp: 15,
    metadata: {},
    created_at: serverTimestamp(),
    updated_at: serverTimestamp()
  }));
  await assertFails(setDoc(doc(student, 'soft_skills_log', 'forged-custom-log'), {
    student_id: 'student-1',
    course_id: 'course-1',
    world_id: 'world-1',
    skill_type: 'valor-personalizado',
    xp_earned: 15,
    granted_by: 'student-1',
    granted_at: serverTimestamp(),
    context: { recognition_reason: 'Auto otorgamiento.' },
    created_at: serverTimestamp()
  }));
  await assertFails(setDoc(doc(teacher, 'soft_skills_xp', 'inactive-custom-value'), {
    student_id: 'student-1',
    course_id: 'course-1',
    world_id: 'world-1',
    skill_type: 'otro-valor',
    total_xp: 5,
    metadata: {},
    created_at: serverTimestamp(),
    updated_at: serverTimestamp()
  }));

  const punctualityReference = doc(teacher, 'soft_skills_xp', 'custom-punctuality-xp');
  const punctualityLogReference = doc(
    teacher,
    'soft_skills_log',
    'custom-punctuality-log'
  );
  const punctualityBatch = writeBatch(teacher);
  punctualityBatch.set(punctualityReference, {
    student_id: 'student-1',
    course_id: 'course-1',
    world_id: 'world-1',
    skill_type: 'puntualidad',
    total_xp: 37,
    metadata: {},
    last_manual_log_id: punctualityLogReference.id,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp()
  });
  punctualityBatch.set(punctualityLogReference, {
    student_id: 'student-1',
    course_id: 'course-1',
    world_id: 'world-1',
    skill_type: 'puntualidad',
    skill_name_snapshot: 'Puntualidad',
    xp_record_id: punctualityReference.id,
    xp_earned: 37,
    granted_by: 'teacher-1',
    granted_at: serverTimestamp(),
    context: { recognition_reason: 'Reconocimiento personalizado.' },
    created_at: serverTimestamp()
  });
  await assertSucceeds(punctualityBatch.commit());

  const automaticLogReference = doc(
    teacher,
    'soft_skills_log',
    'automatic-punctuality-log-after-manual'
  );
  const automaticBatch = writeBatch(teacher);
  automaticBatch.update(punctualityReference, {
    total_xp: 42,
    last_system_log_id: automaticLogReference.id,
    updated_at: serverTimestamp()
  });
  automaticBatch.set(automaticLogReference, {
    student_id: 'student-1',
    course_id: 'course-1',
    world_id: 'world-1',
    skill_type: 'puntualidad',
    xp_record_id: punctualityReference.id,
    xp_earned: 5,
    granted_by: 'system',
    granted_at: serverTimestamp(),
    context: { session_id: 'session-after-manual', is_punctual: true },
    created_at: serverTimestamp()
  });
  await assertSucceeds(automaticBatch.commit());

  const invalidXPReference = doc(teacher, 'soft_skills_xp', 'out-of-range-custom-xp');
  const invalidLogReference = doc(
    teacher,
    'soft_skills_log',
    'out-of-range-custom-log'
  );
  const invalidBatch = writeBatch(teacher);
  invalidBatch.set(invalidXPReference, {
    student_id: 'student-1',
    course_id: 'course-1',
    world_id: 'world-1',
    skill_type: 'valor-personalizado',
    total_xp: 10000,
    metadata: {},
    last_manual_log_id: invalidLogReference.id,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp()
  });
  invalidBatch.set(invalidLogReference, {
    student_id: 'student-1',
    course_id: 'course-1',
    world_id: 'world-1',
    skill_type: 'valor-personalizado',
    skill_name_snapshot: 'Valor personalizado',
    xp_record_id: invalidXPReference.id,
    xp_earned: 10000,
    granted_by: 'teacher-1',
    granted_at: serverTimestamp(),
    context: { recognition_reason: 'Reconocimiento personalizado.' },
    created_at: serverTimestamp()
  });
  await assertFails(invalidBatch.commit());
});

test('course ranking selection only allows active values other than Proactividad', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'courses', 'course-1', 'value_settings', 'resiliencia'), {
      course_id: 'course-1',
      value_id: 'resiliencia',
      name_snapshot: 'Resiliencia',
      description_snapshot: 'Supera obstáculos.',
      is_active: true,
      weight: 1,
      target: 100,
      sort_order: 0,
      created_by: 'admin-1',
      created_at: Timestamp.now(),
      updated_by: 'admin-1',
      updated_at: Timestamp.now()
    });
    await setDoc(doc(firestore, 'courses', 'course-1', 'value_settings', 'proactividad'), {
      course_id: 'course-1',
      value_id: 'proactividad',
      is_active: true
    });
    await setDoc(doc(firestore, 'courses', 'course-1', 'value_settings', 'archived-value'), {
      course_id: 'course-1',
      value_id: 'archived-value',
      is_active: false
    });
  });

  const admin = environment.authenticatedContext('admin-1').firestore();
  const courseRef = doc(admin, 'courses', 'course-1');
  await assertSucceeds(updateDoc(courseRef, { ranking_value_id: 'resiliencia' }));
  const resilienceRef = doc(
    admin,
    'courses',
    'course-1',
    'value_settings',
    'resiliencia'
  );
  await assertFails(updateDoc(resilienceRef, {
    is_active: false,
    updated_by: 'admin-1',
    updated_at: serverTimestamp()
  }));
  await assertSucceeds(updateDoc(courseRef, { ranking_value_id: '' }));
  await assertSucceeds(updateDoc(resilienceRef, {
    is_active: false,
    updated_by: 'admin-1',
    updated_at: serverTimestamp()
  }));
  await assertSucceeds(updateDoc(courseRef, { ranking_value_id: '' }));
  await assertFails(updateDoc(courseRef, { ranking_value_id: 'proactividad' }));
  await assertFails(updateDoc(courseRef, { ranking_value_id: 'archived-value' }));
});

test('configured value XP updates both rankings only when selected, with linked source records', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'teacher-1'), profile('teacher-1', 'world-1', 'docente'));
    await setDoc(doc(firestore, 'users', 'student-1'), {
      ...profile('student-1'),
      xp_total: 12
    });
    await updateDoc(doc(firestore, 'courses', 'course-1'), {
      ranking_value_id: 'valor-personalizado'
    });
    await setDoc(
      doc(firestore, 'course_memberships', 'student-1', 'courses', 'course-1'),
      { user_id: 'student-1', course_id: 'course-1', is_active: true }
    );
    await setDoc(
      doc(firestore, 'courses', 'course-1', 'value_settings', 'valor-personalizado'),
      {
        course_id: 'course-1',
        value_id: 'valor-personalizado',
        name_snapshot: 'Valor personalizado',
        is_active: true
      }
    );
    await setDoc(doc(firestore, 'soft_skills_xp', 'selected-value-xp'), {
      student_id: 'student-1',
      course_id: 'course-1',
      world_id: 'world-1',
      skill_type: 'valor-personalizado',
      total_xp: 12,
      metadata: {},
      created_at: Timestamp.now(),
      updated_at: Timestamp.now()
    });
  });

  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const xpRef = doc(teacher, 'soft_skills_xp', 'selected-value-xp');
  const userRef = doc(teacher, 'users', 'student-1');
  const logRef = doc(teacher, 'soft_skills_log', 'selected-value-log');
  const eventId = `configured_value_${logRef.id}`;
  const batch = writeBatch(teacher);
  batch.update(xpRef, {
    total_xp: 42,
    updated_at: serverTimestamp(),
    last_manual_log_id: logRef.id
  });
  batch.set(logRef, {
    student_id: 'student-1',
    course_id: 'course-1',
    world_id: 'world-1',
    skill_type: 'valor-personalizado',
    skill_name_snapshot: 'Valor personalizado',
    xp_record_id: xpRef.id,
    xp_earned: 30,
    granted_by: 'teacher-1',
    granted_at: serverTimestamp(),
    context: { recognition_reason: 'Reconocimiento por trabajo colaborativo.' },
    created_at: serverTimestamp()
  });
  batch.update(userRef, {
    xp_total: 42,
    last_course_xp_event_id: eventId,
    updated_at: serverTimestamp()
  });
  batch.set(doc(teacher, 'course_xp_ledger', eventId), {
    student_id: 'student-1',
    course_id: 'course-1',
    delta: 30,
    source_type: 'configured_value',
    source_id: logRef.id,
    actor_id: 'teacher-1',
    created_at: serverTimestamp()
  });
  await assertSucceeds(batch.commit());
});

test('students can rank only verified future automatic puntualidad XP once per attendance', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'student-1'), {
      ...profile('student-1'),
      xp_total: 0
    });
    await updateDoc(doc(firestore, 'courses', 'course-1'), {
      ranking_value_id: 'puntualidad',
      modules: {
        rankings: true,
        qrAttendance: true,
        softSkills: true,
        justifications: false,
        teams: false,
        gaming: false
      }
    });
    await setDoc(
      doc(firestore, 'course_memberships', 'student-1', 'courses', 'course-1'),
      { user_id: 'student-1', course_id: 'course-1', is_active: true }
    );
    await setDoc(
      doc(firestore, 'courses', 'course-1', 'value_settings', 'puntualidad'),
      {
        course_id: 'course-1',
        value_id: 'puntualidad',
        is_active: true
      }
    );
    await setDoc(doc(firestore, 'attendance_records', 'session-1_student-1'), {
      session_id: 'session-1',
      student_id: 'student-1',
      course_id: 'course-1',
      status: 'active',
      is_punctual: true,
      xp_earned: 5
    });
    await setDoc(doc(firestore, 'soft_skills_xp', 'punctuality-xp'), {
      student_id: 'student-1',
      course_id: 'course-1',
      world_id: 'world-1',
      skill_type: 'puntualidad',
      total_xp: 0,
      metadata: {}
    });
  });

  const student = environment.authenticatedContext('student-1').firestore();
  const attendanceId = 'session-1_student-1';
  const logRef = doc(student, 'soft_skills_log', 'automatic-punctuality-log');
  const eventId = `configured_value_auto_puntualidad_${attendanceId}`;
  const batch = writeBatch(student);
  batch.update(doc(student, 'soft_skills_xp', 'punctuality-xp'), { total_xp: 5 });
  batch.set(logRef, {
    student_id: 'student-1',
    course_id: 'course-1',
    world_id: 'world-1',
    skill_type: 'puntualidad',
    xp_record_id: 'punctuality-xp',
    xp_earned: 5,
    granted_by: 'system',
    granted_at: serverTimestamp(),
    context: {
      attendance_id: attendanceId,
      session_id: 'session-1',
      is_punctual: true
    },
    created_at: serverTimestamp()
  });
  batch.update(doc(student, 'users', 'student-1'), {
    xp_total: 5,
    last_course_xp_event_id: eventId,
    updated_at: serverTimestamp()
  });
  batch.set(doc(student, 'course_xp_ledger', eventId), {
    student_id: 'student-1',
    course_id: 'course-1',
    delta: 5,
    source_type: 'configured_value',
    source_id: logRef.id,
    actor_id: 'student-1',
    created_at: serverTimestamp()
  });
  await assertSucceeds(batch.commit());
});

test('attendance corrections reverse only previously ranked XP, even after the selection changes', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'teacher-1'), profile('teacher-1', 'world-1', 'docente'));
    await setDoc(doc(firestore, 'users', 'student-1'), {
      ...profile('student-1'),
      xp_total: 5
    });
    await updateDoc(doc(firestore, 'courses', 'course-1'), {
      ranking_value_id: 'resiliencia',
      modules: {
        rankings: true,
        qrAttendance: true,
        softSkills: true,
        justifications: false,
        teams: false,
        gaming: false
      }
    });
    await setDoc(
      doc(firestore, 'course_memberships', 'student-1', 'courses', 'course-1'),
      { user_id: 'student-1', course_id: 'course-1', is_active: true }
    );
    await setDoc(
      doc(firestore, 'courses', 'course-1', 'value_settings', 'puntualidad'),
      { course_id: 'course-1', value_id: 'puntualidad', is_active: true }
    );
    await setDoc(
      doc(firestore, 'courses', 'course-1', 'value_settings', 'resiliencia'),
      { course_id: 'course-1', value_id: 'resiliencia', is_active: true }
    );
    await setDoc(doc(firestore, 'attendance_records', 'session-1_student-1'), {
      session_id: 'session-1',
      student_id: 'student-1',
      course_id: 'course-1',
      status: 'voided',
      is_punctual: true,
      xp_earned: 0
    });
    await setDoc(doc(
      firestore,
      'course_xp_ledger',
      'configured_value_auto_puntualidad_session-1_student-1'
    ), {
      student_id: 'student-1',
      course_id: 'course-1',
      delta: 5,
      source_type: 'configured_value',
      source_id: 'original-punctuality-log',
      actor_id: 'student-1',
      created_at: Timestamp.now()
    });
    await setDoc(doc(firestore, 'soft_skills_log', 'original-punctuality-log'), {
      student_id: 'student-1',
      course_id: 'course-1',
      skill_type: 'puntualidad',
      xp_record_id: 'punctuality-xp',
      xp_earned: 5,
      granted_by: 'system',
      context: { attendance_id: 'session-1_student-1' }
    });
    await setDoc(doc(firestore, 'soft_skills_xp', 'punctuality-xp'), {
      student_id: 'student-1',
      course_id: 'course-1',
      world_id: 'world-1',
      skill_type: 'puntualidad',
      total_xp: 5,
      metadata: {}
    });
    await setDoc(doc(firestore, 'attendance_adjustments', 'adjustment-1'), {
      attendance_id: 'session-1_student-1',
      session_id: 'session-1',
      student_id: 'student-1',
      course_id: 'course-1',
      world_id: 'world-1',
      xp_record_id: 'punctuality-xp',
      action: 'void',
      reason: 'Se corrigió el registro duplicado.',
      actor_uid: 'teacher-1',
      previous_total_xp: 5,
      new_total_xp: 0,
      xp_delta: -5
    });
  });

  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const userRef = doc(teacher, 'users', 'student-1');
  const xpRef = doc(teacher, 'soft_skills_xp', 'punctuality-xp');
  const logRef = doc(teacher, 'soft_skills_log', 'attendance-adjustment-log');
  const eventId = 'configured_value_adjustment_adjustment-1';
  const batch = writeBatch(teacher);
  batch.update(xpRef, {
    total_xp: 0,
    last_attendance_adjustment_id: 'adjustment-1',
    updated_at: serverTimestamp()
  });
  batch.set(logRef, {
    student_id: 'student-1',
    course_id: 'course-1',
    world_id: 'world-1',
    skill_type: 'puntualidad',
    xp_record_id: xpRef.id,
    xp_earned: -5,
    granted_by: 'teacher-1',
    granted_at: serverTimestamp(),
    context: {
      session_id: 'session-1',
      attendance_adjustment_id: 'adjustment-1',
      comment: 'Se corrigió el registro duplicado.'
    },
    created_at: serverTimestamp()
  });
  batch.update(userRef, {
    xp_total: 0,
    last_course_xp_event_id: eventId,
    updated_at: serverTimestamp()
  });
  batch.set(doc(teacher, 'course_xp_ledger', eventId), {
    student_id: 'student-1',
    course_id: 'course-1',
    delta: -5,
    source_type: 'configured_value',
    source_id: logRef.id,
    actor_id: 'teacher-1',
    created_at: serverTimestamp()
  });
  await assertSucceeds(batch.commit());
});

test('allows authenticated catalog reads and restricts catalog management to Admin', async () => {
  const timestamp = Timestamp.now();
  const customEntry = {
    name: 'Autonomía',
    description: 'Toma decisiones adecuadas para avanzar en una tarea.',
    age_groups: ['secundaria', 'superior'],
    is_active: true,
    is_reserved: false,
    created_by: 'admin-1',
    created_at: timestamp,
    updated_by: 'admin-1',
    updated_at: timestamp
  };
  await environment.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), 'users', 'teacher-1'), profile(
      'teacher-1',
      'world-1',
      'docente'
    ));
  });

  const admin = environment.authenticatedContext('admin-1').firestore();
  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const student = environment.authenticatedContext('student-1').firestore();
  const anonymous = environment.unauthenticatedContext().firestore();

  await assertSucceeds(setDoc(doc(admin, 'value_catalog', 'autonomia'), customEntry));
  await assertSucceeds(getDoc(doc(student, 'value_catalog', 'autonomia')));
  await assertSucceeds(getDoc(doc(teacher, 'value_catalog', 'autonomia')));
  await assertFails(getDoc(doc(anonymous, 'value_catalog', 'autonomia')));

  await assertFails(setDoc(doc(teacher, 'value_catalog', 'student-created'), {
    ...customEntry,
    created_by: 'teacher-1',
    updated_by: 'teacher-1'
  }));
  await assertFails(setDoc(doc(admin, 'value_catalog', 'forged-actor'), {
    ...customEntry,
    created_by: 'teacher-1'
  }));
  await assertFails(updateDoc(doc(admin, 'value_catalog', 'autonomia'), {
    is_reserved: true
  }));

  const responsibility = {
    ...customEntry,
    name: 'Responsabilidad',
    is_reserved: true,
    reserved_type: 'responsabilidad'
  };
  await assertSucceeds(setDoc(
    doc(admin, 'value_catalog', 'responsabilidad'),
    responsibility
  ));
  await assertFails(updateDoc(
    doc(admin, 'value_catalog', 'responsabilidad'),
    { is_active: false }
  ));
  await assertFails(updateDoc(
    doc(admin, 'value_catalog', 'responsabilidad'),
    { reserved_type: 'puntualidad' }
  ));
  await assertSucceeds(updateDoc(doc(admin, 'value_catalog', 'autonomia'), {
    name: 'Autonomía personal',
    updated_by: 'admin-1',
    updated_at: Timestamp.now()
  }));
});

test('limits course value settings to course managers and preserves reserved value rules', async () => {
  const timestamp = Timestamp.now();
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'teacher-1'), profile(
      'teacher-1',
      'world-1',
      'docente'
    ));
    await setDoc(
      doc(firestore, 'worlds', 'world-1', 'members', 'teacher-1'),
      membership('teacher-1', 'world-1', 'docente')
    );
    for (const [id, name, reservedType] of [
      ['responsabilidad', 'Responsabilidad', 'responsabilidad'],
      ['puntualidad', 'Puntualidad', 'puntualidad'],
      ['resiliencia', 'Resiliencia', undefined],
      ['iniciativa', 'Iniciativa', undefined],
      ['creatividad', 'Creatividad', undefined]
    ]) {
      await setDoc(doc(firestore, 'value_catalog', id), {
        name,
        description: `${name} para el curso.`,
        age_groups: ['secundaria'],
        is_active: true,
        is_reserved: Boolean(reservedType),
        ...(reservedType && { reserved_type: reservedType }),
        created_by: 'admin-1',
        created_at: timestamp,
        updated_by: 'admin-1',
        updated_at: timestamp
      });
    }
    await setDoc(doc(firestore, 'courses', 'disabled-qr-course'), {
      name: 'QR disabled',
      world_id: 'world-1',
      docente_id: 'teacher-1',
      is_active: true,
      modules: { qrAttendance: false }
    });
  });

  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const student = environment.authenticatedContext('student-1').firestore();
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'student-1'), profile('student-1'));
    await setDoc(
      doc(firestore, 'course_memberships', 'student-1', 'courses', 'course-1'),
      {
        user_id: 'student-1',
        course_id: 'course-1',
        is_active: true
      }
    );
  });
  const catalogNames = {
    responsabilidad: 'Responsabilidad',
    puntualidad: 'Puntualidad',
    resiliencia: 'Resiliencia',
    iniciativa: 'Iniciativa',
    creatividad: 'Creatividad'
  };
  const setting = (
    courseId,
    valueId,
    isActive = true,
    actorId = 'teacher-1'
  ) => ({
    course_id: courseId,
    value_id: valueId,
    name_snapshot: catalogNames[valueId] ?? valueId,
    description_snapshot: `${catalogNames[valueId] ?? valueId} para el curso.`,
    is_active: isActive,
    weight: 1,
    target: 100,
    sort_order: 0,
    created_by: actorId,
    created_at: timestamp,
    updated_by: actorId,
    updated_at: timestamp
  });

  await assertSucceeds(getDoc(doc(teacher, 'courses', 'course-1')));
  await assertSucceeds(getDoc(doc(teacher, 'value_catalog', 'resiliencia')));
  const resilienceRef = doc(
    teacher,
    'courses',
    'course-1',
    'value_settings',
    'resiliencia'
  );
  await assertSucceeds(setDoc(resilienceRef, setting('course-1', 'resiliencia')));
  await assertSucceeds(updateDoc(doc(teacher, 'courses', 'course-1'), {
    streak_value_id: 'resiliencia'
  }));
  await assertSucceeds(updateDoc(doc(teacher, 'courses', 'course-1'), {
    thermometer_proactivity_weights: {
      resilience: 40,
      initiative: 30,
      companionship: 30
    }
  }));
  await assertFails(updateDoc(doc(teacher, 'courses', 'course-1'), {
    thermometer_proactivity_weights: {
      resilience: 40,
      initiative: 30,
      companionship: 31
    }
  }));
  await assertFails(updateDoc(resilienceRef, {
    is_active: false,
    updated_at: Timestamp.now()
  }));
  await assertFails(updateDoc(doc(teacher, 'courses', 'course-1'), {
    streak_value_id: 1
  }));
  await assertSucceeds(getDoc(resilienceRef));
  await assertSucceeds(getDocs(collection(
    teacher,
    'courses',
    'course-1',
    'value_settings'
  )));
  await assertSucceeds(getDocs(collection(
    student,
    'courses',
    'course-1',
    'value_settings'
  )));
  await assertSucceeds(getDocs(collection(
    environment.authenticatedContext('admin-1').firestore(),
    'courses',
    'course-1',
    'value_settings'
  )));
  await assertFails(getDocs(collection(
    environment.authenticatedContext('unrelated-student').firestore(),
    'courses',
    'course-1',
    'value_settings'
  )));
  await assertSucceeds(updateDoc(resilienceRef, {
    weight: 2,
    updated_at: Timestamp.now()
  }));
  await assertFails(updateDoc(resilienceRef, {
    name_snapshot: 'Valor manipulado',
    updated_at: Timestamp.now()
  }));
  await assertFails(setDoc(
    doc(teacher, 'courses', 'course-1', 'value_settings', 'iniciativa'),
    { ...setting('course-1', 'iniciativa'), name_snapshot: 'Valor inventado' }
  ));
  await assertFails(setDoc(
    doc(teacher, 'courses', 'course-1', 'value_settings', 'iniciativa'),
    { ...setting('course-1', 'iniciativa'), created_by: 'student-1' }
  ));
  await assertFails(setDoc(
    doc(teacher, 'courses', 'course-1', 'value_settings', 'unknown-value'),
    setting('course-1', 'unknown-value')
  ));
  await assertFails(setDoc(
    doc(teacher, 'courses', 'course-1', 'value_settings', 'responsabilidad'),
    setting('course-1', 'responsabilidad', false)
  ));
  await assertSucceeds(setDoc(
    doc(teacher, 'courses', 'course-1', 'value_settings', 'responsabilidad'),
    setting('course-1', 'responsabilidad')
  ));
  await assertSucceeds(setDoc(
    doc(teacher, 'courses', 'course-1', 'value_settings', 'puntualidad'),
    setting('course-1', 'puntualidad')
  ));
  await assertFails(updateDoc(
    doc(teacher, 'courses', 'course-1', 'value_settings', 'puntualidad'),
    { is_active: false, updated_at: Timestamp.now() }
  ));
  await assertSucceeds(setDoc(
    doc(teacher, 'courses', 'disabled-qr-course', 'value_settings', 'puntualidad'),
    setting('disabled-qr-course', 'puntualidad', false)
  ));
  await assertFails(setDoc(
    doc(teacher, 'courses', 'course-1', 'value_settings', 'invalid-weight'),
    { ...setting('course-1', 'resiliencia'), weight: 0 }
  ));
  await assertFails(setDoc(
    doc(teacher, 'courses', 'course-1', 'value_settings', 'iniciativa'),
    { ...setting('course-1', 'iniciativa'), target: 0 }
  ));
  await assertFails(setDoc(
    doc(teacher, 'courses', 'course-1', 'value_settings', 'creatividad'),
    { ...setting('course-1', 'creatividad'), sort_order: -1 }
  ));
  await assertFails(setDoc(
    doc(student, 'courses', 'course-1', 'value_settings', 'resiliencia'),
    setting('course-1', 'resiliencia', true, 'student-1')
  ));
});

test('allows saving the complete default course value catalog in a batch', async () => {
  const timestamp = Timestamp.now();
  const catalogEntries = [
    ['responsabilidad', 'Responsabilidad', 'responsabilidad'],
    ['puntualidad', 'Puntualidad', 'puntualidad'],
    ['innovacion', 'Innovación'],
    ['resiliencia', 'Resiliencia'],
    ['iniciativa', 'Iniciativa'],
    ['companierismo', 'Compañerismo'],
    ['perseverancia', 'Perseverancia'],
    ['comunicacion', 'Comunicación'],
    ['creatividad', 'Creatividad'],
    ['colaboracion', 'Colaboración'],
    ['liderazgo', 'Liderazgo'],
    ['pensamiento_critico', 'Pensamiento crítico']
  ];

  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(
      doc(firestore, 'users', 'teacher-1'),
      profile('teacher-1', 'world-1', 'docente')
    );
    await setDoc(
      doc(firestore, 'worlds', 'world-1', 'members', 'teacher-1'),
      membership('teacher-1', 'world-1', 'docente')
    );
    await setDoc(doc(firestore, 'courses', 'course-1'), {
      name: 'Course',
      world_id: 'world-1',
      docente_id: 'teacher-1',
      is_active: true,
      modules: { qrAttendance: false }
    });
    for (const [id, name, reservedType] of catalogEntries) {
      await setDoc(doc(firestore, 'value_catalog', id), {
        name,
        description: `${name} para el curso.`,
        age_groups: ['secundaria'],
        is_active: true,
        is_reserved: Boolean(reservedType),
        ...(reservedType && { reserved_type: reservedType }),
        created_by: 'admin-1',
        created_at: timestamp,
        updated_by: 'admin-1',
        updated_at: timestamp
      });
    }
  });

  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const setting = (valueId, name, sortOrder, isActive = true) => ({
    course_id: 'course-1',
    value_id: valueId,
    name_snapshot: name,
    description_snapshot: `${name} para el curso.`,
    is_active: isActive,
    weight: 1,
    target: 100,
    sort_order: sortOrder,
    created_by: 'teacher-1',
    created_at: timestamp,
    updated_by: 'teacher-1',
    updated_at: timestamp
  });
  const selectedRef = doc(
    teacher,
    'courses',
    'course-1',
    'value_settings',
    'resiliencia'
  );
  await assertSucceeds(setDoc(
    selectedRef,
    setting('resiliencia', 'Resiliencia', 0)
  ));
  await assertSucceeds(updateDoc(doc(teacher, 'courses', 'course-1'), {
    streak_value_id: 'resiliencia'
  }));

  const otherEntries = catalogEntries
    .map(([valueId, name], index) => ({ valueId, name, index }))
    .filter(entry => entry.valueId !== 'resiliencia');
  for (let index = 0; index < otherEntries.length; index += 2) {
    const batch = writeBatch(teacher);
    for (const entry of otherEntries.slice(index, index + 2)) {
      batch.set(
        doc(teacher, 'courses', 'course-1', 'value_settings', entry.valueId),
        setting(
          entry.valueId,
          entry.name,
          entry.index,
          entry.valueId !== 'puntualidad'
        )
      );
    }
    await assertSucceeds(batch.commit());
  }
});

test('stores streaks per active student course and ties shield XP debit to the same course', async () => {
  const timestamp = Timestamp.now();
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'teacher-1'), profile(
      'teacher-1',
      'world-1',
      'docente'
    ));
    await setDoc(doc(firestore, 'users', 'student-1'), {
      ...profile('student-1'),
      xp_total: 200
    });
    await setDoc(doc(firestore, 'users', 'other-student'), profile('other-student'));
    await setDoc(
      doc(firestore, 'course_memberships', 'student-1', 'courses', 'course-1'),
      { user_id: 'student-1', course_id: 'course-1', is_active: true }
    );
    await setDoc(
      doc(firestore, 'course_memberships', 'other-student', 'courses', 'course-1'),
      { user_id: 'other-student', course_id: 'course-1', is_active: true }
    );
  });

  const student = environment.authenticatedContext('student-1').firestore();
  const otherStudent = environment.authenticatedContext('other-student').firestore();
  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const streakRef = doc(student, 'user_streaks', 'student-1_course-1');
  await assertSucceeds(getDoc(streakRef));
  const streakData = {
    user_id: 'student-1',
    course_id: 'course-1',
    current_streak: 1,
    longest_streak: 1,
    last_streak_date: '2026-10-29',
    streak_shield_count: 0,
    shield_purchases_total: 0,
    shield_used_dates: [],
    milestones_reached: [],
    total_streak_days: 1,
    activity_log: [{
      date: '2026-10-29',
      triggers: ['daily_mission'],
      justified: false,
      shield_used: false
    }],
    created_at: timestamp,
    updated_at: timestamp
  };

  await assertSucceeds(setDoc(streakRef, streakData));
  await assertSucceeds(getDoc(streakRef));
  await assertSucceeds(getDoc(doc(teacher, 'user_streaks', 'student-1_course-1')));
  await assertSucceeds(getDocs(query(
    collection(teacher, 'user_streaks'),
    where('course_id', '==', 'course-1')
  )));
  await assertFails(getDoc(doc(otherStudent, 'user_streaks', 'student-1_course-1')));
  await assertFails(updateDoc(streakRef, { course_id: 'course-2' }));

  const userRef = doc(student, 'users', 'student-1');
  const batch = writeBatch(student);
  const shieldEventId = 'shield_student-1_course-1_1';
  batch.update(userRef, {
    xp_total: 100,
    last_course_xp_event_id: shieldEventId,
    last_streak_shield_purchase_course_id: 'course-1',
    updated_at: Timestamp.now()
  });
  batch.update(streakRef, {
    streak_shield_count: 1,
    shield_purchases_total: 1,
    updated_at: Timestamp.now()
  });
  batch.set(doc(student, 'course_xp_ledger', shieldEventId), {
    student_id: 'student-1',
    course_id: 'course-1',
    delta: -100,
    source_type: 'streak_shield',
    source_id: shieldEventId,
    actor_id: 'student-1',
    created_at: serverTimestamp()
  });
  await assertSucceeds(batch.commit());
  await assertFails(updateDoc(doc(student, 'users', 'student-1'), {
    xp_total: 101,
    updated_at: serverTimestamp()
  }));
  await assertFails(updateDoc(doc(teacher, 'users', 'student-1'), {
    xp_total: 101,
    updated_at: serverTimestamp()
  }));
  await assertFails(updateDoc(userRef, {
    xp_total: 0,
    updated_at: Timestamp.now()
  }));
});

test('links auto-approved daily mission XP to an immutable course ledger entry', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'student-1'), profile('student-1'));
    await setDoc(doc(firestore, 'courses', 'course-1'), {
      world_id: 'world-1',
      is_active: true
    });
    await setDoc(
      doc(firestore, 'course_memberships', 'student-1', 'courses', 'course-1'),
      { user_id: 'student-1', course_id: 'course-1', is_active: true }
    );
    await setDoc(doc(firestore, 'daily_missions', 'daily-1'), {
      course_id: 'course-1',
      world_id: 'world-1',
      is_active: true,
      audience_type: 'course',
      audience_ready: true,
      requires_approval: false,
      xp_reward: 10
    });
  });

  const student = environment.authenticatedContext('student-1').firestore();
  const completionId = 'completion-auto';
  const eventId = 'daily_student-1_daily-1';
  const batch = writeBatch(student);
  batch.set(doc(student, 'daily_mission_completions', completionId), {
    user_id: 'student-1',
    daily_mission_id: 'daily-1',
    course_id: 'course-1',
    stage_id: 'stage-1',
    world_id: 'world-1',
    approval_status: 'auto_approved',
    retry_count: 0,
    xp_earned: 10,
    course_xp_event_id: eventId
  });
  batch.update(doc(student, 'users', 'student-1'), {
    xp_total: 10,
    last_course_xp_event_id: eventId,
    updated_at: serverTimestamp()
  });
  batch.set(doc(student, 'course_xp_ledger', eventId), {
    student_id: 'student-1',
    course_id: 'course-1',
    delta: 10,
    source_type: 'daily_mission',
    source_id: completionId,
    actor_id: 'student-1',
    created_at: serverTimestamp()
  });
  await assertSucceeds(batch.commit());

  const ledger = await getDocs(query(
    collection(student, 'course_xp_ledger'),
    where('course_id', '==', 'course-1')
  ));
  assert.equal(ledger.size, 1);
  await assertFails(updateDoc(doc(student, 'users', 'student-1'), {
    xp_total: 20,
    last_course_xp_event_id: eventId,
    updated_at: serverTimestamp()
  }));
});

test('requires active course values for new daily missions and preserves legacy values on edit', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(
      doc(firestore, 'users', 'teacher-1'),
      profile('teacher-1', 'world-1', 'docente')
    );
    await setDoc(
      doc(firestore, 'courses', 'course-1', 'value_settings', 'resiliencia'),
      {
        course_id: 'course-1',
        value_id: 'resiliencia',
        name_snapshot: 'Resiliencia',
        is_active: true
      }
    );
    await setDoc(doc(firestore, 'daily_missions', 'legacy-without-snapshot'), {
      course_id: 'course-1',
      world_id: 'world-1',
      value_tag: 'legacy_value',
      title: 'Misión histórica'
    });
    await setDoc(doc(firestore, 'daily_missions', 'legacy-with-snapshot'), {
      course_id: 'course-1',
      world_id: 'world-1',
      value_tag: 'archived_value',
      value_name_snapshot: 'Nombre histórico',
      title: 'Otra misión histórica'
    });
  });

  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const mission = (valueTag, valueName) => ({
    course_id: 'course-1',
    world_id: 'world-1',
    value_tag: valueTag,
    value_name_snapshot: valueName,
    audience_type: 'course',
    audience_ready: true,
    title: 'Nueva misión'
  });

  await assertSucceeds(setDoc(
    doc(teacher, 'daily_missions', 'active-value'),
    mission('resiliencia', 'Resiliencia')
  ));
  await assertFails(setDoc(
    doc(teacher, 'daily_missions', 'inactive-value'),
    mission('legacy_value', 'Valor antiguo')
  ));
  await assertFails(setDoc(
    doc(teacher, 'daily_missions', 'incorrect-snapshot'),
    mission('resiliencia', 'Nombre manipulado')
  ));

  await assertSucceeds(updateDoc(
    doc(teacher, 'daily_missions', 'legacy-without-snapshot'),
    { title: 'Misión editada' }
  ));
  await assertSucceeds(updateDoc(
    doc(teacher, 'daily_missions', 'legacy-without-snapshot'),
    { value_tag: 'resiliencia', value_name_snapshot: 'Resiliencia' }
  ));
  await assertSucceeds(updateDoc(
    doc(teacher, 'daily_missions', 'legacy-with-snapshot'),
    { title: 'Otra misión editada' }
  ));
  await assertFails(updateDoc(
    doc(teacher, 'daily_missions', 'legacy-with-snapshot'),
    { value_name_snapshot: 'Nombre cambiado' }
  ));
});

test('limits selected Bitácora missions to active assignees and preserves read-only history', async () => {
  const timestamp = Timestamp.now();
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'teacher-1'), profile(
      'teacher-1',
      'world-1',
      'docente'
    ));
    for (const studentId of ['student-1', 'student-2']) {
      await setDoc(doc(firestore, 'users', studentId), profile(studentId));
      await setDoc(
        doc(firestore, 'course_memberships', studentId, 'courses', 'course-1'),
        { user_id: studentId, course_id: 'course-1', is_active: true }
      );
    }
    await setDoc(
      doc(firestore, 'courses', 'course-1', 'value_settings', 'resiliencia'),
      {
        course_id: 'course-1',
        value_id: 'resiliencia',
        name_snapshot: 'Resiliencia',
        is_active: true
      }
    );
  });

  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const firstStudent = environment.authenticatedContext('student-1').firestore();
  const secondStudent = environment.authenticatedContext('student-2').firestore();
  const missionRef = doc(teacher, 'daily_missions', 'selected-mission');
  await assertSucceeds(setDoc(missionRef, {
    course_id: 'course-1',
    world_id: 'world-1',
    value_tag: 'resiliencia',
    value_name_snapshot: 'Resiliencia',
    audience_type: 'selected',
    audience_ready: false,
    pending_student_ids: ['student-1'],
    is_active: true,
    day_date: '2026-10-29',
    title: 'Misión asignada'
  }));

  const studentAssignment = {
    mission_id: 'selected-mission',
    course_id: 'course-1',
    student_id: 'student-1',
    day_date: '2026-10-29',
    is_active: true,
    audience_ready: false,
    assigned_at: timestamp,
    updated_at: timestamp
  };
  await assertSucceeds(setDoc(
    doc(teacher, 'daily_missions', 'selected-mission', 'assignees', 'student-1'),
    studentAssignment
  ));
  await assertFails(setDoc(
    doc(teacher, 'daily_missions', 'selected-mission', 'assignees', 'student-2'),
    { ...studentAssignment, student_id: 'student-2' }
  ));
  await assertSucceeds(updateDoc(missionRef, {
    audience_ready: true,
    pending_student_ids: deleteField()
  }));
  await assertFails(getDoc(doc(firstStudent, 'daily_missions', 'selected-mission')));
  await assertSucceeds(updateDoc(
    doc(teacher, 'daily_missions', 'selected-mission', 'assignees', 'student-1'),
    { audience_ready: true, updated_at: Timestamp.now() }
  ));

  await assertSucceeds(getDoc(doc(firstStudent, 'daily_missions', 'selected-mission')));
  await assertFails(getDoc(doc(secondStudent, 'daily_missions', 'selected-mission')));
  const firstAssignmentRef = doc(
    firstStudent,
    'daily_missions',
    'selected-mission',
    'assignees',
    'student-1'
  );
  await assertSucceeds(getDoc(firstAssignmentRef));
  await assertSucceeds(getDocs(query(
    collection(firstStudent, 'daily_missions', 'selected-mission', 'assignees'),
    where('course_id', '==', 'course-1'),
    where('student_id', '==', 'student-1'),
    where('day_date', '==', '2026-10-29'),
    where('is_active', '==', true),
    where('audience_ready', '==', true)
  )));
  await assertSucceeds(getDocs(query(
    collectionGroup(firstStudent, 'assignees'),
    where('course_id', '==', 'course-1'),
    where('student_id', '==', 'student-1'),
    where('day_date', '==', '2026-10-29'),
    where('is_active', '==', true),
    where('audience_ready', '==', true)
  )));
  const secondStudentAssignments = await getDocs(query(
    collectionGroup(secondStudent, 'assignees'),
    where('course_id', '==', 'course-1'),
    where('student_id', '==', 'student-2'),
    where('day_date', '==', '2026-10-29'),
    where('is_active', '==', true),
    where('audience_ready', '==', true)
  ));
  assert.equal(secondStudentAssignments.size, 0);
  await assertFails(getDoc(
    doc(secondStudent, 'daily_missions', 'selected-mission', 'assignees', 'student-1')
  ));

  const completion = {
    user_id: 'student-1',
    daily_mission_id: 'selected-mission',
    course_id: 'course-1'
  };
  await assertSucceeds(setDoc(
    doc(firstStudent, 'daily_mission_completions', 'selected-completion'),
    completion
  ));
  await assertFails(setDoc(
    doc(secondStudent, 'daily_mission_completions', 'unassigned-completion'),
    { ...completion, user_id: 'student-2' }
  ));

  await assertSucceeds(updateDoc(
    doc(teacher, 'daily_missions', 'selected-mission', 'assignees', 'student-1'),
    { is_active: false, updated_at: Timestamp.now() }
  ));
  await assertSucceeds(getDoc(doc(firstStudent, 'daily_missions', 'selected-mission')));
  await assertFails(setDoc(
    doc(firstStudent, 'daily_mission_completions', 'retry-after-removal'),
    completion
  ));
});

test('allows Admin to configure variable mastery XP bands for educational evaluations', async () => {
  const admin = environment.authenticatedContext('admin-1').firestore();
  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const tableReference = doc(
    admin,
    'educational_mastery_tables',
    'educational'
  );
  const masteryBands = [
    { level: 'inicial', min_xp: 0, name: 'INICIAL', icon: '⚠️', description: 'Intervención' },
    { level: 'avance', min_xp: 100, name: 'AVANCE', icon: '🆘', description: 'Mentoría' },
    { level: 'experto', min_xp: 250, name: 'EXPERTO', icon: '🏆', description: 'Excelencia' },
    { level: 'dominio', min_xp: 400, name: 'DOMINIO', icon: '💎', description: 'Autonomía' },
    { level: 'elite', min_xp: 600, name: 'ÉLITE', icon: '🌟', description: 'Excelencia sostenida' }
  ];

  await assertSucceeds(setDoc(tableReference, {
    grade_method: 'weighted_score',
    mastery_bands: masteryBands,
    updated_by: 'admin-1',
    updated_at: serverTimestamp()
  }));
  await assertSucceeds(getDoc(doc(
    teacher,
    'educational_mastery_tables',
    'educational'
  )));

  const invalidBands = masteryBands.map(band => ({ ...band }));
  invalidBands[1].min_xp = 0;
  await assertFails(setDoc(tableReference, {
    grade_method: 'weighted_score',
    mastery_bands: invalidBands,
    updated_by: 'admin-1',
    updated_at: serverTimestamp()
  }));
  await assertFails(setDoc(tableReference, {
    grade_method: 'weighted_score',
    mastery_bands: [
      ...masteryBands,
      { level: 'extra', min_xp: 800, name: 'EXTRA', icon: '🚀', description: 'Nivel adicional' }
    ],
    updated_by: 'admin-1',
    updated_at: serverTimestamp()
  }));
  const invalidFifthBand = masteryBands.map(band => ({ ...band }));
  invalidFifthBand[4].min_xp = 350;
  await assertFails(setDoc(tableReference, {
    grade_method: 'weighted_score',
    mastery_bands: invalidFifthBand,
    updated_by: 'admin-1',
    updated_at: serverTimestamp()
  }));
  await assertFails(setDoc(doc(
    teacher,
    'educational_mastery_tables',
    'educational'
  ), {
    grade_method: 'weighted_score',
    mastery_bands: masteryBands,
    updated_by: 'teacher-1',
    updated_at: serverTimestamp()
  }));
});

test('allows Admin to configure increasing XP cutoffs for thermometer zones', async () => {
  const admin = environment.authenticatedContext('admin-1').firestore();
  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const reference = doc(admin, 'entrepreneurship_thermometer_tables', 'zones');
  const configuration = {
    zone_thresholds: {
      tibia_min_xp: 40,
      caliente_min_xp: 70,
      meraki_min_xp: 90
    },
    updated_by: 'admin-1',
    updated_at: serverTimestamp()
  };

  await assertSucceeds(setDoc(reference, configuration));
  await assertSucceeds(getDoc(doc(
    teacher,
    'entrepreneurship_thermometer_tables',
    'zones'
  )));
  await assertFails(setDoc(reference, {
    ...configuration,
    zone_thresholds: {
      tibia_min_xp: 70,
      caliente_min_xp: 70,
      meraki_min_xp: 90
    },
    updated_at: serverTimestamp()
  }));
  await assertFails(setDoc(doc(
    teacher,
    'entrepreneurship_thermometer_tables',
    'zones'
  ), {
    ...configuration,
    updated_by: 'teacher-1',
    updated_at: serverTimestamp()
  }));
});

test('stores immutable course evaluation snapshots for enrolled students', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(
      doc(firestore, 'users', 'teacher-1'),
      profile('teacher-1', 'world-1', 'docente')
    );
    await setDoc(doc(firestore, 'users', 'student-1'), profile('student-1'));
    await setDoc(
      doc(firestore, 'course_memberships', 'student-1', 'courses', 'course-1'),
      {
        user_id: 'student-1',
        course_id: 'course-1',
        is_active: true
      }
    );
  });

  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const student = environment.authenticatedContext('student-1').firestore();
  const evaluationReference = doc(
    teacher,
    'courses',
    'course-1',
    'educational_evaluations',
    'evaluation-1'
  );
  const snapshot = {
    course_id: 'course-1',
    student_id: 'student-1',
    world_id: 'world-1',
    evaluated_by: 'teacher-1',
    evaluated_at: serverTimestamp(),
    configuration_snapshot: [{
      value_id: 'responsabilidad',
      name_snapshot: 'Responsabilidad',
      description_snapshot: 'Valor registrado.',
      is_active: true,
      weight: 1,
      target: 100,
      sort_order: 0
    }],
    value_results: [{
      value_id: 'responsabilidad',
      name_snapshot: 'Responsabilidad',
      is_active: true,
      weight: 1,
      target: 100,
      accumulated: 75,
      normalized_score: 75,
      weighted_contribution: 75
    }],
    total_score: 75,
    mastery_xp_total: 75,
    mastery_snapshot: {
      level: 'entropia',
      min_xp: 0,
      name: 'ENTROPÍA',
      icon: '⚠️',
      description: 'Intervención',
      xp_total: 75,
      xp_range: '0–<300'
    }
  };

  await assertSucceeds(setDoc(evaluationReference, snapshot));
  await assertSucceeds(getDocs(collection(
    teacher,
    'courses',
    'course-1',
    'educational_evaluations'
  )));
  await assertSucceeds(getDoc(doc(
    student,
    'courses',
    'course-1',
    'educational_evaluations',
    'evaluation-1'
  )));
  await assertSucceeds(getDocs(query(
    collection(student, 'courses', 'course-1', 'educational_evaluations'),
    where('student_id', '==', 'student-1')
  )));
  await assertFails(getDocs(collection(
    student,
    'courses',
    'course-1',
    'educational_evaluations'
  )));
  await assertFails(updateDoc(evaluationReference, { total_score: 100 }));
  await assertFails(setDoc(doc(
    student,
    'courses',
    'course-1',
    'educational_evaluations',
    'forged-evaluation'
  ), {
    ...snapshot,
    evaluated_by: 'student-1',
    evaluated_at: serverTimestamp()
  }));
  await assertFails(setDoc(doc(
    teacher,
    'courses',
    'course-1',
    'educational_evaluations',
    'unenrolled-student'
  ), {
    ...snapshot,
    student_id: 'unrelated-student',
    evaluated_at: serverTimestamp()
  }));
  await assertFails(getDoc(doc(
    environment.authenticatedContext('unrelated-student').firestore(),
    'courses',
    'course-1',
    'educational_evaluations',
    'evaluation-1'
  )));
});

test('limits standard missions and task submissions to active course audiences', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'system_settings', 'course_access'), { enabled: true });
    await setDoc(doc(firestore, 'users', 'teacher-1'), profile('teacher-1', 'world-1', 'docente'));
    await setDoc(doc(firestore, 'users', 'selected-student'), profile('selected-student'));
    await setDoc(doc(firestore, 'users', 'other-student'), profile('other-student'));
    await setDoc(doc(firestore, 'course_memberships', 'selected-student', 'courses', 'course-1'), {
      user_id: 'selected-student',
      course_id: 'course-1',
      is_active: true
    });
    await setDoc(doc(firestore, 'course_memberships', 'other-student', 'courses', 'course-1'), {
      user_id: 'other-student',
      course_id: 'course-1',
      is_active: true
    });
    await setDoc(doc(firestore, 'missions', 'selected-mission'), {
      course_id: 'course-1',
      world_id: 'world-1',
      title: 'Selected mission',
      is_active: true,
      audience_type: 'selected',
      audience_ready: true
    });
    await setDoc(doc(firestore, 'missions', 'selected-mission', 'assignees', 'selected-student'), {
      activity_type: 'mission',
      mission_id: 'selected-mission',
      course_id: 'course-1',
      student_id: 'selected-student',
      is_active: true,
      audience_ready: true,
      assigned_at: Timestamp.now(),
      updated_at: Timestamp.now()
    });
    await setDoc(doc(firestore, 'tasks', 'inherited-task'), {
      mission_id: 'selected-mission',
      course_id: 'course-1',
      title: 'Inherited task',
      order: 1,
      is_active: true,
      audience_type: 'inherit',
      audience_ready: true
    });
    await setDoc(doc(firestore, 'tasks', 'selected-task'), {
      mission_id: 'selected-mission',
      course_id: 'course-1',
      title: 'Selected task',
      order: 2,
      is_active: true,
      audience_type: 'selected',
      audience_ready: true
    });
    await setDoc(doc(firestore, 'tasks', 'selected-task', 'assignees', 'selected-student'), {
      activity_type: 'task',
      mission_id: 'selected-mission',
      task_id: 'selected-task',
      course_id: 'course-1',
      student_id: 'selected-student',
      is_active: true,
      audience_ready: true,
      assigned_at: Timestamp.now(),
      updated_at: Timestamp.now()
    });
  });

  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const selected = environment.authenticatedContext('selected-student').firestore();
  const other = environment.authenticatedContext('other-student').firestore();
  const selectedMission = doc(selected, 'missions', 'selected-mission');

  await assertSucceeds(getDoc(selectedMission));
  await assertFails(getDoc(doc(other, 'missions', 'selected-mission')));
  await assertSucceeds(getDoc(doc(selected, 'tasks', 'inherited-task')));
  await assertSucceeds(getDoc(doc(
    selected,
    'tasks',
    'selected-task',
    'assignees',
    'selected-student'
  )));
  await assertSucceeds(getDoc(doc(selected, 'tasks', 'selected-task')));
  await assertFails(getDoc(doc(other, 'tasks', 'selected-task')));
  await assertSucceeds(getDocs(query(
    collection(teacher, 'tasks'),
    where('mission_id', '==', 'selected-mission'),
    orderBy('order', 'asc')
  )));
  await assertSucceeds(getDocs(query(
    collectionGroup(selected, 'assignees'),
    where('activity_type', '==', 'mission'),
    where('course_id', '==', 'course-1'),
    where('student_id', '==', 'selected-student'),
    where('is_active', '==', true),
    where('audience_ready', '==', true)
  )));

  const progress = {
    world_id: 'world-1',
    user_id: 'selected-student',
    task_id: 'selected-task',
    mission_id: 'selected-mission',
    status: 'pending',
    completed_at: null,
    xp_earned: 0,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp()
  };
  await assertSucceeds(setDoc(doc(selected, 'progress', 'allowed-progress'), progress));
  await assertFails(setDoc(doc(other, 'progress', 'forged-progress'), {
    ...progress,
    user_id: 'other-student'
  }));

  await assertSucceeds(setDoc(doc(teacher, 'tasks', 'task-outside-parent-audience'), {
    mission_id: 'selected-mission',
    course_id: 'course-1',
    title: 'Outside audience',
    is_active: true,
    audience_type: 'selected',
    audience_ready: false,
    pending_student_ids: ['other-student']
  }));
  await assertFails(setDoc(
    doc(teacher, 'tasks', 'task-outside-parent-audience', 'assignees', 'other-student'),
    {
      activity_type: 'task',
      mission_id: 'selected-mission',
      task_id: 'task-outside-parent-audience',
      course_id: 'course-1',
      student_id: 'other-student',
      is_active: true,
      audience_ready: false,
      assigned_at: Timestamp.now(),
      updated_at: Timestamp.now()
    }
  ));

  await assertSucceeds(updateDoc(doc(
    teacher,
    'missions',
    'selected-mission',
    'assignees',
    'selected-student'
  ), {
    is_active: false,
    updated_at: Timestamp.now()
  }));
  await assertSucceeds(getDoc(selectedMission));
  await assertSucceeds(getDoc(doc(selected, 'tasks', 'selected-task')));
  await assertFails(setDoc(doc(selected, 'progress', 'retry-after-removal'), {
    ...progress,
    task_id: 'inherited-task'
  }));
});

test('publishes mission and task assignments in stages and preserves former recipients read-only', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'system_settings', 'course_access'), { enabled: true });
    await setDoc(doc(firestore, 'users', 'teacher-1'), profile('teacher-1', 'world-1', 'docente'));
    await setDoc(doc(firestore, 'users', 'former-student'), profile('former-student'));
    await setDoc(doc(firestore, 'users', 'new-student'), profile('new-student'));
    for (const studentId of ['former-student', 'new-student']) {
      await setDoc(doc(firestore, 'course_memberships', studentId, 'courses', 'course-1'), {
        user_id: studentId,
        course_id: 'course-1',
        is_active: true
      });
    }
    await setDoc(doc(firestore, 'missions', 'transition-mission'), {
      course_id: 'course-1',
      world_id: 'world-1',
      title: 'Audience transition',
      is_active: true,
      audience_type: 'course',
      audience_ready: true
    });
    await setDoc(doc(firestore, 'tasks', 'inherited-task'), {
      mission_id: 'transition-mission',
      course_id: 'course-1',
      title: 'Inherited task',
      is_active: true,
      audience_type: 'inherit',
      audience_ready: true
    });
  });

  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const former = environment.authenticatedContext('former-student').firestore();
  const student = environment.authenticatedContext('new-student').firestore();
  const missionRef = doc(teacher, 'missions', 'transition-mission');
  const studentAssignmentRef = doc(
    teacher,
    'missions',
    'transition-mission',
    'assignees',
    'new-student'
  );
  const formerAssignmentRef = doc(
    teacher,
    'missions',
    'transition-mission',
    'assignees',
    'former-student'
  );

  await assertSucceeds(updateDoc(missionRef, {
    audience_type: 'selected',
    audience_ready: false,
    pending_student_ids: ['new-student'],
    pending_former_student_ids: ['former-student']
  }));
  await assertSucceeds(setDoc(studentAssignmentRef, {
    activity_type: 'mission',
    mission_id: 'transition-mission',
    course_id: 'course-1',
    student_id: 'new-student',
    is_active: true,
    audience_ready: false,
    assigned_at: Timestamp.now(),
    updated_at: Timestamp.now()
  }));
  await assertSucceeds(updateDoc(missionRef, {
    audience_ready: true,
    pending_student_ids: deleteField(),
    pending_former_student_ids: deleteField()
  }));
  await assertSucceeds(updateDoc(studentAssignmentRef, {
    audience_ready: true,
    updated_at: Timestamp.now()
  }));
  await assertSucceeds(setDoc(formerAssignmentRef, {
    activity_type: 'mission',
    mission_id: 'transition-mission',
    course_id: 'course-1',
    student_id: 'former-student',
    is_active: false,
    audience_ready: true,
    assigned_at: Timestamp.now(),
    updated_at: Timestamp.now()
  }));

  await assertSucceeds(getDoc(doc(former, 'missions', 'transition-mission')));
  await assertSucceeds(getDoc(doc(former, 'tasks', 'inherited-task')));
  await assertFails(setDoc(doc(former, 'progress', 'former-cannot-submit'), {
    world_id: 'world-1',
    user_id: 'former-student',
    task_id: 'inherited-task',
    mission_id: 'transition-mission',
    status: 'pending',
    completed_at: null,
    xp_earned: 0,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp()
  }));
  await assertSucceeds(getDoc(doc(student, 'missions', 'transition-mission')));

  await assertSucceeds(setDoc(doc(teacher, 'tasks', 'selected-task'), {
    mission_id: 'transition-mission',
    course_id: 'course-1',
    title: 'Restricted task',
    is_active: true,
    audience_type: 'selected',
    audience_ready: false,
    pending_student_ids: ['new-student']
  }));
  const taskAssignmentRef = doc(
    teacher,
    'tasks',
    'selected-task',
    'assignees',
    'new-student'
  );
  await assertSucceeds(getDocs(collection(
    teacher,
    'tasks',
    'selected-task',
    'assignees'
  )));
  await assertSucceeds(setDoc(taskAssignmentRef, {
    activity_type: 'task',
    mission_id: 'transition-mission',
    task_id: 'selected-task',
    course_id: 'course-1',
    student_id: 'new-student',
    is_active: true,
    audience_ready: false,
    assigned_at: Timestamp.now(),
    updated_at: Timestamp.now()
  }));
  await assertSucceeds(getDocs(collection(
    teacher,
    'tasks',
    'selected-task',
    'assignees'
  )));
  await assertSucceeds(updateDoc(doc(teacher, 'tasks', 'selected-task'), {
    audience_ready: true,
    pending_student_ids: deleteField()
  }));
  await assertSucceeds(updateDoc(taskAssignmentRef, {
    audience_ready: true,
    updated_at: Timestamp.now()
  }));
  await assertSucceeds(getDoc(doc(student, 'tasks', 'selected-task')));
  await assertFails(getDoc(doc(former, 'tasks', 'selected-task')));
});

test('secures Kairos Gaming plugin configuration, instances, transitions, and history', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'teacher-1'), profile('teacher-1', 'world-1', 'docente'));
    await setDoc(doc(firestore, 'users', 'other-teacher'), profile('other-teacher', 'world-1', 'docente'));
    for (const teamId of ['gaming-audited-team', 'gaming-auditor-team']) {
      await setDoc(doc(firestore, 'syndicates', teamId), {
        course_id: 'course-1',
        name: teamId,
        is_active: true,
        total_xp: 0,
        member_count: 1
      });
    }
  });

  const admin = environment.authenticatedContext('admin-1').firestore();
  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const otherTeacher = environment.authenticatedContext('other-teacher').firestore();
  const pluginId = 'competitive-audit';
  const courseId = 'course-1';
  const teamAssignment = {
    audited_team_id: 'gaming-audited-team',
    auditor_team_id: 'gaming-auditor-team'
  };

  await assertSucceeds(setDoc(doc(admin, 'gaming_plugin_catalog', pluginId), {
    plugin_id: pluginId,
    is_enabled: true,
    created_by: 'admin-1',
    created_at: serverTimestamp(),
    updated_by: 'admin-1',
    updated_at: serverTimestamp()
  }));
  await assertFails(setDoc(doc(otherTeacher, 'courses', courseId, 'gaming_plugins', pluginId), {
    plugin_id: pluginId,
    is_enabled: true,
    created_by: 'other-teacher',
    created_at: serverTimestamp(),
    updated_by: 'other-teacher',
    updated_at: serverTimestamp()
  }));
  await assertSucceeds(setDoc(doc(teacher, 'courses', courseId, 'gaming_plugins', pluginId), {
    plugin_id: pluginId,
    is_enabled: true,
    created_by: 'teacher-1',
    created_at: serverTimestamp(),
    updated_by: 'teacher-1',
    updated_at: serverTimestamp()
  }));

  const instanceId = 'gaming-instance-1';
  const eventId = 'gaming-event-created';
  const instanceRef = doc(teacher, 'gaming_plugin_instances', instanceId);
  const eventRef = doc(teacher, 'gaming_plugin_instances', instanceId, 'history', eventId);
  const instanceData = {
    id: instanceId,
    course_id: courseId,
    plugin_id: pluginId,
    schema_version: 1,
    plugin_snapshot: {
      id: pluginId,
      name: 'Auditoría Competitiva',
      version: '1.0.0',
      schema_version: 1,
      capabilities: ['team_review', 'teacher_resolution']
    },
    display_name: 'Auditoría de prueba',
    mission: 'Revisa la propuesta de otro Team.',
    instructions: '',
    acceptance_criteria: '',
    parameters: {},
    team_assignments: [teamAssignment],
    participant_count: 0,
    scored_count: 0,
    last_scored_team_id: '',
    status: 'draft',
    created_by: 'teacher-1',
    created_at: serverTimestamp(),
    updated_by: 'teacher-1',
    updated_at: serverTimestamp(),
    last_event_id: eventId
  };
  const createdEvent = {
    id: eventId,
    instance_id: instanceId,
    course_id: courseId,
    plugin_id: pluginId,
    action: 'created',
    from_status: null,
    to_status: 'draft',
    display_name: instanceData.display_name,
    mission: instanceData.mission,
    instructions: instanceData.instructions,
    acceptance_criteria: instanceData.acceptance_criteria,
    parameters: {},
    team_assignments: [teamAssignment],
    schema_version: 1,
    actor_id: 'teacher-1',
    created_at: serverTimestamp()
  };
  const createBatch = writeBatch(teacher);
  createBatch.set(instanceRef, instanceData);
  createBatch.set(eventRef, createdEvent);
  await assertSucceeds(createBatch.commit());
  await assertSucceeds(getDocs(query(
    collection(teacher, 'gaming_plugin_instances'),
    where('course_id', '==', courseId)
  )));
  await assertSucceeds(getDocs(collection(
    teacher,
    'gaming_plugin_instances',
    instanceId,
    'history'
  )));
  await assertFails(updateDoc(eventRef, { mission: 'Tampered history' }));
  await assertSucceeds(updateDoc(doc(admin, 'gaming_plugin_catalog', pluginId), {
    is_enabled: false,
    updated_by: 'admin-1',
    updated_at: serverTimestamp()
  }));

  const openedEventId = 'gaming-event-opened';
  const openBatch = writeBatch(teacher);
  openBatch.update(instanceRef, {
    status: 'open',
    participant_count: 1,
    scored_count: 0,
    updated_by: 'teacher-1',
    updated_at: serverTimestamp(),
    last_event_id: openedEventId
  });
  openBatch.set(doc(teacher, 'gaming_plugin_instances', instanceId, 'history', openedEventId), {
    ...createdEvent,
    id: openedEventId,
    action: 'opened',
    from_status: 'draft',
    to_status: 'open',
    created_at: serverTimestamp()
  });
  openBatch.set(doc(
    teacher,
    'gaming_plugin_instances',
    instanceId,
    'participants',
    teamAssignment.audited_team_id
  ), {
    id: teamAssignment.audited_team_id,
    instance_id: instanceId,
    course_id: courseId,
    ...teamAssignment,
    frozen_audited_member_ids: ['gaming-audited-student'],
    frozen_auditor_member_ids: ['gaming-auditor-student'],
    status: 'awaiting_submission',
    submission_text: '',
    submission_evidence: '',
    submission_by: null,
    submission_at: null,
    audit_decision: null,
    objection_reason: '',
    objection_evidence: '',
    audit_by: null,
    audit_at: null,
    audited_response: null,
    response_text: '',
    response_evidence: '',
    response_by: null,
    response_at: null,
    resolution: null,
    resolution_note: '',
    resolved_by: null,
    resolved_at: null,
    score_xp: null,
    reward_event_id: null,
    last_event_id: '',
    updated_by: 'teacher-1',
    updated_at: serverTimestamp()
  });
  await assertSucceeds(openBatch.commit());

  const invalidEditEventId = 'gaming-event-invalid-edit';
  const invalidEditBatch = writeBatch(teacher);
  invalidEditBatch.update(instanceRef, {
    mission: 'No debe editarse una instancia abierta.',
    updated_by: 'teacher-1',
    updated_at: serverTimestamp(),
    last_event_id: invalidEditEventId
  });
  invalidEditBatch.set(doc(teacher, 'gaming_plugin_instances', instanceId, 'history', invalidEditEventId), {
    ...createdEvent,
    id: invalidEditEventId,
    action: 'configuration_updated',
    from_status: 'draft',
    to_status: 'draft',
    mission: 'No debe editarse una instancia abierta.',
    created_at: serverTimestamp()
  });
  await assertFails(invalidEditBatch.commit());

  const invalidInstanceId = 'gaming-instance-invalid-schema';
  const invalidInstance = {
    ...instanceData,
    id: invalidInstanceId,
    last_event_id: 'gaming-event-invalid-schema',
    parameters: { arbitrary_code: 'not-allowed' }
  };
  const invalidEvent = {
    ...createdEvent,
    id: invalidInstance.last_event_id,
    instance_id: invalidInstanceId,
    parameters: invalidInstance.parameters
  };
  const invalidBatch = writeBatch(teacher);
  invalidBatch.set(doc(teacher, 'gaming_plugin_instances', invalidInstanceId), invalidInstance);
  invalidBatch.set(
    doc(teacher, 'gaming_plugin_instances', invalidInstanceId, 'history', invalidEvent.id),
    invalidEvent
  );
  await assertFails(invalidBatch.commit());
});

test('runs a disputed competitive audit once with a frozen member reward and team XP ledger', async () => {
  const instanceId = 'audit-instance-1';
  const auditedTeamId = 'audit-team-a';
  const auditorTeamId = 'audit-team-b';
  const auditedStudentId = 'audited-student';
  const auditorStudentId = 'auditor-student';
  const pluginId = 'competitive-audit';
  const assignment = {
    audited_team_id: auditedTeamId,
    auditor_team_id: auditorTeamId
  };

  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'teacher-1'), profile('teacher-1', 'world-1', 'docente'));
    for (const [teamId, studentId] of [
      [auditedTeamId, auditedStudentId],
      [auditorTeamId, auditorStudentId]
    ]) {
      await setDoc(doc(firestore, 'syndicates', teamId), {
        course_id: 'course-1',
        name: teamId,
        is_active: true,
        total_xp: 0,
        member_count: 1
      });
      await setDoc(doc(firestore, 'users', studentId), profile(studentId));
      await setDoc(doc(firestore, 'course_memberships', studentId, 'courses', 'course-1'), {
        user_id: studentId,
        course_id: 'course-1',
        is_active: true
      });
      await setDoc(doc(
        firestore,
        'course_team_memberships',
        studentId,
        'course_teams',
        'course-1'
      ), {
        user_id: studentId,
        course_id: 'course-1',
        syndicate_id: teamId,
        is_active: true
      });
    }
    await setDoc(doc(firestore, 'gaming_plugin_catalog', pluginId), {
      plugin_id: pluginId,
      is_enabled: true,
      created_by: 'admin-1',
      created_at: Timestamp.now(),
      updated_by: 'admin-1',
      updated_at: Timestamp.now()
    });
    await setDoc(doc(firestore, 'courses', 'course-1', 'gaming_plugins', pluginId), {
      plugin_id: pluginId,
      is_enabled: true,
      created_by: 'teacher-1',
      created_at: Timestamp.now(),
      updated_by: 'teacher-1',
      updated_at: Timestamp.now()
    });
  });

  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const auditedStudent = environment.authenticatedContext(auditedStudentId).firestore();
  const auditorStudent = environment.authenticatedContext(auditorStudentId).firestore();
  const instanceRef = doc(teacher, 'gaming_plugin_instances', instanceId);
  const parentHistory = (eventId) =>
    doc(teacher, 'gaming_plugin_instances', instanceId, 'history', eventId);
  const participantRef = doc(
    teacher,
    'gaming_plugin_instances',
    instanceId,
    'participants',
    auditedTeamId
  );
  const auditHistoryRef = (eventId) =>
    doc(teacher, 'gaming_plugin_instances', instanceId, 'participants', auditedTeamId, 'history', eventId);
  const instance = {
    id: instanceId,
    course_id: 'course-1',
    plugin_id: pluginId,
    schema_version: 1,
    plugin_snapshot: {
      id: pluginId,
      name: 'Auditoría Competitiva',
      version: '1.0.0',
      schema_version: 1,
      capabilities: ['team_review', 'teacher_resolution']
    },
    display_name: 'Auditoría de equipos',
    mission: 'Completa el objetivo y presenta evidencia.',
    instructions: '',
    acceptance_criteria: 'La evidencia debe ser verificable.',
    parameters: {},
    team_assignments: [assignment],
    participant_count: 0,
    scored_count: 0,
    last_scored_team_id: '',
    status: 'draft',
    created_by: 'teacher-1',
    created_at: serverTimestamp(),
    updated_by: 'teacher-1',
    updated_at: serverTimestamp(),
    last_event_id: 'audit-created'
  };
  const parentEvent = (id, action, fromStatus, toStatus) => ({
    id,
    instance_id: instanceId,
    course_id: 'course-1',
    plugin_id: pluginId,
    action,
    from_status: fromStatus,
    to_status: toStatus,
    display_name: instance.display_name,
    mission: instance.mission,
    instructions: instance.instructions,
    acceptance_criteria: instance.acceptance_criteria,
    parameters: {},
    team_assignments: [assignment],
    schema_version: 1,
    actor_id: 'teacher-1',
    created_at: serverTimestamp()
  });

  const createInstanceBatch = writeBatch(teacher);
  createInstanceBatch.set(instanceRef, instance);
  createInstanceBatch.set(parentHistory('audit-created'), parentEvent(
    'audit-created',
    'created',
    null,
    'draft'
  ));
  await assertSucceeds(createInstanceBatch.commit());

  const participant = {
    id: auditedTeamId,
    instance_id: instanceId,
    course_id: 'course-1',
    audited_team_id: auditedTeamId,
    auditor_team_id: auditorTeamId,
    frozen_audited_member_ids: [auditedStudentId],
    frozen_auditor_member_ids: [auditorStudentId],
    status: 'awaiting_submission',
    submission_text: '',
    submission_evidence: '',
    submission_by: null,
    submission_at: null,
    audit_decision: null,
    objection_reason: '',
    objection_evidence: '',
    audit_by: null,
    audit_at: null,
    audited_response: null,
    response_text: '',
    response_evidence: '',
    response_by: null,
    response_at: null,
    resolution: null,
    resolution_note: '',
    resolved_by: null,
    resolved_at: null,
    score_xp: null,
    reward_event_id: null,
    last_event_id: '',
    updated_by: 'teacher-1',
    updated_at: serverTimestamp()
  };
  const openBatch = writeBatch(teacher);
  openBatch.update(instanceRef, {
    status: 'open',
    participant_count: 1,
    scored_count: 0,
    updated_by: 'teacher-1',
    updated_at: serverTimestamp(),
    last_event_id: 'audit-opened'
  });
  openBatch.set(parentHistory('audit-opened'), parentEvent(
    'audit-opened',
    'opened',
    'draft',
    'open'
  ));
  openBatch.set(participantRef, participant);
  await assertSucceeds(openBatch.commit());

  const auditEvent = (
    id,
    action,
    fromStatus,
    toStatus,
    actorId,
    details,
    evidence = '',
    xpDelta = 0
  ) => ({
    id,
    instance_id: instanceId,
    course_id: 'course-1',
    audited_team_id: auditedTeamId,
    auditor_team_id: auditorTeamId,
    action,
    from_status: fromStatus,
    to_status: toStatus,
    actor_id: actorId,
    details,
    evidence,
    xp_delta: xpDelta,
    created_at: serverTimestamp()
  });
  const actAsStudent = async (context, fields, event) => {
    const batch = writeBatch(context);
    batch.update(doc(context, 'gaming_plugin_instances', instanceId, 'participants', auditedTeamId), fields);
    batch.set(doc(context, 'gaming_plugin_instances', instanceId, 'participants', auditedTeamId, 'history', event.id), event);
    await batch.commit();
  };

  await assertSucceeds(actAsStudent(auditedStudent, {
    status: 'submitted',
    submission_text: 'Terminamos el objetivo',
    submission_evidence: 'https://example.test/evidence',
    submission_by: auditedStudentId,
    submission_at: serverTimestamp(),
    updated_by: auditedStudentId,
    updated_at: serverTimestamp(),
    last_event_id: 'audit-submitted'
  }, auditEvent(
    'audit-submitted',
    'submitted',
    'awaiting_submission',
    'submitted',
    auditedStudentId,
    'Terminamos el objetivo',
    'https://example.test/evidence'
  )));

  await assertSucceeds(actAsStudent(auditorStudent, {
    status: 'objected',
    audit_decision: 'objected',
    objection_reason: 'La evidencia no prueba el resultado.',
    objection_evidence: 'El registro visible no contiene el objetivo.',
    audit_by: auditorStudentId,
    audit_at: serverTimestamp(),
    updated_by: auditorStudentId,
    updated_at: serverTimestamp(),
    last_event_id: 'audit-objected'
  }, auditEvent(
    'audit-objected',
    'objected',
    'submitted',
    'objected',
    auditorStudentId,
    'La evidencia no prueba el resultado.',
    'El registro visible no contiene el objetivo.'
  )));

  await assertSucceeds(actAsStudent(auditedStudent, {
    status: 'disputed',
    audited_response: 'disputed',
    response_text: 'El objetivo sí se completó.',
    response_evidence: 'Captura adicional del resultado.',
    response_by: auditedStudentId,
    response_at: serverTimestamp(),
    updated_by: auditedStudentId,
    updated_at: serverTimestamp(),
    last_event_id: 'audit-disputed'
  }, auditEvent(
    'audit-disputed',
    'disputed',
    'objected',
    'disputed',
    auditedStudentId,
    'El objetivo sí se completó.',
    'Captura adicional del resultado.'
  )));

  const resolvedParticipant = {
    ...participant,
    status: 'resolved',
    submission_text: 'Terminamos el objetivo',
    submission_evidence: 'https://example.test/evidence',
    submission_by: auditedStudentId,
    submission_at: Timestamp.now(),
    audit_decision: 'objected',
    objection_reason: 'La evidencia no prueba el resultado.',
    objection_evidence: 'El registro visible no contiene el objetivo.',
    audit_by: auditorStudentId,
    audit_at: Timestamp.now(),
    audited_response: 'disputed',
    response_text: 'El objetivo sí se completó.',
    response_evidence: 'Captura adicional del resultado.',
    response_by: auditedStudentId,
    response_at: Timestamp.now(),
    resolution: 'founded',
    resolution_note: 'La evidencia adicional confirma que el criterio no se cumplió.',
    resolved_by: 'teacher-1',
    resolved_at: serverTimestamp(),
    last_event_id: 'audit-resolved',
    updated_by: 'teacher-1',
    updated_at: serverTimestamp()
  };
  const resolveBatch = writeBatch(teacher);
  resolveBatch.update(participantRef, {
    status: 'resolved',
    resolution: 'founded',
    resolution_note: resolvedParticipant.resolution_note,
    resolved_by: 'teacher-1',
    resolved_at: serverTimestamp(),
    updated_by: 'teacher-1',
    updated_at: serverTimestamp(),
    last_event_id: 'audit-resolved'
  });
  resolveBatch.set(auditHistoryRef('audit-resolved'), auditEvent(
    'audit-resolved',
    'resolved_founded',
    'disputed',
    'resolved',
    'teacher-1',
    resolvedParticipant.resolution_note
  ));
  await assertSucceeds(resolveBatch.commit());

  const reward = {
    id: 'final',
    instance_id: instanceId,
    course_id: 'course-1',
    audited_team_id: auditedTeamId,
    auditor_team_id: auditorTeamId,
    eligible_user_ids: [auditedStudentId],
    xp_delta: 150,
    result: 'objection_founded',
    actor_id: 'teacher-1',
    created_at: serverTimestamp()
  };
  const scoreEvent = auditEvent(
    'audit-scored',
    'reward_recorded',
    'resolved',
    'scored',
    'teacher-1',
    'objection_founded',
    '',
    150
  );
  await assertSucceeds(setDoc(auditHistoryRef('audit-scored'), scoreEvent));
  await assertSucceeds(updateDoc(participantRef, {
    status: 'scored',
    score_xp: 150,
    reward_event_id: 'final',
    updated_by: 'teacher-1',
    updated_at: serverTimestamp(),
    last_event_id: 'audit-scored'
  }));

  const rewardRef = doc(
    teacher,
    'gaming_plugin_instances',
    instanceId,
    'participants',
    auditedTeamId,
    'rewards',
    'final'
  );
  const scoreBatch = writeBatch(teacher);
  scoreBatch.set(rewardRef, reward);
  const personalXPEventId =
    `gaming_${instanceId}_${auditedTeamId}_${auditedStudentId}`;
  scoreBatch.update(instanceRef, {
    scored_count: 1,
    last_scored_team_id: auditedTeamId
  });
  scoreBatch.update(doc(teacher, 'syndicates', auditedTeamId), {
    total_xp: 150,
    last_gaming_reward_instance_id: instanceId,
    last_gaming_reward_participant_id: auditedTeamId,
    updated_at: serverTimestamp()
  });
  await assertSucceeds(scoreBatch.commit());
  await assertSucceeds(setDoc(doc(teacher, 'course_xp_ledger', personalXPEventId), {
    student_id: auditedStudentId,
    course_id: 'course-1',
    delta: 150,
    source_type: 'gaming_audit',
    source_id: `${instanceId}/${auditedTeamId}`,
    actor_id: 'teacher-1',
    created_at: serverTimestamp(),
    instance_id: instanceId,
    participant_id: auditedTeamId
  }));
  await assertFails(setDoc(doc(teacher, 'course_xp_ledger', 'gaming_duplicate'), {
    student_id: auditedStudentId,
    course_id: 'course-1',
    delta: 150,
    source_type: 'gaming_audit',
    source_id: `${instanceId}/${auditedTeamId}`,
    actor_id: 'teacher-1',
    created_at: serverTimestamp(),
    instance_id: instanceId,
    participant_id: auditedTeamId
  }));

  await assertFails(updateDoc(doc(auditedStudent, 'syndicates', auditedTeamId), {
    total_xp: 999,
    updated_at: serverTimestamp()
  }));
  await assertFails(updateDoc(participantRef, {
    status: 'scored',
    score_xp: 300
  }));
  await assertFails(setDoc(rewardRef, reward));
  const closeEventId = 'audit-closed';
  const closeBatch = writeBatch(teacher);
  closeBatch.update(instanceRef, {
    status: 'closed',
    updated_by: 'teacher-1',
    updated_at: serverTimestamp(),
    last_event_id: closeEventId
  });
  closeBatch.set(parentHistory(closeEventId), parentEvent(
    closeEventId,
    'closed',
    'open',
    'closed'
  ));
  await assertSucceeds(closeBatch.commit());
  await assertSucceeds(getDoc(doc(
    auditedStudent,
    'gaming_plugin_instances',
    instanceId,
    'participants',
    auditedTeamId,
    'rewards',
    'final'
  )));
});

test('enforces fixed gaming rewards and audited attendance adjustments', async () => {
  const outcomes = [
    {
      id: 'accepted',
      score: 300,
      result: 'accepted',
      audit_decision: 'accepted'
    },
    {
      id: 'objection-accepted',
      score: 150,
      result: 'objection_accepted',
      audited_response: 'accepted'
    },
    {
      id: 'objection-founded',
      score: 150,
      result: 'objection_founded',
      resolution: 'founded'
    },
    {
      id: 'objection-unfounded',
      score: 300,
      result: 'objection_unfounded',
      resolution: 'unfounded'
    }
  ];

  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'teacher-1'), profile('teacher-1', 'world-1', 'docente'));
    for (const outcome of outcomes) {
      await setDoc(doc(
        firestore,
        'gaming_plugin_instances',
        `reward-instance-${outcome.id}`,
        'participants',
        `reward-team-${outcome.id}`
      ), {
        course_id: 'course-1',
        audited_team_id: `reward-team-${outcome.id}`,
        auditor_team_id: `auditor-team-${outcome.id}`,
        frozen_audited_member_ids: [`student-${outcome.id}`],
        status: 'scored',
        reward_event_id: 'final',
        score_xp: outcome.score,
        ...outcome
      });
    }
  });

  await (async () => {
    await environment.withSecurityRulesDisabled(async context => {
      const firestore = context.firestore();
      await setDoc(doc(firestore, 'users', 'teacher-1'), profile('teacher-1', 'world-1', 'docente'));
      await setDoc(doc(firestore, 'users', 'teacher-2'), profile('teacher-2', 'world-1', 'docente'));
      await setDoc(doc(firestore, 'users', 'student-1'), profile('student-1'));
      await setDoc(doc(firestore, 'users', 'student-2'), profile('student-2'));
      await setDoc(doc(firestore, 'courses', 'course-1'), {
        name: 'Invited course',
        world_id: 'world-1',
        docente_id: 'teacher-1',
        is_active: true,
        modules: { qrAttendance: true, softSkills: false, gaming: true }
      });
      await setDoc(doc(firestore, 'class_sessions', 'session-1'), {
        course_id: 'course-1',
        world_id: 'world-1',
        docente_id: 'teacher-1',
        status: 'active'
      });
      await setDoc(doc(firestore, 'course_memberships', 'student-1', 'courses', 'course-1'), {
        user_id: 'student-1',
        course_id: 'course-1',
        is_active: true
      });
      await setDoc(doc(firestore, 'attendance_records', 'attendance-1'), {
        session_id: 'session-1',
        student_id: 'student-1',
        course_id: 'course-1',
        world_id: 'world-1',
        scanned_at: Timestamp.now(),
        is_punctual: true,
        xp_earned: 5,
        status: 'active',
        created_at: Timestamp.now()
      });
      await setDoc(doc(firestore, 'attendance_records', 'attendance-2'), {
        session_id: 'session-1',
        student_id: 'student-2',
        course_id: 'course-1',
        world_id: 'world-1',
        scanned_at: Timestamp.now(),
        is_punctual: false,
        xp_earned: 0,
        status: 'active',
        created_at: Timestamp.now()
      });
      await setDoc(doc(firestore, 'attendance_records', 'attendance-3'), {
        session_id: 'session-1',
        student_id: 'student-3',
        course_id: 'course-1',
        world_id: 'world-1',
        scanned_at: Timestamp.now(),
        is_punctual: false,
        xp_earned: 0,
        status: 'active',
        created_at: Timestamp.now()
      });
      await setDoc(doc(firestore, 'soft_skills_xp', 'xp-student-1'), {
        student_id: 'student-1',
        course_id: 'course-1',
        world_id: 'world-1',
        skill_type: 'puntualidad',
        total_xp: 5,
        metadata: { total_sessions: 1, punctual_count: 1, late_count: 0 },
        created_at: Timestamp.now(),
        updated_at: Timestamp.now()
      });
      await setDoc(doc(firestore, 'soft_skills_xp', 'xp-student-2'), {
        student_id: 'student-2',
        course_id: 'course-1',
        world_id: 'world-1',
        skill_type: 'puntualidad',
        total_xp: 0,
        metadata: { total_sessions: 1, punctual_count: 0, late_count: 1 },
        created_at: Timestamp.now(),
        updated_at: Timestamp.now()
      });
      await setDoc(doc(firestore, 'soft_skills_xp', 'xp-student-3'), {
        student_id: 'student-3',
        course_id: 'course-1',
        world_id: 'world-1',
        skill_type: 'puntualidad',
        total_xp: 0,
        metadata: { total_sessions: 1, punctual_count: 0, late_count: 1 },
        created_at: Timestamp.now(),
        updated_at: Timestamp.now()
      });
    })();

    const teacher = environment.authenticatedContext('teacher-1').firestore();
    const student = environment.authenticatedContext('student-1').firestore();
    const otherTeacher = environment.authenticatedContext('teacher-2').firestore();

    const commitAdjustment = async ({
      id,
      logId,
      attendanceId,
      studentId,
      xpRecordId,
      action,
      previousPunctual,
      previousXP,
      previousTotalXP,
      newStatus,
      newPunctual,
      newXP,
      newTotalXP,
      xpDelta,
      reason
    }) => {
      const batch = writeBatch(teacher);
      batch.set(doc(teacher, 'attendance_adjustments', id), {
        attendance_id: attendanceId,
        session_id: 'session-1',
        student_id: studentId,
        course_id: 'course-1',
        world_id: 'world-1',
        xp_record_id: xpRecordId,
        ...(logId ? { log_id: logId } : {}),
        action,
        reason,
        actor_uid: 'teacher-1',
        previous_status: 'active',
        previous_is_punctual: previousPunctual,
        previous_xp_earned: previousXP,
        previous_total_xp: previousTotalXP,
        new_status: newStatus,
        new_is_punctual: newPunctual,
        new_xp_earned: newXP,
        new_total_xp: newTotalXP,
        xp_delta: xpDelta,
        created_at: Timestamp.now()
      });
      batch.update(doc(teacher, 'attendance_records', attendanceId), {
        status: newStatus,
        is_punctual: newPunctual,
        xp_earned: newXP,
        last_adjustment_id: id,
        last_adjustment_reason: reason,
        last_adjusted_by: 'teacher-1'
      });
      batch.update(doc(teacher, 'soft_skills_xp', xpRecordId), {
        total_xp: newTotalXP,
        metadata: { total_sessions: 1 },
        last_attendance_adjustment_id: id,
        updated_at: Timestamp.now()
      });
      if (xpDelta !== 0) {
        batch.set(doc(teacher, 'soft_skills_log', logId), {
          student_id: studentId,
          course_id: 'course-1',
          world_id: 'world-1',
          xp_record_id: xpRecordId,
          skill_type: 'puntualidad',
          xp_earned: xpDelta,
          granted_by: 'teacher-1',
          granted_at: Timestamp.now(),
          context: {
            session_id: 'session-1',
            attendance_adjustment_id: id,
            is_punctual: newPunctual,
            comment: reason
          },
          created_at: Timestamp.now()
        });
      }
      await batch.commit();
    };

    await assertSucceeds(commitAdjustment({
      id: 'void-adjustment',
      logId: 'void-adjustment-log',
      attendanceId: 'attendance-1',
      studentId: 'student-1',
      xpRecordId: 'xp-student-1',
      action: 'void',
      previousPunctual: true,
      previousXP: 5,
      previousTotalXP: 5,
      newStatus: 'voided',
      newPunctual: true,
      newXP: 0,
      newTotalXP: 0,
      xpDelta: -5,
      reason: 'Registro QR incorrecto'
    }));
    await assertSucceeds(getDoc(doc(teacher, 'attendance_adjustments', 'void-adjustment')));
    await assertFails(updateDoc(doc(otherTeacher, 'attendance_records', 'attendance-1'), {
      status: 'voided',
      last_adjustment_id: 'forged-adjustment'
    }));

    await assertSucceeds(updateDoc(doc(student, 'attendance_records', 'attendance-1'), {
      scanned_at: Timestamp.now(),
      is_punctual: true,
      xp_earned: 5,
      status: 'active',
      created_at: Timestamp.now(),
      last_adjustment_id: deleteField(),
      last_adjustment_reason: deleteField(),
      last_adjusted_by: deleteField()
    }));
    await environment.withSecurityRulesDisabled(async context => {
      const firestore = context.firestore();
      await updateDoc(doc(firestore, 'attendance_records', 'attendance-1'), {
        status: 'voided'
      });
      await updateDoc(doc(firestore, 'class_sessions', 'session-1'), {
        status: 'ended'
      });
    });

    await assertFails(updateDoc(doc(student, 'attendance_records', 'attendance-1'), {
      scanned_at: Timestamp.now(),
      is_punctual: true,
      xp_earned: 5,
      status: 'active',
      created_at: Timestamp.now(),
      last_adjustment_id: deleteField(),
      last_adjustment_reason: deleteField(),
      last_adjusted_by: deleteField()
    }));

    await assertSucceeds(commitAdjustment({
      id: 'punctuality-adjustment',
      logId: 'punctuality-adjustment-log',
      attendanceId: 'attendance-2',
      studentId: 'student-2',
      xpRecordId: 'xp-student-2',
      action: 'correct_punctuality',
      previousPunctual: false,
      previousXP: 0,
      previousTotalXP: 0,
      newStatus: 'active',
      newPunctual: true,
      newXP: 5,
      newTotalXP: 5,
      xpDelta: 5,
      reason: 'El docente confirma llegada puntual'
    }));

    await assertSucceeds(commitAdjustment({
      id: 'late-void-adjustment',
      attendanceId: 'attendance-3',
      studentId: 'student-3',
      xpRecordId: 'xp-student-3',
      action: 'void',
      previousPunctual: false,
      previousXP: 0,
      previousTotalXP: 0,
      newStatus: 'voided',
      newPunctual: false,
      newXP: 0,
      newTotalXP: 0,
      xpDelta: 0,
      reason: 'El estudiante no asistió'
    }));
  });

  const teacher = environment.authenticatedContext('teacher-1').firestore();
  for (const outcome of outcomes) {
    await assertSucceeds(setDoc(doc(
      teacher,
      'gaming_plugin_instances',
      `reward-instance-${outcome.id}`,
      'participants',
      `reward-team-${outcome.id}`,
      'rewards',
      'final'
    ), {
      id: 'final',
      instance_id: `reward-instance-${outcome.id}`,
      course_id: 'course-1',
      audited_team_id: `reward-team-${outcome.id}`,
      auditor_team_id: `auditor-team-${outcome.id}`,
      eligible_user_ids: [`student-${outcome.id}`],
      xp_delta: outcome.score,
      result: outcome.result,
      actor_id: 'teacher-1',
      created_at: serverTimestamp()
    }));
  }
});

test('allows only administrators to import bounded Asertiva XP once with audit metadata', async () => {
  await environment.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await setDoc(doc(firestore, 'users', 'student-1'), {
      ...profile('student-1'),
      xp_total: 10
    });
    await setDoc(doc(firestore, 'users', 'teacher-1'), profile('teacher-1', 'world-1', 'docente'));
    await setDoc(doc(firestore, 'course_memberships', 'student-1', 'courses', 'course-1'), {
      user_id: 'student-1',
      course_id: 'course-1',
      is_active: true
    });
  });

  const admin = environment.authenticatedContext('admin-1').firestore();
  const teacher = environment.authenticatedContext('teacher-1').firestore();
  const batchRef = doc(admin, 'xp_import_batches', 'asertiva-batch-1');
  await assertSucceeds(setDoc(batchRef, {
    source: 'asertiva',
    cutoff_date: '2026-11-09',
    cutoff_at: Timestamp.fromDate(new Date('2026-11-09T00:00:00Z')),
    file_name: 'events.csv',
    actor_id: 'admin-1',
    row_count: 1,
    status: 'processing',
    imported_count: 0,
    already_imported_count: 0,
    rejected_count: 0,
    xp_total: 0,
    created_at: serverTimestamp()
  }));

  const eventRef = doc(admin, 'course_xp_ledger', 'asertiva_test_event');
  const userRef = doc(admin, 'users', 'student-1');
  const auditRowRef = doc(batchRef, 'rows', '000002');
  await assertSucceeds(runTransaction(admin, async transaction => {
    transaction.update(userRef, {
      xp_total: increment(25),
      last_course_xp_event_id: eventRef.id,
      updated_at: serverTimestamp()
    });
    transaction.set(eventRef, {
      student_id: 'student-1',
      course_id: 'course-1',
      delta: 25,
      source_type: 'asertiva',
      source_id: 'activity-1',
      actor_id: 'admin-1',
      created_at: serverTimestamp(),
      external_event_id: 'external-event-1',
      activity_id: 'activity-1',
      occurred_at: Timestamp.fromDate(new Date('2026-11-09T12:00:00Z')),
      import_batch_id: 'asertiva-batch-1'
    });
    transaction.set(auditRowRef, {
      batch_id: 'asertiva-batch-1',
      actor_id: 'admin-1',
      row_number: 2,
      event_id: 'external-event-1',
      result: 'imported',
      reason: 'XP acreditado.',
      student_id: 'student-1',
      course_id: 'course-1',
      xp: '25',
      occurred_at: '2026-11-09T12:00:00Z',
      source: 'asertiva',
      activity_id: 'activity-1',
      created_at: serverTimestamp()
    });
  }));

  const retryBatchRef = doc(admin, 'xp_import_batches', 'asertiva-retry-batch');
  await assertSucceeds(setDoc(retryBatchRef, {
    source: 'asertiva',
    cutoff_date: '2026-11-09',
    cutoff_at: Timestamp.fromDate(new Date('2026-11-09T00:00:00Z')),
    file_name: 'events.csv',
    actor_id: 'admin-1',
    row_count: 1,
    status: 'processing',
    imported_count: 0,
    already_imported_count: 0,
    rejected_count: 0,
    xp_total: 0,
    created_at: serverTimestamp()
  }));
  await assertSucceeds(runTransaction(admin, async transaction => {
    const existing = await transaction.get(eventRef);
    assert.equal(existing.data().external_event_id, 'external-event-1');
    transaction.set(doc(retryBatchRef, 'rows', '000002'), {
      batch_id: retryBatchRef.id,
      actor_id: 'admin-1',
      row_number: 2,
      event_id: 'external-event-1',
      result: 'already_imported',
      reason: 'El evento ya está acreditado con los mismos datos.',
      student_id: 'student-1',
      course_id: 'course-1',
      xp: '25',
      occurred_at: '2026-11-09T12:00:00Z',
      source: 'asertiva',
      activity_id: 'activity-1',
      created_at: serverTimestamp()
    });
  }));
  await assertSucceeds(updateDoc(retryBatchRef, {
    status: 'completed',
    imported_count: 0,
    already_imported_count: 1,
    rejected_count: 0,
    xp_total: 0,
    completed_at: serverTimestamp()
  }));

  await assertFails(setDoc(doc(admin, 'course_xp_ledger', 'asertiva_event_over_limit'), {
    student_id: 'student-1',
    course_id: 'course-1',
    delta: 10001,
    source_type: 'asertiva',
    source_id: 'activity-1',
    actor_id: 'admin-1',
    created_at: serverTimestamp(),
    external_event_id: 'external-event-2',
    activity_id: 'activity-1',
    occurred_at: Timestamp.fromDate(new Date('2026-11-09T12:00:00Z')),
    import_batch_id: 'asertiva-batch-1'
  }));
  await assertFails(setDoc(doc(admin, 'course_xp_ledger', 'asertiva_before_cutoff'), {
    student_id: 'student-1',
    course_id: 'course-1',
    delta: 25,
    source_type: 'asertiva',
    source_id: 'activity-1',
    actor_id: 'admin-1',
    created_at: serverTimestamp(),
    external_event_id: 'external-event-before-cutoff',
    activity_id: 'activity-1',
    occurred_at: Timestamp.fromDate(new Date('2026-11-08T23:59:59Z')),
    import_batch_id: 'asertiva-batch-1'
  }));
  await assertFails(setDoc(doc(teacher, 'course_xp_ledger', 'asertiva_not_admin'), {
    student_id: 'student-1',
    course_id: 'course-1',
    delta: 25,
    source_type: 'asertiva',
    source_id: 'activity-1',
    actor_id: 'teacher-1',
    created_at: serverTimestamp(),
    external_event_id: 'external-event-3',
    activity_id: 'activity-1',
    occurred_at: Timestamp.fromDate(new Date('2026-11-09T12:00:00Z')),
    import_batch_id: 'asertiva-batch-1'
  }));
  await assertFails(setDoc(doc(admin, 'course_xp_ledger', eventRef.id), {
    student_id: 'student-1',
    course_id: 'course-1',
    delta: 25,
    source_type: 'asertiva',
    source_id: 'activity-1',
    actor_id: 'admin-1',
    created_at: serverTimestamp(),
    external_event_id: 'external-event-1',
    activity_id: 'activity-1',
    occurred_at: Timestamp.fromDate(new Date('2026-11-09T12:00:00Z')),
    import_batch_id: 'asertiva-batch-1'
  }));
  await assertSucceeds(updateDoc(batchRef, {
    status: 'completed',
    imported_count: 1,
    already_imported_count: 0,
    rejected_count: 0,
    xp_total: 25,
    completed_at: serverTimestamp()
  }));

  const student = await getDoc(doc(admin, 'users', 'student-1'));
  assert.equal(student.data().xp_total, 35);
  const event = await getDoc(eventRef);
  assert.equal(event.data().occurred_at.toDate().toISOString(), '2026-11-09T12:00:00.000Z');
});

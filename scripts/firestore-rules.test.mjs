import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, test } from 'node:test';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds
} from '@firebase/rules-unit-testing';
import {
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where
} from 'firebase/firestore';

const projectId = 'demo-kairos-phase1';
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
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'users', 'admin-1'), {
      role: 'admin',
      is_active: true,
      xp_total: 0
    });
    await setDoc(doc(db, 'users', 'teacher-1'), {
      role: 'docente',
      is_active: true,
      xp_total: 0
    });
    await setDoc(doc(db, 'users', 'teacher-2'), {
      role: 'docente',
      is_active: true,
      xp_total: 0
    });
    await setDoc(doc(db, 'users', 'student-1'), {
      role: 'estudiante',
      is_active: true,
      xp_total: 100
    });
    await setDoc(doc(db, 'users', 'student-2'), {
      role: 'estudiante',
      is_active: true,
      xp_total: 50
    });
    await setDoc(doc(db, 'system_settings', 'course_access'), {
      enabled: true
    });
    await setDoc(doc(db, 'worlds', 'world-1'), {
      name: 'World 1',
      category: 'educativo',
      is_active: true
    });
    await setDoc(doc(db, 'courses', 'course-1'), {
      name: 'Course 1',
      world_id: 'world-1',
      docente_id: 'teacher-1',
      is_active: true
    });
    await setDoc(doc(db, 'course_memberships', 'student-1', 'courses', 'course-1'), {
      user_id: 'student-1',
      course_id: 'course-1',
      is_active: true
    });
  });
});

after(async () => {
  await environment?.cleanup();
});

test('unauthenticated users can read worlds for registration but cannot read or write protected collections', async () => {
  const anonDb = environment.unauthenticatedContext().firestore();

  await assertSucceeds(getDoc(doc(anonDb, 'worlds', 'world-1')));
  await assertFails(getDoc(doc(anonDb, 'users', 'student-1')));
  await assertFails(getDoc(doc(anonDb, 'courses', 'course-1')));
  await assertFails(getDoc(doc(anonDb, 'unknown_collection', 'doc-1')));
  await assertFails(setDoc(doc(anonDb, 'unknown_collection', 'doc-1'), { a: 1 }));
});

test('users collection protects role, xp_total, and profile creation while allowing safe self-updates', async () => {
  const studentDb = environment.authenticatedContext('student-1').firestore();
  const adminDb = environment.authenticatedContext('admin-1').firestore();

  // Direct profile creation is blocked (must go through manageAccess)
  await assertFails(
    setDoc(doc(studentDb, 'users', 'student-1'), {
      role: 'estudiante',
      xp_total: 0
    })
  );

  // Student can update safe profile fields
  await assertSucceeds(
    updateDoc(doc(studentDb, 'users', 'student-1'), {
      name: 'Nuevo Nombre',
      guardian_nickname: 'Fenix',
      updated_at: serverTimestamp()
    })
  );

  // Student cannot tamper with xp_total or role
  await assertFails(
    updateDoc(doc(studentDb, 'users', 'student-1'), {
      xp_total: 9999
    })
  );
  await assertFails(
    updateDoc(doc(studentDb, 'users', 'student-1'), {
      role: 'admin'
    })
  );

  // Admin can update non-XP fields, but cannot directly tamper with xp_total
  await assertSucceeds(
    updateDoc(doc(adminDb, 'users', 'student-1'), {
      is_active: false,
      updated_at: serverTimestamp()
    })
  );
  await assertFails(
    updateDoc(doc(adminDb, 'users', 'student-1'), {
      xp_total: 5000
    })
  );
});

test('Custom Claims role works without relying on users/{uid} lookup', async () => {
  const claimsAdminDb = environment
    .authenticatedContext('claims-admin', { role: 'admin' })
    .firestore();

  await assertSucceeds(
    setDoc(doc(claimsAdminDb, 'worlds', 'world-claims'), {
      name: 'Claims World',
      category: 'emprendimiento',
      is_active: true
    })
  );
});

test('TV panel settings remain private to course manager and validate payload', async () => {
  const teacher1Db = environment.authenticatedContext('teacher-1').firestore();
  const teacher2Db = environment.authenticatedContext('teacher-2').firestore();
  const studentDb = environment.authenticatedContext('student-1').firestore();

  const validPayload = {
    course_id: 'course-1',
    privacy_mode: 'first_initial',
    visible_sections: {
      teams: true,
      ranking: true,
      activity: false,
      challenges: false,
      qr: true
    },
    updated_by: 'teacher-1',
    updated_at: serverTimestamp()
  };

  await assertFails(setDoc(doc(teacher2Db, 'courses', 'course-1', 'tv_panel_settings', 'display'), validPayload));
  await assertFails(setDoc(doc(studentDb, 'courses', 'course-1', 'tv_panel_settings', 'display'), validPayload));
  await assertSucceeds(setDoc(doc(teacher1Db, 'courses', 'course-1', 'tv_panel_settings', 'display'), validPayload));

  await assertSucceeds(getDoc(doc(teacher1Db, 'courses', 'course-1', 'tv_panel_settings', 'display')));
  await assertFails(getDoc(doc(studentDb, 'courses', 'course-1', 'tv_panel_settings', 'display')));

  // Invalid: all sections disabled
  await assertFails(
    setDoc(doc(teacher1Db, 'courses', 'course-1', 'tv_panel_settings', 'display'), {
      ...validPayload,
      visible_sections: {
        teams: false,
        ranking: false,
        activity: false,
        challenges: false,
        qr: false
      }
    })
  );
});

test('course academic content and notifications enforce teacher/owner permissions', async () => {
  const teacher1Db = environment.authenticatedContext('teacher-1').firestore();
  const teacher2Db = environment.authenticatedContext('teacher-2').firestore();
  const student1Db = environment.authenticatedContext('student-1').firestore();
  const student2Db = environment.authenticatedContext('student-2').firestore();

  // Teacher 1 manages course-1 stages/missions/tasks/daily_missions/class_sessions
  await assertSucceeds(
    setDoc(doc(teacher1Db, 'stages', 'stage-1'), {
      course_id: 'course-1',
      title: 'Stage 1'
    })
  );
  await assertFails(
    setDoc(doc(teacher2Db, 'stages', 'stage-2'), {
      course_id: 'course-1',
      title: 'Unauthorized Stage'
    })
  );
  await assertSucceeds(
    setDoc(doc(teacher1Db, 'missions', 'mission-1'), {
      course_id: 'course-1',
      title: 'Mission 1'
    })
  );
  await assertSucceeds(
    setDoc(doc(teacher1Db, 'tasks', 'task-1'), {
      mission_id: 'mission-1',
      title: 'Task 1'
    })
  );
  await assertSucceeds(
    setDoc(doc(teacher1Db, 'daily_missions', 'dm-1'), {
      course_id: 'course-1',
      title: 'Daily 1'
    })
  );
  await assertSucceeds(
    setDoc(doc(teacher1Db, 'class_sessions', 'sess-1'), {
      course_id: 'course-1',
      title: 'Class 1'
    })
  );

  // Enrolled student-1 can read course content and active course roster, non-enrolled student-2 cannot
  await assertSucceeds(getDoc(doc(student1Db, 'courses', 'course-1')));
  await assertFails(getDoc(doc(student2Db, 'courses', 'course-1')));
  await assertSucceeds(
    getDocs(
      query(
        collectionGroup(student1Db, 'courses'),
        where('course_id', '==', 'course-1'),
        where('is_active', '==', true)
      )
    )
  );
  await assertFails(
    getDocs(
      query(
        collectionGroup(student2Db, 'courses'),
        where('course_id', '==', 'course-1'),
        where('is_active', '==', true)
      )
    )
  );
  await assertSucceeds(getDoc(doc(student1Db, 'stages', 'stage-1')));
  await assertFails(getDoc(doc(student2Db, 'stages', 'stage-1')));

  // Notifications: teacher creates, owner marks read, other student cannot read
  await assertSucceeds(
    setDoc(doc(teacher1Db, 'notifications', 'notif-1'), {
      user_id: 'student-1',
      message: 'Hola',
      read: false
    })
  );
  await assertSucceeds(getDoc(doc(student1Db, 'notifications', 'notif-1')));
  await assertFails(getDoc(doc(student2Db, 'notifications', 'notif-1')));
  await assertSucceeds(
    updateDoc(doc(student1Db, 'notifications', 'notif-1'), {
      read: true,
      read_at: serverTimestamp()
    })
  );
  await assertFails(
    updateDoc(doc(student1Db, 'notifications', 'notif-1'), {
      message: 'Tampered'
    })
  );
});

test('read privacy is preserved for invitations, audits, import batches, justifications, and attendance', async () => {
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, 'invitations', 'inv-1'), {
      email: 'invited@example.test',
      role: 'estudiante',
      status: 'pending',
      created_by: 'teacher-1'
    });
    await setDoc(doc(db, 'student_association_audit', 'audit-1'), {
      user_id: 'student-1'
    });
    await setDoc(doc(db, 'xp_import_batches', 'batch-1'), {
      source: 'asertiva'
    });
    await setDoc(doc(db, 'absence_justifications', 'just-1'), {
      student_id: 'student-1',
      course_id: 'course-1'
    });
    await setDoc(doc(db, 'attendance_adjustments', 'adj-1'), {
      student_id: 'student-1',
      course_id: 'course-1'
    });
  });

  const adminDb = environment.authenticatedContext('admin-1').firestore();
  const teacher1Db = environment.authenticatedContext('teacher-1').firestore();
  const student1Db = environment.authenticatedContext('student-1').firestore();
  const student2Db = environment.authenticatedContext('student-2').firestore();
  const invitedDb = environment
    .authenticatedContext('new-user', { email: 'invited@example.test' })
    .firestore();

  // Invitations
  await assertSucceeds(getDoc(doc(adminDb, 'invitations', 'inv-1')));
  await assertSucceeds(getDoc(doc(teacher1Db, 'invitations', 'inv-1')));
  await assertSucceeds(getDoc(doc(invitedDb, 'invitations', 'inv-1')));
  await assertFails(getDoc(doc(student2Db, 'invitations', 'inv-1')));

  // Admin-only audit & import batches
  await assertSucceeds(getDoc(doc(adminDb, 'student_association_audit', 'audit-1')));
  await assertFails(getDoc(doc(teacher1Db, 'student_association_audit', 'audit-1')));
  await assertFails(getDoc(doc(student1Db, 'student_association_audit', 'audit-1')));

  await assertSucceeds(getDoc(doc(adminDb, 'xp_import_batches', 'batch-1')));
  await assertFails(getDoc(doc(teacher1Db, 'xp_import_batches', 'batch-1')));

  // Justifications: owner + course teacher + admin
  await assertSucceeds(getDoc(doc(student1Db, 'absence_justifications', 'just-1')));
  await assertSucceeds(getDoc(doc(teacher1Db, 'absence_justifications', 'just-1')));
  await assertFails(getDoc(doc(student2Db, 'absence_justifications', 'just-1')));

  // Attendance adjustments: course teacher + admin only
  await assertSucceeds(getDoc(doc(teacher1Db, 'attendance_adjustments', 'adj-1')));
  await assertFails(getDoc(doc(student1Db, 'attendance_adjustments', 'adj-1')));
});

test('direct client writes are blocked on all Cloud-Function-managed collections', async () => {
  const adminDb = environment.authenticatedContext('admin-1').firestore();
  const studentDb = environment.authenticatedContext('student-1').firestore();

  const cfManagedPaths = [
    ['invitations', 'inv-new'],
    ['student_association_audit', 'audit-new'],
    ['course_memberships', 'student-1', 'courses', 'course-1'],
    ['enrollments', 'student-1_course-1'],
    ['worlds', 'world-1', 'members', 'student-1'],
    ['syndicates', 'syn-1'],
    ['syndicate_members', 'syn-1_student-1'],
    ['course_team_memberships', 'student-1', 'course_teams', 'course-1'],
    ['team_membership_requests', 'student-1', 'course_requests', 'course-1'],
    ['gaming_plugin_catalog', 'competitive-audit'],
    ['courses', 'course-1', 'gaming_plugins', 'competitive-audit'],
    ['gaming_plugin_instances', 'inst-1'],
    ['gaming_plugin_instances', 'inst-1', 'participants', 'syn-1'],
    ['gaming_plugin_instances', 'inst-1', 'participants', 'syn-1', 'rewards', 'syn-1'],
    ['user_streaks', 'student-1_course-1'],
    ['absence_justifications', 'just-new'],
    ['progress', 'prog-1'],
    ['daily_mission_completions', 'dmc-1'],
    ['attendance_records', 'att-1'],
    ['attendance_adjustments', 'adj-new'],
    ['soft_skills_xp', 'ss-1'],
    ['soft_skills_log', 'log-1'],
    ['course_xp_ledger', 'ledger-1'],
    ['xp_import_batches', 'batch-new'],
    ['xp_import_batches', 'batch-new', 'rows', 'row-1'],
    ['user_badges', 'ub-1']
  ];

  for (const segments of cfManagedPaths) {
    await assertFails(setDoc(doc(adminDb, ...segments), { test: true }));
    await assertFails(setDoc(doc(studentDb, ...segments), { test: true }));
  }

  // Also verify update/delete blocked on existing CF-managed doc
  await assertFails(
    updateDoc(doc(adminDb, 'course_memberships', 'student-1', 'courses', 'course-1'), {
      is_active: false
    })
  );
  await assertFails(
    deleteDoc(doc(adminDb, 'course_memberships', 'student-1', 'courses', 'course-1'))
  );
});

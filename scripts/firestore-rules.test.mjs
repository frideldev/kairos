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

test('allows initial self-membership only when the atomic profile has matching world and role', async () => {
  const firestore = environment.authenticatedContext('student-1').firestore();
  const batch = writeBatch(firestore);
  batch.set(doc(firestore, 'users', 'student-1'), profile('student-1'));
  batch.set(
    doc(firestore, 'worlds', 'world-1', 'members', 'student-1'),
    membership('student-1')
  );
  await assertSucceeds(batch.commit());

  const teacherFirestore = environment.authenticatedContext('teacher-1').firestore();
  const pendingTeacher = writeBatch(teacherFirestore);
  pendingTeacher.set(
    doc(teacherFirestore, 'users', 'teacher-1'),
    profile('teacher-1', 'world-1', 'docente', false)
  );
  pendingTeacher.set(
    doc(teacherFirestore, 'worlds', 'world-1', 'members', 'teacher-1'),
    membership('teacher-1', 'world-1', 'docente', false)
  );
  await assertSucceeds(pendingTeacher.commit());

  const mismatched = writeBatch(firestore);
  mismatched.set(doc(firestore, 'users', 'student-2'), profile('student-2'));
  mismatched.set(
    doc(firestore, 'worlds', 'world-1', 'members', 'student-2'),
    membership('student-2', 'world-1', 'docente')
  );
  await assertFails(mismatched.commit());
});

test('allows an older client to create its profile without a membership during rollout', async () => {
  const firestore = environment.authenticatedContext('legacy-student').firestore();
  await assertSucceeds(setDoc(
    doc(firestore, 'users', 'legacy-student'),
    profile('legacy-student')
  ));
  await assertSucceeds(setDoc(doc(firestore, 'enrollments', 'legacy-enrollment'), {
    user_id: 'legacy-student',
    course_id: 'course-1',
    is_active: true
  }));
});

test('prevents anonymous profiles, self-assigned admin roles, and additional self-granted memberships', async () => {
  const anonymous = environment.unauthenticatedContext().firestore();
  await assertFails(setDoc(doc(anonymous, 'users', 'anonymous-1'), profile('anonymous-1')));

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
  await assertSucceeds(updateDoc(doc(admin, ...memberPath), { is_active: false }));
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
  const timestamp = serverTimestamp();

  await assertSucceeds(runTransaction(admin, async transaction => {
      const [userSnapshot, previousMember] = await Promise.all([
        transaction.get(userRef),
        transaction.get(previousMemberRef)
      ]);
      transaction.update(userRef, { world_id: 'world-2' });
      transaction.update(previousMemberRef, {
        is_active: false,
        updated_at: timestamp
      });
      transaction.set(nextMemberRef, {
        ...membership('student-1', 'world-2'),
        created_at: timestamp,
        updated_at: timestamp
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
  await assertSucceeds(runTransaction(admin, async transaction => {
    const [worldSnapshot, memberSnapshot] = await Promise.all([
      transaction.get(worldRef),
      transaction.get(memberRef)
    ]);
    assert.equal(worldSnapshot.data().is_active, true);
    assert.equal(memberSnapshot.exists(), false);
    transaction.set(memberRef, membership('student-1', 'world-2'));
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
    collection(enrolled, 'tasks'),
    where('mission_id', '==', 'mission-1')
  )));
  await assertSucceeds(getDoc(doc(enrolled, 'daily_missions', 'daily-mission-1')));
  await assertSucceeds(getDoc(doc(enrolled, 'class_sessions', 'class-session-1')));
  await assertSucceeds(getDoc(doc(teacher, 'courses', 'course-1')));
  await assertFails(getDoc(doc(unassigned, 'courses', 'course-1')));
  await assertFails(getDoc(doc(unassigned, 'missions', 'mission-1')));
  await assertFails(getDoc(doc(unassigned, 'tasks', 'task-1')));
  await assertFails(getDocs(collection(unassigned, 'courses')));
  await assertFails(getDoc(doc(unassigned, 'daily_missions', 'daily-mission-1')));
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
  await assertSucceeds(updateDoc(
    doc(admin, 'course_memberships', 'enrolled-student', 'courses', 'course-1'),
    { is_active: false }
  ));
  await assertFails(getDoc(doc(enrolled, 'courses', 'course-1')));
});

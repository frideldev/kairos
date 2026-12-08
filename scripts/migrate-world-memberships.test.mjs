import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildWorldMembershipMigrationPlan,
  readCourseMemberships,
  readMemberships
} from './migrate-world-memberships.mjs';

function createCollectionGroupDb(groups) {
  return {
    collectionGroup(name) {
      return {
        orderBy() {
          return {
            limit() {
              return {
                async get() {
                  const docs = groups[name] ?? [];
                  return {
                    docs,
                    size: docs.length
                  };
                }
              };
            }
          };
        }
      };
    }
  };
}

function createMembershipDocument(id, path, data) {
  const segments = path.split('/');
  const userRef = {
    id: segments.at(-3),
    parent: { id: segments.at(-4) }
  };
  return {
    id,
    ref: {
      parent: {
        parent: userRef
      }
    },
    data: () => data
  };
}

test('plans explicit world categories and preserves legacy user identity and activity', () => {
  const plan = buildWorldMembershipMigrationPlan({
    worlds: [
      { id: 'world-1', name: 'World 1' },
      { id: 'world-2', category: 'emprendimiento' }
    ],
    users: [
      {
        id: 'student-1',
        role: 'estudiante',
        world_id: 'world-1',
        is_active: true,
        xp_total: 125
      },
      {
        id: 'teacher-1',
        role: 'docente',
        world_id: 'world-2',
        is_active: false
      },
      { id: 'admin-1', role: 'admin', world_id: 'world-1' },
      { id: 'unassigned-1', role: 'estudiante', world_id: null }
    ],
    memberships: [],
    categoryAssignments: { 'world-1': 'educativo' }
  });

  assert.deepEqual(plan.worldCategoryUpdates, [
    { world_id: 'world-1', category: 'educativo' }
  ]);
  assert.deepEqual(plan.membershipCreates, [
    {
      user_id: 'student-1',
      world_id: 'world-1',
      role: 'estudiante',
      is_active: true
    },
    {
      user_id: 'teacher-1',
      world_id: 'world-2',
      role: 'docente',
      is_active: false
    }
  ]);
  assert.equal(plan.skippedUsers, 2);
  assert.deepEqual(plan.conflicts, []);
});

test('does not infer a missing world category or migrate its memberships', () => {
  const plan = buildWorldMembershipMigrationPlan({
    worlds: [{ id: 'world-1' }],
    users: [{ id: 'student-1', role: 'estudiante', world_id: 'world-1' }],
    memberships: [],
    categoryAssignments: {}
  });

  assert.deepEqual(plan.worldCategoryUpdates, []);
  assert.deepEqual(plan.membershipCreates, []);
  assert.equal(plan.conflicts.length, 1);
  assert.match(plan.conflicts[0], /Falta clasificación explícita/);
});

test('is idempotent for matching memberships and blocks conflicting records', () => {
  const input = {
    worlds: [{ id: 'world-1', category: 'educativo' }],
    users: [{ id: 'student-1', role: 'estudiante', world_id: 'world-1', is_active: true }],
    categoryAssignments: {}
  };
  const matching = buildWorldMembershipMigrationPlan({
    ...input,
    memberships: [{
      user_id: 'student-1',
      world_id: 'world-1',
      role: 'estudiante',
      is_active: true
    }]
  });
  assert.deepEqual(matching.membershipCreates, []);
  assert.deepEqual(matching.conflicts, []);

  const conflicting = buildWorldMembershipMigrationPlan({
    ...input,
    memberships: [{
      user_id: 'student-1',
      world_id: 'world-1',
      role: 'docente',
      is_active: true
    }]
  });
  assert.deepEqual(conflicting.membershipCreates, []);
  assert.match(conflicting.conflicts[0], /La membresía existente no coincide/);

  const mismatchedDocumentPath = buildWorldMembershipMigrationPlan({
    ...input,
    memberships: [{
      user_id: 'different-user',
      world_id: 'world-1',
      path_user_id: 'student-1',
      path_world_id: 'world-1',
      role: 'estudiante',
      is_active: true
    }]
  });
  assert.deepEqual(mismatchedDocumentPath.membershipCreates, []);
  assert.match(mismatchedDocumentPath.conflicts[0], /La membresía existente no coincide/);
});

test('preserves explicitly approved inactive world memberships without changing them', () => {
  const plan = buildWorldMembershipMigrationPlan({
    worlds: [{ id: 'world-1', category: 'educativo' }],
    users: [{
      id: 'student-1',
      role: 'estudiante',
      world_id: 'world-1',
      is_active: true
    }],
    memberships: [{
      user_id: 'student-1',
      world_id: 'world-1',
      role: 'estudiante',
      is_active: false
    }],
    categoryAssignments: {},
    preserveInactiveMemberships: [{
      user_id: 'student-1',
      world_id: 'world-1'
    }]
  });

  assert.deepEqual(plan.membershipCreates, []);
  assert.deepEqual(plan.courseMembershipCreates, []);
  assert.deepEqual(plan.preservedInactiveMemberships, [{
    user_id: 'student-1',
    world_id: 'world-1'
  }]);
  assert.deepEqual(plan.conflicts, []);
});

test('blocks active legacy enrollments for explicitly preserved inactive world memberships', () => {
  const plan = buildWorldMembershipMigrationPlan({
    worlds: [{ id: 'world-1', category: 'educativo' }],
    users: [{
      id: 'student-1',
      role: 'estudiante',
      world_id: 'world-1',
      is_active: true
    }],
    memberships: [{
      user_id: 'student-1',
      world_id: 'world-1',
      role: 'estudiante',
      is_active: false
    }],
    courses: [{ id: 'course-1', world_id: 'world-1' }],
    enrollments: [{
      id: 'enrollment-1',
      user_id: 'student-1',
      course_id: 'course-1',
      is_active: true
    }],
    categoryAssignments: {},
    preserveInactiveMemberships: [{
      user_id: 'student-1',
      world_id: 'world-1'
    }]
  });

  assert.deepEqual(plan.courseMembershipCreates, []);
  assert.equal(plan.conflicts.length, 1);
  assert.match(plan.conflicts[0], /contradice una membresía de mundo preservada inactiva/);
});

test('rejects inactive-membership exceptions that do not match an existing inactive record', () => {
  const plan = buildWorldMembershipMigrationPlan({
    worlds: [{ id: 'world-1', category: 'educativo' }],
    users: [{
      id: 'student-1',
      role: 'estudiante',
      world_id: 'world-1',
      is_active: true
    }],
    memberships: [{
      user_id: 'student-1',
      world_id: 'world-1',
      role: 'estudiante',
      is_active: true
    }],
    categoryAssignments: {},
    preserveInactiveMemberships: [{
      user_id: 'student-1',
      world_id: 'world-1'
    }]
  });

  assert.equal(plan.conflicts.length, 1);
  assert.match(plan.conflicts[0], /excepción no corresponde a una membresía inactiva válida/);
});

test('rejects unknown worlds, invalid categories and category changes', () => {
  const plan = buildWorldMembershipMigrationPlan({
    worlds: [
      { id: 'world-1', category: 'educativo' },
      { id: 'world-2' }
    ],
    users: [
      { id: 'student-1', role: 'estudiante', world_id: 'missing-world' }
    ],
    memberships: [],
    categoryAssignments: {
      'world-1': 'emprendimiento',
      'world-2': 'unknown',
      'missing-world': 'educativo'
    }
  });

  assert.equal(plan.worldCategoryUpdates.length, 0);
  assert.equal(plan.membershipCreates.length, 0);
  assert.equal(plan.conflicts.length, 5);
});

test('plans active course memberships without changing legacy enrollment history', () => {
  const plan = buildWorldMembershipMigrationPlan({
    worlds: [{ id: 'world-1', category: 'educativo' }],
    users: [{ id: 'student-1', role: 'estudiante', world_id: 'world-1' }],
    memberships: [],
    courses: [{ id: 'course-1', world_id: 'world-1' }],
    enrollments: [
      {
        id: 'legacy-enrollment-1',
        user_id: 'student-1',
        course_id: 'course-1',
        is_active: true,
        enrolled_at: { seconds: 100 }
      },
      {
        id: 'legacy-enrollment-duplicate',
        user_id: 'student-1',
        course_id: 'course-1',
        is_active: true,
        enrolled_at: { seconds: 120 }
      },
      {
        id: 'inactive-enrollment',
        user_id: 'student-1',
        course_id: 'inactive-course',
        is_active: false
      }
    ],
    courseMemberships: [],
    categoryAssignments: {}
  });

  assert.deepEqual(plan.courseMembershipCreates, [{
    user_id: 'student-1',
    course_id: 'course-1',
    is_active: true,
    enrolled_at: { seconds: 100 }
  }]);
  assert.deepEqual(plan.conflicts, []);
});

test('blocks course access migration for active orphan enrollments and mismatched canonical memberships', () => {
  const plan = buildWorldMembershipMigrationPlan({
    worlds: [{ id: 'world-1', category: 'educativo' }],
    users: [{ id: 'student-1', role: 'estudiante', world_id: 'world-1' }],
    memberships: [],
    courses: [{ id: 'course-1', world_id: 'world-1' }],
    enrollments: [
      {
        id: 'orphan-enrollment',
        user_id: 'missing-user',
        course_id: 'course-1',
        is_active: true
      },
      {
        id: 'known-enrollment',
        user_id: 'student-1',
        course_id: 'course-1',
        is_active: true
      }
    ],
    courseMemberships: [{
      path_user_id: 'student-1',
      path_course_id: 'course-1',
      user_id: 'student-1',
      course_id: 'course-1',
      is_active: false
    }],
    categoryAssignments: {}
  });

  assert.deepEqual(plan.courseMembershipCreates, []);
  assert.equal(plan.conflicts.length, 2);
  assert.match(plan.conflicts[0], /incompleta o huérfana/);
  assert.match(plan.conflicts[1], /La matrícula existente no coincide/);
});

test('blocks active canonical course memberships that have no active legacy enrollment', () => {
  const plan = buildWorldMembershipMigrationPlan({
    worlds: [{ id: 'world-1', category: 'educativo' }],
    users: [{ id: 'student-1', role: 'estudiante', world_id: 'world-1' }],
    memberships: [],
    courses: [{ id: 'course-1', world_id: 'world-1' }],
    enrollments: [],
    courseMemberships: [{
      path_user_id: 'student-1',
      path_course_id: 'course-1',
      user_id: 'student-1',
      course_id: 'course-1',
      is_active: true
    }],
    categoryAssignments: {}
  });

  assert.deepEqual(plan.courseMembershipCreates, []);
  assert.equal(plan.conflicts.length, 1);
  assert.match(plan.conflicts[0], /no tiene una matrícula legada activa/);
});

test('reads world and canonical course memberships from their intended collection groups', async () => {
  const db = createCollectionGroupDb({
    members: [
      createMembershipDocument('student-1', 'worlds/world-1/members/student-1', {
        user_id: 'student-1',
        world_id: 'world-1',
        role: 'estudiante',
        is_active: true
      })
    ],
    courses: [
      createMembershipDocument('course-1', 'course_memberships/student-1/courses/course-1', {
        user_id: 'student-1',
        course_id: 'course-1',
        is_active: true
      })
    ]
  });

  assert.deepEqual(await readMemberships(db), [{
    user_id: 'student-1',
    world_id: 'world-1',
    role: 'estudiante',
    is_active: true,
    path_user_id: 'student-1',
    path_world_id: 'world-1'
  }]);
  assert.deepEqual(await readCourseMemberships(db), [{
    user_id: 'student-1',
    course_id: 'course-1',
    is_active: true,
    path_user_id: 'student-1',
    path_course_id: 'course-1'
  }]);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildCourseTeamMigrationPlan } from './migrate-course-team-memberships.mjs';

function fixtures(overrides = {}) {
  return {
    users: [{
      id: 'student-1',
      role: 'estudiante',
      is_active: true,
      syndicate_id: 'team-1'
    }],
    teams: [{
      id: 'team-1',
      course_id: 'course-1',
      is_active: true,
      max_members: 5,
      member_count: 7,
      total_xp: 900
    }],
    courses: [{ id: 'course-1', modules: { teams: false } }],
    courseMemberships: [{
      path_user_id: 'student-1',
      path_course_id: 'course-1',
      user_id: 'student-1',
      course_id: 'course-1',
      is_active: true
    }],
    teamMemberships: [],
    ...overrides
  };
}

test('plans course-scoped legacy memberships and preserves Team XP', () => {
  const plan = buildCourseTeamMigrationPlan(fixtures());

  assert.deepEqual(plan.assignments, [{
    user_id: 'student-1',
    course_id: 'course-1',
    syndicate_id: 'team-1'
  }]);
  assert.deepEqual(plan.teamMemberCounts, [{
    team_id: 'team-1',
    course_id: 'course-1',
    member_count: 1,
    previous_member_count: 7
  }]);
  assert.deepEqual(plan.preservedTeamXP, [{ team_id: 'team-1', total_xp: 900 }]);
  assert.deepEqual(plan.conflicts, []);
});

test('keeps already reconciled memberships and supports a second course Team', () => {
  const input = fixtures({
    users: [
      { id: 'student-1', role: 'estudiante', is_active: true, syndicate_id: 'team-1' },
      { id: 'student-2', role: 'estudiante', is_active: true, syndicate_id: null }
    ],
    teams: [
      { id: 'team-1', course_id: 'course-1', is_active: true, max_members: 5, total_xp: 900 },
      { id: 'team-2', course_id: 'course-2', is_active: true, max_members: 5, total_xp: 20 }
    ],
    courses: [
      { id: 'course-1', modules: { teams: false } },
      { id: 'course-2', modules: { teams: false } }
    ],
    courseMemberships: [
      { path_user_id: 'student-1', path_course_id: 'course-1', user_id: 'student-1', course_id: 'course-1', is_active: true },
      { path_user_id: 'student-1', path_course_id: 'course-2', user_id: 'student-1', course_id: 'course-2', is_active: true }
    ],
    teamMemberships: [{
      path_user_id: 'student-1',
      path_course_id: 'course-2',
      user_id: 'student-1',
      course_id: 'course-2',
      syndicate_id: 'team-2',
      is_active: true
    }]
  });

  const plan = buildCourseTeamMigrationPlan(input);

  assert.equal(plan.assignments.length, 1);
  assert.deepEqual(plan.conflicts, []);
  assert.equal(plan.teamMemberCounts.find(team => team.team_id === 'team-2').member_count, 1);
});

test('blocks un-enrolled students from migration', () => {
  const plan = buildCourseTeamMigrationPlan(fixtures({
    courseMemberships: []
  }));

  assert.equal(plan.assignments.length, 0);
  assert.equal(plan.conflicts.length, 1);
});

test('blocks assignments that exceed the Team capacity', () => {
  const plan = buildCourseTeamMigrationPlan(fixtures({
    teams: [{
      id: 'team-1',
      course_id: 'course-1',
      is_active: true,
      max_members: 0,
      total_xp: 900
    }]
  }));

  assert.equal(plan.assignments.length, 1);
  assert.equal(plan.conflicts.length, 1);
});

test('blocks a legacy assignment that conflicts with an existing course membership', () => {
  const plan = buildCourseTeamMigrationPlan(fixtures({
    teams: [
      { id: 'team-1', course_id: 'course-1', is_active: true, max_members: 5, total_xp: 900 },
      { id: 'team-2', course_id: 'course-1', is_active: true, max_members: 5, total_xp: 20 }
    ],
    teamMemberships: [{
      path_user_id: 'student-1',
      path_course_id: 'course-1',
      user_id: 'student-1',
      course_id: 'course-1',
      syndicate_id: 'team-2',
      is_active: true
    }]
  }));

  assert.equal(plan.assignments.length, 0);
  assert.equal(plan.conflicts.length, 1);
});

test('does not migrate stale user references to missing Teams', () => {
  const plan = buildCourseTeamMigrationPlan(fixtures({
    teams: [],
    courses: []
  }));

  assert.equal(plan.assignments.length, 0);
  assert.equal(plan.conflicts.length, 1);
});

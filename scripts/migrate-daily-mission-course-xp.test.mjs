import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildDailyMissionCourseXPMigrationPlan } from './migrate-daily-mission-course-xp.mjs';

const timestamp = { toMillis: () => 1_798_000_000_000 };

function completion(overrides = {}) {
  return {
    id: 'completion-1',
    user_id: 'student-1',
    course_id: 'course-1',
    daily_mission_id: 'daily-1',
    approval_status: 'approved',
    xp_earned: 10,
    approved_by: 'teacher-1',
    approved_at: timestamp,
    ...overrides
  };
}

test('plans eligible historical completion using source timestamp and actor', () => {
  const plan = buildDailyMissionCourseXPMigrationPlan({
    completions: [completion()],
    existingEntries: []
  });

  assert.deepEqual(plan.entries, [{
    id: 'legacy_daily_completion-1',
    student_id: 'student-1',
    course_id: 'course-1',
    delta: 10,
    source_type: 'daily_mission',
    source_id: 'completion-1',
    actor_id: 'teacher-1',
    created_at: timestamp
  }]);
  assert.equal(plan.alreadyReconciled, 0);
  assert.deepEqual(plan.conflicts, []);
});

test('includes auto-approved completion and falls back to original completion timestamp', () => {
  const plan = buildDailyMissionCourseXPMigrationPlan({
    completions: [completion({
      approval_status: 'auto_approved',
      approved_by: undefined,
      approved_at: undefined,
      completed_at: timestamp
    })],
    existingEntries: []
  });

  assert.equal(plan.entries.length, 1);
  assert.equal(plan.entries[0].actor_id, 'student-1');
  assert.equal(plan.entries[0].created_at, timestamp);
});

test('does not re-add already reconciled source or deterministic event', () => {
  const plan = buildDailyMissionCourseXPMigrationPlan({
    completions: [
      completion({ id: 'completion-1' }),
      completion({ id: 'completion-2' })
    ],
    existingEntries: [
      {
        id: 'some_old_event',
        student_id: 'student-1',
        course_id: 'course-1',
        delta: 10,
        source_type: 'daily_mission',
        source_id: 'completion-1'
      },
      {
        id: 'legacy_daily_completion-2',
        student_id: 'student-1',
        course_id: 'course-1',
        delta: 10,
        source_type: 'daily_mission',
        source_id: 'completion-2'
      }
    ]
  });

  assert.equal(plan.entries.length, 0);
  assert.equal(plan.alreadyReconciled, 2);
});

test('blocks a represented source when its ledger attribution conflicts', () => {
  const plan = buildDailyMissionCourseXPMigrationPlan({
    completions: [completion()],
    existingEntries: [{
      id: 'existing-daily-event',
      student_id: 'student-1',
      course_id: 'course-1',
      delta: 9,
      source_type: 'daily_mission',
      source_id: 'completion-1'
    }]
  });

  assert.equal(plan.entries.length, 0);
  assert.equal(plan.alreadyReconciled, 0);
  assert.deepEqual(plan.conflicts, [
    'El evento existente de completion-1 tiene datos diferentes.'
  ]);
});

test('excludes pending, rejected, zero, negative, and fractional XP', () => {
  const plan = buildDailyMissionCourseXPMigrationPlan({
    completions: [
      completion({ id: 'pending', approval_status: 'pending_approval' }),
      completion({ id: 'rejected', approval_status: 'rejected' }),
      completion({ id: 'zero', xp_earned: 0 }),
      completion({ id: 'negative', xp_earned: -1 }),
      completion({ id: 'fractional', xp_earned: 1.5 })
    ],
    existingEntries: []
  });

  assert.equal(plan.entries.length, 0);
  assert.deepEqual(plan.excluded.map(item => item.reason), [
    'not-approved',
    'not-approved',
    'no-positive-xp',
    'no-positive-xp',
    'no-positive-xp'
  ]);
});

test('blocks eligible completions with missing attribution or timestamp', () => {
  const plan = buildDailyMissionCourseXPMigrationPlan({
    completions: [
      completion({ id: 'missing-course', course_id: '' }),
      completion({
        id: 'missing-date',
        approved_at: undefined,
        completed_at: undefined,
        created_at: undefined
      })
    ],
    existingEntries: []
  });

  assert.equal(plan.entries.length, 0);
  assert.equal(plan.conflicts.length, 2);
});

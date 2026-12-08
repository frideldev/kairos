import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildMissionTaskAudiencePlan } from './migrate-mission-task-audiences.mjs';

test('plans legacy missions and tasks while preserving complete assignments', () => {
  const plan = buildMissionTaskAudiencePlan({
    missions: [
      { id: 'legacy-mission', course_id: 'course-1' },
      { id: 'selected-mission', course_id: 'course-1', audience_type: 'selected', audience_ready: true }
    ],
    tasks: [
      { id: 'legacy-task', mission_id: 'legacy-mission' },
      {
        id: 'selected-task',
        mission_id: 'selected-mission',
        course_id: 'course-1',
        audience_type: 'selected',
        audience_ready: true
      }
    ]
  });

  assert.deepEqual(plan.missionUpdates, ['legacy-mission']);
  assert.deepEqual(plan.taskUpdates, [{
    id: 'legacy-task',
    course_id: 'course-1',
    migrateAudience: true
  }]);
  assert.deepEqual(plan.conflicts, []);
});

test('corrects task course attribution from its mission', () => {
  const plan = buildMissionTaskAudiencePlan({
    missions: [{ id: 'mission-1', course_id: 'course-1', audience_type: 'course', audience_ready: true }],
    tasks: [{
      id: 'task-1',
      mission_id: 'mission-1',
      course_id: 'stale-course',
      audience_type: 'inherit',
      audience_ready: true
    }]
  });

  assert.deepEqual(plan.taskUpdates, [{
    id: 'task-1',
    course_id: 'course-1',
    migrateAudience: false
  }]);
  assert.deepEqual(plan.conflicts, []);
});

test('blocks orphaned tasks and partially configured audiences', () => {
  const plan = buildMissionTaskAudiencePlan({
    missions: [{ id: 'mission-1', course_id: 'course-1', audience_type: 'course', audience_ready: true }],
    tasks: [
      { id: 'orphan', mission_id: 'missing-mission' },
      {
        id: 'partial',
        mission_id: 'mission-1',
        audience_type: 'selected',
        audience_ready: false
      }
    ]
  });

  assert.deepEqual(plan.taskUpdates, []);
  assert.deepEqual(plan.conflicts, [
    'La tarea orphan no tiene una misión válida.',
    'La tarea partial tiene una audiencia parcial o inválida.'
  ]);
});

test('preserves mission and task audiences while publication is in progress', () => {
  const plan = buildMissionTaskAudiencePlan({
    missions: [{
      id: 'publishing-mission',
      course_id: 'course-1',
      audience_type: 'selected',
      audience_ready: false,
      pending_student_ids: ['student-1']
    }],
    tasks: [{
      id: 'publishing-task',
      mission_id: 'publishing-mission',
      course_id: 'course-1',
      audience_type: 'inherit',
      audience_ready: false,
      pending_former_student_ids: ['former-student']
    }]
  });

  assert.deepEqual(plan.missionUpdates, []);
  assert.deepEqual(plan.taskUpdates, []);
  assert.deepEqual(plan.conflicts, []);
});

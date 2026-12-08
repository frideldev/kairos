import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildDailyMissionAudiencePlan } from './migrate-daily-mission-audiences.mjs';

test('plans legacy daily missions for the full course', () => {
  const plan = buildDailyMissionAudiencePlan([
    { id: 'legacy-1' },
    { id: 'selected-1', audience_type: 'selected', audience_ready: true }
  ]);

  assert.equal(plan.total, 2);
  assert.deepEqual(plan.updates, ['legacy-1']);
  assert.deepEqual(plan.conflicts, []);
});

test('blocks incomplete daily mission audience data', () => {
  const plan = buildDailyMissionAudiencePlan([
    { id: 'partial-type', audience_type: 'selected' },
    { id: 'pending-audience', audience_type: 'selected', audience_ready: false }
  ]);

  assert.deepEqual(plan.updates, []);
  assert.deepEqual(plan.conflicts, [
    'La misión partial-type tiene una audiencia parcial o inválida.',
    'La misión pending-audience tiene una audiencia parcial o inválida.'
  ]);
});

test('preserves audiences while their assignments are being published', () => {
  const plan = buildDailyMissionAudiencePlan([
    {
      id: 'publishing-selection',
      audience_type: 'selected',
      audience_ready: false,
      pending_student_ids: ['student-1']
    },
    { id: 'course-not-yet-published', audience_type: 'course', audience_ready: false }
  ]);

  assert.deepEqual(plan.updates, []);
  assert.deepEqual(plan.conflicts, []);
});

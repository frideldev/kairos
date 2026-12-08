import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as ts from 'typescript';

const source = await readFile(
  new URL('../shared/domain/course-streak.ts', import.meta.url),
  'utf8'
);
const javascript = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022
  }
}).outputText;
const courseStreak = await import(
  `data:text/javascript;base64,${Buffer.from(javascript).toString('base64')}`
);

const emptyStreak = {
  current_streak: 0,
  longest_streak: 0,
  last_streak_date: '',
  streak_shield_count: 0,
  shield_used_dates: [],
  milestones_reached: [],
  total_streak_days: 0,
  activity_log: []
};

test('starts a new course streak at one and records the trigger', () => {
  const result = courseStreak.applyCourseStreakActivity(
    emptyStreak,
    'qr',
    '2026-10-29',
    '2026-10-28',
    false
  );

  assert.equal(result.data.current_streak, 1);
  assert.equal(result.data.total_streak_days, 1);
  assert.deepEqual(result.data.activity_log[0].triggers, ['qr']);
  assert.deepEqual(result.newMilestones, []);
  assert.equal(result.changed, true);
});

test('is idempotent on the same day while merging distinct activity sources', () => {
  const first = courseStreak.applyCourseStreakActivity(
    emptyStreak,
    'daily_mission',
    '2026-10-29',
    '2026-10-28',
    false
  );
  const second = courseStreak.applyCourseStreakActivity(
    first.data,
    'qr',
    '2026-10-29',
    '2026-10-28',
    false
  );
  const duplicate = courseStreak.applyCourseStreakActivity(
    second.data,
    'qr',
    '2026-10-29',
    '2026-10-28',
    false
  );

  assert.equal(second.data.current_streak, 1);
  assert.equal(second.data.total_streak_days, 1);
  assert.deepEqual(second.data.activity_log[0].triggers, ['daily_mission', 'qr']);
  assert.equal(duplicate.changed, false);
  assert.equal(duplicate.data, second.data);
});

test('awards each streak milestone once', () => {
  const streak = {
    ...emptyStreak,
    current_streak: 6,
    longest_streak: 6,
    total_streak_days: 20,
    last_streak_date: '2026-10-28'
  };
  const result = courseStreak.applyCourseStreakActivity(
    streak,
    'mission_delivery',
    '2026-10-29',
    '2026-10-28',
    false
  );
  const repeated = courseStreak.applyCourseStreakActivity(
    result.data,
    'mission_delivery',
    '2026-10-29',
    '2026-10-28',
    false
  );

  assert.equal(result.data.current_streak, 7);
  assert.equal(result.data.total_streak_days, 21);
  assert.deepEqual(result.newMilestones, [7]);
  assert.deepEqual(repeated.newMilestones, []);
});

test('resets after a missed day unless a shield protects the course streak', () => {
  const streak = {
    ...emptyStreak,
    current_streak: 5,
    longest_streak: 5,
    total_streak_days: 12,
    last_streak_date: '2026-10-27'
  };
  const unprotected = courseStreak.applyCourseStreakActivity(
    streak,
    'qr',
    '2026-10-29',
    '2026-10-28',
    false
  );
  const protectedStreak = courseStreak.applyCourseStreakActivity(
    streak,
    'qr',
    '2026-10-29',
    '2026-10-28',
    true
  );

  assert.equal(unprotected.data.current_streak, 1);
  assert.equal(unprotected.data.longest_streak, 5);
  assert.equal(protectedStreak.data.current_streak, 6);
  assert.equal(protectedStreak.data.activity_log[0].shield_used, true);
});

test('addDaysToDateStr and isShieldActiveOnDate handle UTC date math accurately', () => {
  assert.equal(courseStreak.addDaysToDateStr('2026-02-28', 2), '2026-03-02');
  assert.equal(courseStreak.isShieldActiveOnDate('2026-03-02', '2026-03-01'), true);
  assert.equal(courseStreak.isShieldActiveOnDate('2026-03-02', '2026-03-02'), true);
  assert.equal(courseStreak.isShieldActiveOnDate('2026-03-01', '2026-03-02'), false);
});

test('applyJustifiedDayToStreak marks and clears justified flag on course activity log', () => {
  const marked = courseStreak.applyJustifiedDayToStreak(emptyStreak, '2026-10-29', true);
  assert.equal(marked.activity_log.length, 1);
  assert.equal(marked.activity_log[0].justified, true);

  const cleared = courseStreak.applyJustifiedDayToStreak(marked, '2026-10-29', false);
  assert.equal(cleared.activity_log[0].justified, false);
});

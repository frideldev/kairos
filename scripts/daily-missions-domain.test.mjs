import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as ts from 'typescript';

function transpile(source) {
  return ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ES2022,
      target: ts.ScriptTarget.ES2022
    }
  }).outputText;
}

const attendanceSource = await readFile(
  new URL('../shared/domain/attendance.ts', import.meta.url),
  'utf8'
);
const attendanceUrl = `data:text/javascript;base64,${Buffer.from(transpile(attendanceSource)).toString('base64')}`;

const missionsSource = (
  await readFile(new URL('../shared/domain/missions.ts', import.meta.url), 'utf8')
).replace('./attendance', attendanceUrl);
const missionsUrl = `data:text/javascript;base64,${Buffer.from(transpile(missionsSource)).toString('base64')}`;

const dailyMissionsSource = (
  await readFile(new URL('../shared/domain/daily-missions.ts', import.meta.url), 'utf8')
)
  .replace('./attendance', attendanceUrl)
  .replace('./missions', missionsUrl);
const dailyDomain = await import(
  `data:text/javascript;base64,${Buffer.from(transpile(dailyMissionsSource)).toString('base64')}`
);

test('evaluateDailyMissionSubmission credits streak and responsabilidad XP on matching today mission', () => {
  // 2026-05-15 15:00 UTC -> 11:00 America/La_Paz
  const nowMillis = Date.UTC(2026, 4, 15, 15, 0, 0);
  const result = dailyDomain.evaluateDailyMissionSubmission({
    nowMillis,
    missionDayDate: '2026-05-15',
    allowLateSubmission: false,
    requiresApproval: false,
    xpReward: 10,
    missionValueTag: 'responsabilidad',
    courseStreakValueId: 'responsabilidad',
    timeZone: 'America/La_Paz'
  });

  assert.equal(result.allowed, true);
  assert.equal(result.today, '2026-05-15');
  assert.equal(result.yesterday, '2026-05-14');
  assert.equal(result.isLate, false);
  assert.equal(result.isAutoApproved, true);
  assert.equal(result.xpReward, 10);
  assert.equal(result.contributesToStreak, true);
  assert.equal(result.responsabilidadXp, 5);
});

test('evaluateDailyMissionSubmission blocks late submission when allowLateSubmission is false', () => {
  const nowMillis = Date.UTC(2026, 4, 15, 15, 0, 0);
  const result = dailyDomain.evaluateDailyMissionSubmission({
    nowMillis,
    missionDayDate: '2026-05-14',
    allowLateSubmission: false,
    requiresApproval: true,
    xpReward: 10,
    missionValueTag: 'responsabilidad',
    courseStreakValueId: 'responsabilidad',
    timeZone: 'America/La_Paz'
  });

  assert.equal(result.allowed, false);
  assert.equal(result.isLate, true);
  assert.equal(result.contributesToStreak, false);
});

test('evaluateDailyMissionSubmission allows late submission when configured without immediate streak', () => {
  const nowMillis = Date.UTC(2026, 4, 15, 15, 0, 0);
  const result = dailyDomain.evaluateDailyMissionSubmission({
    nowMillis,
    missionDayDate: '2026-05-14',
    allowLateSubmission: true,
    requiresApproval: true,
    xpReward: 15,
    missionValueTag: 'responsabilidad',
    courseStreakValueId: 'responsabilidad',
    timeZone: 'America/La_Paz'
  });

  assert.equal(result.allowed, true);
  assert.equal(result.isLate, true);
  assert.equal(result.isAutoApproved, false);
  assert.equal(result.isConfiguredStreakValue, true);
  assert.equal(result.contributesToStreak, false);
  assert.equal(result.responsabilidadXp, 0);
});

test('canRetryDailyMissionCompletion enforces rejected-only and max 2 retries', () => {
  assert.deepEqual(
    dailyDomain.canRetryDailyMissionCompletion('rejected', 0),
    { allowed: true, nextRetryCount: 1 }
  );
  assert.deepEqual(
    dailyDomain.canRetryDailyMissionCompletion('rejected', 1),
    { allowed: true, nextRetryCount: 2 }
  );
  assert.equal(
    dailyDomain.canRetryDailyMissionCompletion('rejected', 2).allowed,
    false
  );
  assert.equal(
    dailyDomain.canRetryDailyMissionCompletion('approved', 0).allowed,
    false
  );
});

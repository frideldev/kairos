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
const missionsDomain = await import(
  `data:text/javascript;base64,${Buffer.from(transpile(missionsSource)).toString('base64')}`
);

test('evaluateMissionDelivery marks on-time delivery and maps to responsabilidad', () => {
  const deadline = Date.UTC(2026, 4, 15, 20, 0, 0);
  const result = missionsDomain.evaluateMissionDelivery({
    nowMillis: deadline - 60_000,
    missionEndMillis: deadline,
    timeZone: 'America/La_Paz'
  });

  assert.equal(result.isOnTime, true);
  assert.equal(result.responsabilidadXp, 5);
  assert.equal(result.thermometerSkillType, 'responsabilidad');
  assert.equal(result.deliveryDate, '2026-05-15');
  assert.equal(result.previousDate, '2026-05-14');
});

test('evaluateMissionDelivery marks late delivery with 0 responsabilidad XP and handles UTC rollover', () => {
  // 2026-05-16 01:00 UTC is 2026-05-15 21:00 in America/La_Paz
  const nowMillis = Date.UTC(2026, 4, 16, 1, 0, 0);
  const result = missionsDomain.evaluateMissionDelivery({
    nowMillis,
    missionEndMillis: nowMillis - 1000,
    timeZone: 'America/La_Paz'
  });

  assert.equal(result.isOnTime, false);
  assert.equal(result.responsabilidadXp, 0);
  assert.equal(result.deliveryDate, '2026-05-15');
});

test('calculateTaskXpReward and calculateMissionBonusXp validate XP bounds', () => {
  assert.deepEqual(
    missionsDomain.calculateTaskXpReward({ taskXpValue: 25, isOnTime: true }),
    {
      taskXp: 25,
      responsabilidadXp: 5,
      thermometerSkillType: 'responsabilidad'
    }
  );
  assert.throws(() =>
    missionsDomain.calculateTaskXpReward({ taskXpValue: -1, isOnTime: true })
  );

  assert.deepEqual(
    missionsDomain.calculateMissionBonusXp({ missionXpReward: 100 }),
    { missionXp: 100 }
  );
  assert.deepEqual(
    missionsDomain.calculateMissionBonusXp({ missionXpReward: 100, customXp: 75 }),
    { missionXp: 75 }
  );
  assert.throws(() =>
    missionsDomain.calculateMissionBonusXp({ missionXpReward: 0 })
  );
  assert.throws(() =>
    missionsDomain.calculateMissionBonusXp({ missionXpReward: 100, customXp: 99999 })
  );
});

test('mapMissionEventToThermometerSkill maps mission events to responsabilidad', () => {
  assert.equal(missionsDomain.mapMissionEventToThermometerSkill('task_delivery'), 'responsabilidad');
  assert.equal(missionsDomain.mapMissionEventToThermometerSkill('task_approval'), 'responsabilidad');
  assert.equal(missionsDomain.mapMissionEventToThermometerSkill('streak_milestone'), 'responsabilidad');
});

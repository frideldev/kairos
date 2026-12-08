import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as ts from 'typescript';

const source = await readFile(
  new URL('../shared/domain/attendance.ts', import.meta.url),
  'utf8'
);
const javascript = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022
  }
}).outputText;
const attendanceDomain = await import(
  `data:text/javascript;base64,${Buffer.from(javascript).toString('base64')}`
);

test('evaluateSessionPunctuality awards 5 XP before or at absolute deadline', () => {
  const deadline = Date.UTC(2026, 4, 15, 12, 15, 0); // 08:15 America/La_Paz
  const result = attendanceDomain.evaluateSessionPunctuality({
    nowMillis: deadline,
    status: 'active',
    startedAtMillis: deadline - 15 * 60_000,
    punctualityDeadlineMillis: deadline,
    qrValidDurationMinutes: 10,
    timeZone: 'America/La_Paz'
  });

  assert.equal(result.valid, true);
  assert.equal(result.isPunctual, true);
  assert.equal(result.xpEarned, 5);
  assert.match(result.message, /08:15/);
});

test('evaluateSessionPunctuality marks late after absolute deadline with 0 XP', () => {
  const deadline = Date.UTC(2026, 4, 15, 12, 15, 0);
  const result = attendanceDomain.evaluateSessionPunctuality({
    nowMillis: deadline + 1000,
    status: 'active',
    startedAtMillis: deadline - 15 * 60_000,
    punctualityDeadlineMillis: deadline,
    qrValidDurationMinutes: 10,
    timeZone: 'America/La_Paz'
  });

  assert.equal(result.valid, true);
  assert.equal(result.isPunctual, false);
  assert.equal(result.xpEarned, 0);
});

test('evaluateSessionPunctuality supports legacy relative duration and rejects ended sessions', () => {
  const start = Date.UTC(2026, 4, 15, 12, 0, 0);
  const onTimeLegacy = attendanceDomain.evaluateSessionPunctuality({
    nowMillis: start + 5 * 60_000,
    status: 'active',
    startedAtMillis: start,
    punctualityDeadlineMillis: null,
    qrValidDurationMinutes: 10
  });
  assert.equal(onTimeLegacy.valid, true);
  assert.equal(onTimeLegacy.isPunctual, true);
  assert.equal(onTimeLegacy.xpEarned, 5);

  const lateLegacy = attendanceDomain.evaluateSessionPunctuality({
    nowMillis: start + 11 * 60_000,
    status: 'active',
    startedAtMillis: start,
    punctualityDeadlineMillis: null,
    qrValidDurationMinutes: 10
  });
  assert.equal(lateLegacy.valid, true);
  assert.equal(lateLegacy.isPunctual, false);
  assert.equal(lateLegacy.xpEarned, 0);

  const ended = attendanceDomain.evaluateSessionPunctuality({
    nowMillis: start + 60_000,
    status: 'ended',
    startedAtMillis: start,
    punctualityDeadlineMillis: null,
    qrValidDurationMinutes: 10
  });
  assert.equal(ended.valid, false);
  assert.equal(ended.xpEarned, 0);
});

test('formatDateInTimeZone and getPreviousDateStr handle UTC boundary in America/La_Paz', () => {
  // 2026-03-01 02:30 UTC is 2026-02-28 22:30 in America/La_Paz (UTC-4)
  const utcDate = new Date(Date.UTC(2026, 2, 1, 2, 30, 0));
  const laPazDate = attendanceDomain.formatDateInTimeZone(utcDate, 'America/La_Paz');
  assert.equal(laPazDate, '2026-02-28');
  assert.equal(attendanceDomain.getPreviousDateStr('2026-03-01'), '2026-02-28');
  assert.equal(attendanceDomain.getPreviousDateStr('2026-01-01'), '2025-12-31');
});

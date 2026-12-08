import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ASERTIVA_XP_COLUMNS,
  buildAsertivaXPReportCSV,
  isValidAsertivaDateOnly,
  markDuplicateAsertivaEventIds,
  parseAsertivaXPCSV
} from '../src/utils/asertiva-xp-import.ts';

const header = ASERTIVA_XP_COLUMNS.join(',');
const goodRow = 'event-1,student-1,course-1,25,2026-11-09T12:00:00Z,asertiva,activity-1';

test('parses the exact UTF-8 comma-separated contract and quoted cells', () => {
  const rows = parseAsertivaXPCSV(`\uFEFF${header}\r\n"event-1","student-1","course-1",25,2026-11-09T12:00:00Z,asertiva,"activity,one"`);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].eventId, 'event-1');
  assert.equal(rows[0].activityId, 'activity,one');
  assert.equal(rows[0].outcome, 'pending');
});

test('rejects a wrong header, malformed CSV, invalid timestamps, and out-of-range XP', () => {
  assert.throws(() => parseAsertivaXPCSV(`event_id;student_id\n${goodRow}`), /encabezado/);
  assert.throws(() => parseAsertivaXPCSV(`${header}\n"event-1,student-1`), /sin cerrar/);
  const [invalid] = parseAsertivaXPCSV(
    `${header}\nevent-2,student-1,course-1,10001,2026-02-30T12:00:00Z,asertiva,activity-1`
  );
  assert.equal(invalid.outcome, 'rejected');
  assert.match(invalid.reason, /hasta 10000/);
  assert.match(invalid.reason, /ISO 8601 válida/);
});

test('validates UTC cutoff dates without accepting calendar rollovers', () => {
  assert.equal(isValidAsertivaDateOnly('2026-11-09'), true);
  assert.equal(isValidAsertivaDateOnly('2026-02-30'), false);
  assert.equal(isValidAsertivaDateOnly('2026-11-9'), false);
});

test('rejects every row sharing an event_id inside one file', () => {
  const rows = markDuplicateAsertivaEventIds(
    parseAsertivaXPCSV(`${header}\n${goodRow}\n${goodRow}`)
  );
  assert.deepEqual(rows.map(row => row.outcome), ['rejected', 'rejected']);
  assert.ok(rows.every(row => row.reason.includes('repetido dentro del archivo')));
});

test('report CSV includes batch audit metadata and neutralizes spreadsheet formulas', () => {
  const [row] = parseAsertivaXPCSV(
    `${header}\n=cmd,student-1,course-1,25,2026-11-09T12:00:00Z,asertiva,activity-1`
  );
  const report = buildAsertivaXPReportCSV([row], {
    batchId: 'batch-1',
    actorId: 'admin-1',
    importedAt: '2026-11-09T12:00:00.000Z',
    cutoffDate: '2026-11-09',
    status: 'completed',
    rowCount: 1,
    importedCount: 1,
    alreadyImportedCount: 0,
    rejectedCount: 0,
    unverifiedCount: 0,
    xpTotal: 25
  });
  assert.match(report, /"batch_id","imported_at","cutoff_date","admin_id","batch_status","total_events","total_imported","total_already_imported","total_rejected","total_unverified","total_xp"/);
  assert.match(report, /"'=cmd"/);
});

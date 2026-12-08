import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as ts from 'typescript';

const source = await readFile(new URL('../src/utils/tv-panel.ts', import.meta.url), 'utf8');
const javascript = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 }
}).outputText;
const tv = await import(`data:text/javascript;base64,${Buffer.from(javascript).toString('base64')}`);

test('mergeXPEvents skips value logs already represented by their ledger events', () => {
  const events = tv.mergeXPEvents(
    [
      { id: 'l1', student_id: 'a', delta: 5, source_type: 'proactivity', source_id: 'log-1', at_ms: 10 },
      { id: 'l2', student_id: 'a', delta: 15, source_type: 'configured_value', source_id: 'log-3', at_ms: 12 }
    ],
    [
      { id: 'log-1', student_id: 'a', skill_type: 'proactividad', xp_earned: 5, at_ms: 10 },
      { id: 'log-2', student_id: 'a', skill_type: 'puntualidad', label: 'Puntualidad', xp_earned: 5, at_ms: 11 },
      { id: 'log-3', student_id: 'a', skill_type: 'innovacion', label: 'Innovación', xp_earned: 15, at_ms: 12 }
    ]
  );
  assert.deepEqual(events.map(event => event.id), ['ledger:l1', 'ledger:l2', 'value:log-2']);
  assert.equal(events[1].label, 'Innovación');
});

test('TV ranking keeps attendance separate and shows the latest configured XP value', () => {
  const events = tv.mergeXPEvents(
    [
      {
        id: 'older-value-event',
        student_id: 'a',
        delta: 5,
        source_type: 'configured_value',
        source_id: 'older-value-log',
        at_ms: 10
      },
      {
        id: 'value-event',
        student_id: 'a',
        delta: 15,
        source_type: 'configured_value',
        source_id: 'value-log',
        at_ms: 20
      }
    ],
    [{
      id: 'older-value-log',
      student_id: 'a',
      skill_type: 'responsabilidad',
      label: 'Responsabilidad',
      xp_earned: 5,
      at_ms: 10
    }, {
      id: 'value-log',
      student_id: 'a',
      skill_type: 'colaboracion',
      label: 'Colaboración',
      xp_earned: 15,
      at_ms: 20
    }]
  );
  const board = tv.buildTvBoard({
    teams: [],
    memberships: [],
    names: new Map([['a', 'Ana']]),
    attendance: [{ student_id: 'a', is_punctual: true, scanned_ms: 10 }],
    events
  });

  assert.equal(board.unassigned[0].punctual, true);
  assert.equal(board.unassigned[0].lastValueName, 'Colaboración');
  assert.equal(board.unassigned[0].xp, 20);
});

test('buildTvBoard groups presence and XP by team and ranks teams by XP of the day', () => {
  const board = tv.buildTvBoard({
    teams: [{ id: 't1', name: 'Alfa' }, { id: 't2', name: 'Beta' }],
    memberships: [
      { user_id: 'a', syndicate_id: 't1', is_active: true },
      { user_id: 'b', syndicate_id: 't1', is_active: true },
      { user_id: 'c', syndicate_id: 't2', is_active: true },
      { user_id: 'd', syndicate_id: 't2', is_active: false }
    ],
    names: new Map([['a', 'Ana'], ['b', 'Beto'], ['c', 'Carla'], ['e', 'Eva']]),
    attendance: [
      { student_id: 'a', is_punctual: false, scanned_ms: 1, status: 'voided' },
      { student_id: 'a', is_punctual: true, scanned_ms: 5 },
      { student_id: 'c', is_punctual: false, scanned_ms: 6 },
      { student_id: 'e', is_punctual: true, scanned_ms: 7 }
    ],
    events: [
      { id: 'e1', student_id: 'c', xp: 30, label: 'Gaming', at_ms: 20, kind: 'ledger' },
      { id: 'e2', student_id: 'a', xp: 10, label: 'Actividad', at_ms: 30, kind: 'ledger' }
    ]
  });
  assert.deepEqual(board.teams.map(team => team.name), ['Beta', 'Alfa']);
  assert.equal(board.teams[1].presentCount, 1);
  assert.equal(board.teams[1].members.length, 2);
  assert.equal(board.teams[1].members.find(member => member.id === 'a')?.punctual, true);
  assert.equal(board.teams[0].members.length, 1);
  assert.deepEqual(board.unassigned.map(member => member.name), ['Eva']);
  assert.equal(board.totalXP, 40);
  assert.equal(board.presentCount, 3);
  assert.equal(board.feed[0].id, 'e2');
  assert.equal(board.feed[0].teamName, 'Alfa');
});

test('TV session summary counts unique attendance for that session and groups daily XP', () => {
  const board = tv.buildTvBoard({
    teams: [{ id: 't1', name: 'Alfa' }],
    memberships: [{ user_id: 'a', syndicate_id: 't1', is_active: true }],
    names: new Map([['a', 'Ana Q.']]),
    attendance: [{ student_id: 'a', is_punctual: true, scanned_ms: 100 }],
    events: [{ id: 'xp-1', student_id: 'a', xp: 15, label: 'Actividad', at_ms: 200, kind: 'ledger' }]
  });
  const summary = tv.buildTvSessionSummary({
    id: 'session-1',
    title: 'Clase de hoy',
    status: 'ended',
    startedMs: 10,
    endedMs: 300,
    createdMs: 5,
    totalStudents: 3
  }, [
    { session_id: 'session-1', student_id: 'a', is_punctual: false, scanned_ms: 50, status: 'voided' },
    { session_id: 'session-1', student_id: 'a', is_punctual: false, scanned_ms: 200 },
    { session_id: 'session-1', student_id: 'a', is_punctual: true, scanned_ms: 100 },
    { session_id: 'session-2', student_id: 'b', is_punctual: true, scanned_ms: 50 }
  ], board);

  assert.equal(summary.presentCount, 1);
  assert.equal(summary.punctualCount, 1);
  assert.equal(summary.lateCount, 0);
  assert.equal(summary.absentCount, 2);
  assert.equal(summary.totalXP, 15);
  assert.deepEqual(summary.teams.map(team => ({
    name: team.name,
    presentCount: team.presentCount,
    xp: team.xp
  })), [{ name: 'Alfa', presentCount: 1, xp: 15 }]);
  assert.equal(summary.highlights[0].studentName, 'Ana Q.');
});

test('TV summary CSV respects name privacy and neutralizes spreadsheet formulas', () => {
  const board = {
    teams: [],
    unassigned: [],
    totalXP: 4,
    presentCount: 0,
    feed: [],
    highlights: [{
      id: 'xp-1',
      studentName: '=2+2',
      teamName: null,
      xp: 4,
      label: 'Recompensa',
      at_ms: 100
    }]
  };
  const summary = tv.buildTvSessionSummary({
    id: 'session-1',
    title: 'Clase',
    status: 'ended',
    startedMs: 10,
    endedMs: 300,
    createdMs: 5,
    totalStudents: 0
  }, [], board);
  const csv = tv.buildTvSessionSummaryCsv('Curso', summary, 'first_initial');

  assert.match(csv, /"'=2\+2"/);
  assert.match(csv, /"Asistencia","0 de 0"/);
});

test('TV activities hide selected, unpublished and inactive assignments', () => {
  const visible = tv.filterVisibleTvActivities([
    { id: 'course', active: true, audienceType: 'course', audienceReady: true },
    { id: 'legacy', active: true },
    { id: 'selected', active: true, audienceType: 'selected', audienceReady: true },
    { id: 'unpublished', active: true, audienceType: 'course', audienceReady: false },
    { id: 'inactive', active: false, audienceType: 'course', audienceReady: true }
  ]);
  assert.deepEqual(visible.map(activity => activity.id), ['course', 'legacy']);
});

test('TV gaming lists active rounds and games updated today, not drafts or stale closed games', () => {
  const visible = tv.filterVisibleTvGaming([
    { id: 'open', status: 'open', updatedMs: 1 },
    { id: 'closed-today', status: 'closed', updatedMs: 100 },
    { id: 'closed-old', status: 'closed', updatedMs: 9 },
    { id: 'draft', status: 'draft', updatedMs: 200 },
    { id: 'cancelled', status: 'cancelled', updatedMs: 200 }
  ], 50);
  assert.deepEqual(visible.map(instance => instance.id), ['closed-today', 'open']);
});

test('TV name privacy modes format full names, first name with surname initial, and initials', () => {
  assert.equal(tv.formatTvName('Ana María Quiroga', 'full'), 'Ana María Quiroga');
  assert.equal(tv.formatTvName('Ana María Quiroga', 'first_initial'), 'Ana Q.');
  assert.equal(tv.formatTvName('Ana María Quiroga', 'initials'), 'A. M. Q.');
});

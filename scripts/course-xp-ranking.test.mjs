import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as ts from 'typescript';

const source = await readFile(
  new URL('../shared/domain/course-xp-ranking.ts', import.meta.url),
  'utf8'
);
const javascript = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022
  }
}).outputText;
const ranking = await import(
  `data:text/javascript;base64,${Buffer.from(javascript).toString('base64')}`
);

test('ranks only course-attributed XP sources, never the global profile balance', () => {
  const totals = ranking.aggregateCourseXPByUser(
    [{
      student_id: 'student-a',
      delta: 150,
      source_type: 'gaming_audit',
      source_id: 'instance/team'
    }],
    [{
      id: 'progress-a',
      user_id: 'student-a',
      mission_id: 'mission-a',
      status: 'completed',
      approval_status: 'approved',
      xp_earned: 25
    }],
    [{
      id: 'log-a',
      student_id: 'student-a',
      skill_type: 'proactividad',
      xp_earned: 5
    }],
    [{
      instance_id: 'instance',
      audited_team_id: 'team',
      eligible_user_ids: ['student-a'],
      xp_delta: 150
    }]
  );

  assert.equal(totals.get('student-a'), 180);
  assert.equal(totals.has('student-b'), false);
});

test('does not double-count ledger entries against legacy source records', () => {
  const totals = ranking.aggregateCourseXPByUser(
    [
      {
        student_id: 'student-a',
        delta: 20,
        source_type: 'task',
        source_id: 'progress-a'
      },
      {
        student_id: 'student-a',
        delta: 5,
        source_type: 'proactivity',
        source_id: 'log-a'
      },
      {
        student_id: 'student-a',
        delta: 150,
        source_type: 'gaming_audit',
        source_id: 'instance/team'
      }
    ],
    [{
      id: 'progress-a',
      user_id: 'student-a',
      mission_id: 'mission-a',
      status: 'completed',
      approval_status: 'approved',
      xp_earned: 20
    }],
    [{
      id: 'log-a',
      student_id: 'student-a',
      skill_type: 'proactividad',
      xp_earned: 5
    }],
    [{
      instance_id: 'instance',
      audited_team_id: 'team',
      eligible_user_ids: ['student-a'],
      xp_delta: 150
    }]
  );

  assert.equal(totals.get('student-a'), 175);
});

test('excludes pending task XP and non-ranking soft skills', () => {
  const totals = ranking.aggregateCourseXPByUser(
    [],
    [{
      id: 'pending-progress',
      user_id: 'student-a',
      mission_id: 'mission-a',
      status: 'completed',
      approval_status: 'pending_approval',
      xp_earned: 100
    }],
    [{
      id: 'resilience-log',
      student_id: 'student-a',
      skill_type: 'resiliencia',
      xp_earned: 25
    }],
    []
  );

  assert.equal(totals.size, 0);
});

test('counts configured value XP from its ledger without counting the linked log twice', () => {
  const totals = ranking.aggregateCourseXPByUser(
    [{
      student_id: 'student-a',
      delta: 35,
      source_type: 'configured_value',
      source_id: 'value-log'
    }],
    [],
    [{
      id: 'value-log',
      student_id: 'student-a',
      skill_type: 'innovacion',
      xp_earned: 35
    }],
    []
  );

  assert.equal(totals.get('student-a'), 35);
});

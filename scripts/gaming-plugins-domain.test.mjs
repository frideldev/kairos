import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as ts from 'typescript';

const source = await readFile(
  new URL('../shared/domain/gaming-plugins.ts', import.meta.url),
  'utf8'
);
const javascript = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022
  }
}).outputText;
const gamingDomain = await import(
  `data:text/javascript;base64,${Buffer.from(javascript).toString('base64')}`
);

test('validateCompetitiveAuditDraft validates assignments and parameters', () => {
  assert.doesNotThrow(() =>
    gamingDomain.validateCompetitiveAuditDraft({
      display_name: 'Ronda 1',
      mission: 'Auditar prototipo',
      instructions: 'Revisar criterios',
      acceptance_criteria: 'Cumplir checklist',
      parameters: {},
      team_assignments: [{ audited_team_id: 't1', auditor_team_id: 't2' }]
    })
  );

  assert.throws(() =>
    gamingDomain.validateCompetitiveAuditDraft({
      display_name: 'Ronda 1',
      mission: 'Auditar prototipo',
      instructions: '',
      acceptance_criteria: '',
      parameters: { extra: true },
      team_assignments: []
    })
  );

  assert.throws(() =>
    gamingDomain.validateCompetitiveAuditDraft({
      display_name: 'Ronda 1',
      mission: 'Auditar prototipo',
      instructions: '',
      acceptance_criteria: '',
      parameters: {},
      team_assignments: [{ audited_team_id: 't1', auditor_team_id: 't1' }]
    })
  );
});

test('resolveCompetitiveAuditReward computes 300/150 XP across outcomes', () => {
  assert.deepEqual(
    gamingDomain.resolveCompetitiveAuditReward({ status: 'accepted' }),
    { xpDelta: 300, result: 'accepted' }
  );
  assert.deepEqual(
    gamingDomain.resolveCompetitiveAuditReward({ status: 'objection_accepted' }),
    { xpDelta: 150, result: 'objection_accepted' }
  );
  assert.deepEqual(
    gamingDomain.resolveCompetitiveAuditReward({ status: 'resolved', resolution: 'founded' }),
    { xpDelta: 150, result: 'objection_founded' }
  );
  assert.deepEqual(
    gamingDomain.resolveCompetitiveAuditReward({ status: 'resolved', resolution: 'unfounded' }),
    { xpDelta: 300, result: 'objection_unfounded' }
  );
  assert.throws(() =>
    gamingDomain.resolveCompetitiveAuditReward({ status: 'submitted' })
  );
});

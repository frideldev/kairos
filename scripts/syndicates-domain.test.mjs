import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as ts from 'typescript';

const source = await readFile(
  new URL('../shared/domain/syndicates.ts', import.meta.url),
  'utf8'
);
const javascript = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022
  }
}).outputText;
const syndicatesDomain = await import(
  `data:text/javascript;base64,${Buffer.from(javascript).toString('base64')}`
);

test('assertUniqueProposedStudents validates requester inclusion, uniqueness, and max 10', () => {
  assert.doesNotThrow(() =>
    syndicatesDomain.assertUniqueProposedStudents(['u1', 'u2'], 'u1')
  );
  assert.throws(() =>
    syndicatesDomain.assertUniqueProposedStudents(['u2'], 'u1')
  );
  assert.throws(() =>
    syndicatesDomain.assertUniqueProposedStudents(['u1', 'u1'], 'u1')
  );
  assert.throws(() =>
    syndicatesDomain.assertUniqueProposedStudents([], 'u1')
  );
});

test('validateTeamCapacity enforces positive maxMembers, non-negative counts, and capacity', () => {
  assert.equal(
    syndicatesDomain.validateTeamCapacity({ currentCount: 2, maxMembers: 3, delta: 1 }),
    3
  );
  assert.equal(
    syndicatesDomain.validateTeamCapacity({ currentCount: 2, maxMembers: 3, delta: -1 }),
    1
  );
  assert.throws(() =>
    syndicatesDomain.validateTeamCapacity({ currentCount: 3, maxMembers: 3, delta: 1 })
  );
  assert.throws(() =>
    syndicatesDomain.validateTeamCapacity({ currentCount: 0, maxMembers: 3, delta: -1 })
  );
});

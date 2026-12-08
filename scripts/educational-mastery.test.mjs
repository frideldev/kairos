import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as ts from 'typescript';

const source = await readFile(
  new URL('../shared/domain/educational-mastery.ts', import.meta.url),
  'utf8'
);
const javascript = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022
  }
}).outputText;
const mastery = await import(
  `data:text/javascript;base64,${Buffer.from(javascript).toString('base64')}`
);

test('default mastery bands use open-ended XP ranges from the legacy XP levels', () => {
  const bands = mastery.validateEducationalMasteryBands(
    mastery.DEFAULT_EDUCATIONAL_MASTERY_BANDS
  );
  assert.deepEqual(bands.map(band => band.min_xp), [0, 300, 450, 600, 750]);
  assert.equal(mastery.getEducationalMasterySnapshot(900, bands).xp_range, '750+');
});

test('classifies accumulated XP at each configurable boundary', () => {
  const bands = mastery.DEFAULT_EDUCATIONAL_MASTERY_BANDS;
  assert.equal(mastery.getEducationalMasterySnapshot(299, bands).level, 'entropia');
  assert.equal(mastery.getEducationalMasterySnapshot(300, bands).level, 'supervivencia');
  assert.equal(mastery.getEducationalMasterySnapshot(449, bands).level, 'supervivencia');
  assert.equal(mastery.getEducationalMasterySnapshot(450, bands).level, 'operativo');
  assert.equal(mastery.getEducationalMasterySnapshot(600, bands).level, 'profesional');
  assert.equal(mastery.getEducationalMasterySnapshot(750, bands).level, 'leyenda');
  assert.equal(mastery.getEducationalMasterySnapshot(754, bands).xp_total, 754);
});

test('supports variable level counts while preserving a zero floor and open top', () => {
  const bands = [
    { ...mastery.DEFAULT_EDUCATIONAL_MASTERY_BANDS[0], min_xp: 0 },
    { ...mastery.DEFAULT_EDUCATIONAL_MASTERY_BANDS[1], min_xp: 100 },
    { ...mastery.DEFAULT_EDUCATIONAL_MASTERY_BANDS[4], min_xp: 250 }
  ];
  assert.equal(mastery.validateEducationalMasteryBands(bands).length, 3);
  assert.equal(mastery.getEducationalMasterySnapshot(300, bands).level, 'leyenda');
});

test('allows up to five mastery bands and rejects larger tables', () => {
  assert.equal(
    mastery.validateEducationalMasteryBands(mastery.DEFAULT_EDUCATIONAL_MASTERY_BANDS).length,
    mastery.MAX_EDUCATIONAL_MASTERY_BANDS
  );
  assert.throws(() => mastery.validateEducationalMasteryBands([
    ...mastery.DEFAULT_EDUCATIONAL_MASTERY_BANDS,
    { ...mastery.DEFAULT_EDUCATIONAL_MASTERY_BANDS[4], level: 'extra', min_xp: 900 }
  ]), /no puede superar 5 niveles/);
});

test('rejects invalid ranges, duplicate identifiers and invalid labels', () => {
  const bands = mastery.DEFAULT_EDUCATIONAL_MASTERY_BANDS;
  const gap = bands.map(band => ({ ...band }));
  gap[2].min_xp = 300;
  assert.throws(() => mastery.validateEducationalMasteryBands(gap), /aumentar/);

  const wrongFloor = bands.map(band => ({ ...band }));
  wrongFloor[0].min_xp = 1;
  assert.throws(() => mastery.validateEducationalMasteryBands(wrongFloor), /comenzar en 0/);

  const duplicateId = bands.map(band => ({ ...band }));
  duplicateId[1].level = duplicateId[0].level;
  assert.throws(() => mastery.validateEducationalMasteryBands(duplicateId), /identificador/);

  const invalidLabel = bands.map(band => ({ ...band }));
  invalidLabel[1].name = ' ';
  assert.throws(() => mastery.validateEducationalMasteryBands(invalidLabel), /nombre/);

  assert.throws(() => mastery.validateEducationalMasteryBands([bands[0]]), /dos niveles/);
});

test('rejects invalid XP totals', () => {
  assert.throws(() => mastery.getEducationalMasterySnapshot(-1, mastery.DEFAULT_EDUCATIONAL_MASTERY_BANDS));
  assert.throws(() => mastery.getEducationalMasterySnapshot(1.5, mastery.DEFAULT_EDUCATIONAL_MASTERY_BANDS));
});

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

const masterySource = await readFile(
  new URL('../shared/domain/educational-mastery.ts', import.meta.url),
  'utf8'
);
const masteryUrl = `data:text/javascript;base64,${Buffer.from(transpile(masterySource)).toString('base64')}`;

const thermometerSource = await readFile(
  new URL('../shared/domain/entrepreneurship-thermometer.ts', import.meta.url),
  'utf8'
);
const thermometerUrl = `data:text/javascript;base64,${Buffer.from(transpile(thermometerSource)).toString('base64')}`;

const softSkillsSource = (
  await readFile(new URL('../shared/domain/soft-skills.ts', import.meta.url), 'utf8')
)
  .replace('./educational-mastery', masteryUrl)
  .replace('./entrepreneurship-thermometer', thermometerUrl);
const softSkillsDomain = await import(
  `data:text/javascript;base64,${Buffer.from(transpile(softSkillsSource)).toString('base64')}`
);

test('mapSkillToThermometerAxis maps thermometer axes and complementary skills', () => {
  assert.equal(softSkillsDomain.mapSkillToThermometerAxis('responsabilidad'), 'responsabilidad');
  assert.equal(softSkillsDomain.mapSkillToThermometerAxis('puntualidad'), 'puntualidad');
  assert.equal(softSkillsDomain.mapSkillToThermometerAxis('resiliencia'), 'proactividad_resiliencia');
  assert.equal(softSkillsDomain.mapSkillToThermometerAxis('iniciativa'), 'proactividad_iniciativa');
  assert.equal(softSkillsDomain.mapSkillToThermometerAxis('companierismo'), 'proactividad_companierismo');
  assert.equal(softSkillsDomain.mapSkillToThermometerAxis('innovacion'), 'complementario');
  assert.deepEqual(softSkillsDomain.THERMOMETER_BLOCK_WEIGHTS, {
    responsabilidad: 50,
    puntualidad: 20,
    proactividad: 30
  });
});

test('validateSoftSkillXpRange enforces legacy badge and configured value limits', () => {
  assert.equal(softSkillsDomain.validateSoftSkillXpRange('innovacion', 30, 'legacy_badge'), 30);
  assert.throws(() => softSkillsDomain.validateSoftSkillXpRange('innovacion', 101, 'legacy_badge'));
  assert.throws(() => softSkillsDomain.validateSoftSkillXpRange('unknown', 10, 'legacy_badge'));

  assert.equal(softSkillsDomain.validateSoftSkillXpRange('liderazgo', 250, 'configured_value'), 250);
  assert.throws(() => softSkillsDomain.validateSoftSkillXpRange('liderazgo', 0, 'configured_value'));
  assert.throws(() => softSkillsDomain.validateSoftSkillXpRange('liderazgo', 10000, 'configured_value'));
});

test('re-exported educational mastery calculates snapshot correctly', () => {
  const snapshot = softSkillsDomain.getEducationalMasterySnapshot(
    620,
    softSkillsDomain.DEFAULT_EDUCATIONAL_MASTERY_BANDS
  );
  assert.equal(snapshot.level, 'profesional');
  assert.equal(snapshot.xp_range, '600–<750');
});

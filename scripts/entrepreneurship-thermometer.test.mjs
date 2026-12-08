import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as ts from 'typescript';

const source = await readFile(
  new URL('../shared/domain/entrepreneurship-thermometer.ts', import.meta.url),
  'utf8'
);
const javascript = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022
  }
}).outputText;
const thermometer = await import(
  `data:text/javascript;base64,${Buffer.from(javascript).toString('base64')}`
);

const weights = { resilience: 40, initiative: 30, companionship: 30 };

test('applies the fixed 50/20/30 block weights to XP and configurable proactivity weights', () => {
  assert.equal(
    thermometer.calculateWeightedThermometerXp({
      responsabilidad: 10,
      puntualidad: 5,
      resiliencia: 40,
      iniciativa: 20,
      companierismo: 10
    }, weights),
    13.5
  );
});

test('sums only relevant XP logs in the trailing seven calendar days', () => {
  const summary = thermometer.calculateThermometerWindow([
    { date: '2026-03-01', skill_type: 'responsabilidad', xp_earned: 5 },
    { date: '2026-03-03', skill_type: 'puntualidad', xp_earned: 5 },
    { date: '2026-03-06', skill_type: 'companierismo', xp_earned: 25 },
    { date: '2026-02-28', skill_type: 'responsabilidad', xp_earned: 100 },
    { date: '2026-03-07', skill_type: 'innovacion', xp_earned: 100 }
  ], '2026-03-07', weights, {
    tibia_min_xp: 5,
    caliente_min_xp: 10,
    meraki_min_xp: 20
  });
  assert.equal(summary.evaluatedDays, 3);
  assert.equal(summary.calibrated, true);
  assert.equal(summary.weighted_xp, 5.75);
  assert.equal(summary.zone, 'tibia');
});

test('does not expose a number or zone before three days of XP history', () => {
  assert.deepEqual(
    thermometer.calculateThermometerWindow([
      { date: '2026-03-01', skill_type: 'responsabilidad', xp_earned: 5 },
      { date: '2026-03-07', skill_type: 'puntualidad', xp_earned: 0 }
    ], '2026-03-07', weights),
    {
      evaluatedDays: 2,
      calibrated: false,
      weighted_xp: null,
      zone: null,
      zone_thresholds_configured: false
    }
  );
});

test('shows accumulated weighted XP while withholding the zone until Admin configures cuts', () => {
  const summary = thermometer.calculateThermometerWindow([
    { date: '2026-03-01', skill_type: 'responsabilidad', xp_earned: 5 },
    { date: '2026-03-03', skill_type: 'puntualidad', xp_earned: 5 },
    { date: '2026-03-06', skill_type: 'companierismo', xp_earned: 25 }
  ], '2026-03-07', weights);
  assert.equal(summary.weighted_xp, 5.75);
  assert.equal(summary.zone, null);
  assert.equal(summary.zone_thresholds_configured, false);
});

test('classifies zones using configurable XP cutoffs', () => {
  const thresholds = {
    tibia_min_xp: 5,
    caliente_min_xp: 10,
    meraki_min_xp: 20
  };
  assert.equal(thermometer.getThermometerZone(4.99, thresholds), 'fria');
  assert.equal(thermometer.getThermometerZone(5, thresholds), 'tibia');
  assert.equal(thermometer.getThermometerZone(10, thresholds), 'caliente');
  assert.equal(thermometer.getThermometerZone(20, thresholds), 'meraki');
});

test('rejects invalid weights, thresholds, XP and dates', () => {
  assert.throws(
    () => thermometer.calculateWeightedThermometerXp({}, {
      resilience: 20,
      initiative: 20,
      companionship: 20
    }),
    /sumar 100/
  );
  assert.throws(
    () => thermometer.getThermometerZone(10, {
      tibia_min_xp: 10,
      caliente_min_xp: 5,
      meraki_min_xp: 20
    }),
    /crecientes/
  );
  assert.throws(
    () => thermometer.calculateThermometerWindow([
      { date: '2026-03-01', skill_type: 'resiliencia', xp_earned: -1 }
    ], '2026-03-07', weights),
    /XP registrado/
  );
  assert.throws(
    () => thermometer.calculateThermometerWindow([], '2026-02-30', weights),
    /Fecha inválida/
  );
});

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as ts from 'typescript';

const source = await readFile(
  new URL('../src/utils/educational-evaluation.ts', import.meta.url),
  'utf8'
);
const javascript = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022
  }
}).outputText;
const evaluation = await import(
  `data:text/javascript;base64,${Buffer.from(javascript).toString('base64')}`
);

test('normalizes each active value by its goal and calculates a weighted decimal score', () => {
  const result = evaluation.calculateCourseEducationalEvaluation([
    {
      value_id: 'responsabilidad',
      name_snapshot: 'Responsabilidad',
      is_active: true,
      weight: 2,
      target: 40
    },
    {
      value_id: 'puntualidad',
      name_snapshot: 'Puntualidad',
      is_active: true,
      weight: 1,
      target: 20
    },
    {
      value_id: 'creatividad',
      name_snapshot: 'Creatividad',
      is_active: true,
      weight: 3,
      target: 50
    }
  ], {
    responsabilidad: 20,
    puntualidad: 30,
    creatividad: 15
  });

  assert.equal(result.total_weight, 6);
  assert.deepEqual(
    result.values.map(value => value.normalized_score),
    [50, 100, 30]
  );
  assert.ok(Math.abs(result.total_score - 48.333333333333336) < 1e-10);
});

test('caps normalized scores at 100 and treats missing accumulation as zero', () => {
  const result = evaluation.calculateCourseEducationalEvaluation([
    {
      value_id: 'above-target',
      name_snapshot: 'Sobre la meta',
      is_active: true,
      weight: 1,
      target: 10
    },
    {
      value_id: 'not-yet-measured',
      name_snapshot: 'Sin mediciones',
      is_active: true,
      weight: 1,
      target: 10
    }
  ], { 'above-target': 25 });

  assert.deepEqual(
    result.values.map(value => value.normalized_score),
    [100, 0]
  );
  assert.equal(result.total_score, 50);
});

test('excludes inactive values from the score and total weight', () => {
  const result = evaluation.calculateCourseEducationalEvaluation([
    {
      value_id: 'active',
      name_snapshot: 'Activo',
      is_active: true,
      weight: 2,
      target: 10
    },
    {
      value_id: 'inactive',
      name_snapshot: 'Inactivo',
      is_active: false,
      weight: 100,
      target: 1
    }
  ], { active: 5, inactive: 1 });

  assert.equal(result.total_weight, 2);
  assert.equal(result.total_score, 50);
  assert.deepEqual(result.values.map(value => value.value_id), ['active']);
});

test('rejects duplicate values, invalid weights or goals, and invalid accumulations', () => {
  const valid = {
    value_id: 'responsabilidad',
    name_snapshot: 'Responsabilidad',
    is_active: true,
    weight: 1,
    target: 10
  };

  assert.throws(
    () => evaluation.calculateCourseEducationalEvaluation([valid, valid], {}),
    /está repetido/
  );
  assert.throws(
    () => evaluation.calculateCourseEducationalEvaluation(
      [{ ...valid, weight: 0 }],
      {}
    ),
    /peso.*positivo/
  );
  assert.throws(
    () => evaluation.calculateCourseEducationalEvaluation(
      [{ ...valid, target: Number.POSITIVE_INFINITY }],
      {}
    ),
    /meta.*positiva/
  );
  assert.throws(
    () => evaluation.calculateCourseEducationalEvaluation([
      { ...valid, weight: Number.MAX_VALUE },
      { ...valid, value_id: 'puntualidad', weight: Number.MAX_VALUE }
    ], {}),
    /suma de los pesos.*finito/
  );
  assert.throws(
    () => evaluation.calculateCourseEducationalEvaluation(
      [valid],
      { responsabilidad: -1 }
    ),
    /acumulado.*no es válido/
  );
});

test('requires at least one active value', () => {
  assert.throws(
    () => evaluation.calculateCourseEducationalEvaluation([
      {
        value_id: 'archived',
        name_snapshot: 'Archivado',
        is_active: false,
        weight: 1,
        target: 10
      }
    ], {}),
    /al menos un valor activo/
  );
});

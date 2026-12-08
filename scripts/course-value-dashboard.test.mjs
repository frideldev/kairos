import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as ts from 'typescript';

async function loadTypeScriptModule(relativePath) {
  const source = await readFile(new URL(relativePath, import.meta.url), 'utf8');
  const javascript = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ES2022,
      target: ts.ScriptTarget.ES2022
    }
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(javascript).toString('base64')}`);
}

const displaySettings = await loadTypeScriptModule('../src/utils/course-value-display.ts');
const valueXP = await loadTypeScriptModule('../src/utils/course-value-xp.ts');

test('displays active configured values and hides QR attendance when disabled', () => {
  const settings = [
    {
      value_id: 'puntualidad',
      name_snapshot: 'Puntualidad',
      description_snapshot: 'Asistencia QR',
      is_active: true
    },
    {
      value_id: 'companierismo',
      name_snapshot: 'Compañerismo',
      description_snapshot: 'Colabora con el grupo',
      is_active: true
    },
    {
      value_id: 'innovacion',
      name_snapshot: 'Innovación',
      description_snapshot: 'Propone soluciones',
      is_active: false
    }
  ];

  assert.deepEqual(
    displaySettings.getCourseValueDisplaySettings(settings, false)
      .map(value => value.value_id),
    ['companierismo']
  );
});

test('preserves the legacy dashboard for courses without value settings', () => {
  const legacyValues = displaySettings.getCourseValueDisplaySettings([], true);
  assert.deepEqual(
    legacyValues.map(value => value.value_id),
    ['puntualidad', 'innovacion', 'resiliencia', 'responsabilidad']
  );
  assert.deepEqual(
    displaySettings.getCourseValueDisplaySettings([], false)
      .map(value => value.value_id),
    ['innovacion', 'resiliencia', 'responsabilidad']
  );
});

test('prefers the name snapshot in XP history and resolves legacy logs by current course setting', () => {
  const settings = [{
    value_id: 'companierismo',
    name_snapshot: 'Colaboración',
    description_snapshot: 'Apoya al grupo',
    is_active: false
  }];
  assert.equal(displaySettings.getCourseValueLogName({
    skill_type: 'companierismo',
    skill_name_snapshot: 'Compañerismo'
  }, settings), 'Compañerismo');
  assert.equal(displaySettings.getCourseValueLogName({
    skill_type: 'companierismo'
  }, settings), 'Colaboración');
  assert.equal(displaySettings.getCourseValueLogName({
    skill_type: 'otro-valor'
  }, settings), 'otro-valor');
});

test('sums XP records by selected student and value without including other students', () => {
  const result = valueXP.mapCourseValueXPByStudent([
    { student_id: 'student-1', skill_type: 'companierismo', total_xp: 15 },
    { student_id: 'student-1', skill_type: 'companierismo', total_xp: 5 },
    { student_id: 'student-2', skill_type: 'companierismo', total_xp: 25 },
    { student_id: 'student-1', skill_type: 'responsabilidad', total_xp: 10 }
  ], ['student-1']);

  assert.deepEqual([...result.get('student-1')], [
    ['companierismo', 20],
    ['responsabilidad', 10]
  ]);
  assert.equal(result.has('student-2'), false);
});

test('rejects invalid configured XP accumulations', () => {
  assert.throws(() => valueXP.mapCourseValueXPByStudent([
    { student_id: 'student-1', skill_type: 'companierismo', total_xp: -1 }
  ], ['student-1']), /no es válido/);
});

test('creates stable XP document IDs for the same student, course and value', () => {
  const documentId = valueXP.getSoftSkillXPDocumentId(
    'student/1',
    'course-1',
    'innovacion'
  );
  assert.equal(documentId, valueXP.getSoftSkillXPDocumentId(
    'student/1',
    'course-1',
    'innovacion'
  ));
  assert.equal(documentId.includes('/'), false);
  assert.notEqual(documentId, valueXP.getSoftSkillXPDocumentId(
    'student/2',
    'course-1',
    'innovacion'
  ));
});

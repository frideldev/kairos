import assert from 'node:assert/strict';
import test from 'node:test';
import { assertProductionApplyConfirmed } from './migration-safety.mjs';

const productionProjectId = 'kairos-bcc81';

test('allows production dry-runs without the write confirmation', () => {
  assert.doesNotThrow(() => assertProductionApplyConfirmed({
    projectId: productionProjectId,
    productionProjectId,
    apply: false,
    confirmProduction: false
  }));
});

test('requires explicit confirmation before applying to production', () => {
  assert.throws(
    () => assertProductionApplyConfirmed({
      projectId: productionProjectId,
      productionProjectId,
      apply: true,
      confirmProduction: false
    }),
    /requiere --confirm-production/
  );
  assert.doesNotThrow(() => assertProductionApplyConfirmed({
    projectId: productionProjectId,
    productionProjectId,
    apply: true,
    confirmProduction: true
  }));
});

test('rejects production confirmation for a non-production project', () => {
  assert.throws(
    () => assertProductionApplyConfirmed({
      projectId: 'demo-kairos-phase1',
      productionProjectId,
      apply: true,
      confirmProduction: true
    }),
    /solo aplica al proyecto de producción/
  );
});

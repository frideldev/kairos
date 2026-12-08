export function assertProductionApplyConfirmed({
  projectId,
  productionProjectId,
  apply,
  confirmProduction
}) {
  if (confirmProduction && projectId !== productionProjectId) {
    throw new Error('--confirm-production solo aplica al proyecto de producción configurado.');
  }
  if (apply && projectId === productionProjectId && !confirmProduction) {
    throw new Error('Aplicar cambios en producción requiere --confirm-production.');
  }
}

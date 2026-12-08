export const SYNDICATE_INVITE_CODE_LENGTH = 6;
export const MAX_SYNDICATE_PROPOSED_MEMBERS = 10;

export function assertUniqueProposedStudents(
  studentIds: readonly string[],
  requesterId: string
): void {
  if (
    studentIds.length === 0 ||
    studentIds.length > MAX_SYNDICATE_PROPOSED_MEMBERS ||
    !studentIds.includes(requesterId) ||
    studentIds.some(id => !id.trim()) ||
    new Set(studentIds).size !== studentIds.length
  ) {
    throw new Error(
      `La solicitud debe incluir estudiantes únicos y al solicitante, con un máximo de ${MAX_SYNDICATE_PROPOSED_MEMBERS}.`
    );
  }
}

export function validateTeamCapacity(params: {
  currentCount: number;
  maxMembers: number;
  delta: number;
}): number {
  const { currentCount, maxMembers, delta } = params;

  if (!Number.isInteger(maxMembers) || maxMembers < 1) {
    throw new Error('El Team no tiene un cupo máximo válido configurado.');
  }
  if (!Number.isInteger(currentCount) || currentCount < 0) {
    throw new Error('El contador de miembros del Team es inconsistente.');
  }
  if (!Number.isInteger(delta)) {
    throw new Error('El cambio de miembros debe ser un entero.');
  }

  const nextCount = currentCount + delta;
  if (nextCount < 0) {
    throw new Error('El contador de miembros del Team no puede ser negativo.');
  }
  if (delta > 0 && nextCount > maxMembers) {
    throw new Error('No hay cupos suficientes en el Team.');
  }

  return nextCount;
}

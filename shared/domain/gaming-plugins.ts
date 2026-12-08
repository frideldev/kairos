export type GamingPluginStatus =
  | 'draft'
  | 'open'
  | 'in_review'
  | 'objected'
  | 'resolved'
  | 'closed'
  | 'cancelled';

export interface GamingTeamAssignmentInput {
  audited_team_id: string;
  auditor_team_id: string;
}

export interface GamingPluginDraftInput {
  display_name: string;
  mission: string;
  instructions: string;
  acceptance_criteria: string;
  parameters: Record<string, unknown>;
  team_assignments: GamingTeamAssignmentInput[];
}

export type GamingRewardResult =
  | 'accepted'
  | 'objection_accepted'
  | 'objection_founded'
  | 'objection_unfounded';

export const COMPETITIVE_AUDIT_TRANSITIONS: Readonly<
  Record<GamingPluginStatus, readonly GamingPluginStatus[]>
> = {
  draft: ['open', 'cancelled'],
  open: ['in_review', 'closed', 'cancelled'],
  in_review: ['objected', 'resolved', 'cancelled'],
  objected: ['resolved', 'cancelled'],
  resolved: ['closed'],
  closed: [],
  cancelled: []
};

export function isCompetitiveAuditParametersValid(value: unknown): boolean {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).length === 0
  );
}

export function validateCompetitiveAuditDraft(draft: GamingPluginDraftInput): void {
  if (!isCompetitiveAuditParametersValid(draft.parameters)) {
    throw new Error('La configuración no coincide con el esquema aprobado del plugin.');
  }

  if (
    draft.team_assignments.length > 20 ||
    draft.team_assignments.some(
      assignment =>
        !assignment.audited_team_id ||
        !assignment.auditor_team_id ||
        assignment.audited_team_id === assignment.auditor_team_id
    ) ||
    new Set(draft.team_assignments.map(a => a.audited_team_id)).size !==
      draft.team_assignments.length ||
    draft.display_name.trim().length < 2 ||
    draft.display_name.trim().length > 80 ||
    draft.mission.trim().length < 2 ||
    draft.mission.trim().length > 1000 ||
    draft.instructions.trim().length > 5000 ||
    draft.acceptance_criteria.trim().length > 3000
  ) {
    throw new Error('Revisa el nombre, la misión, las instrucciones y los criterios.');
  }
}

export function resolveCompetitiveAuditReward(participant: {
  status: string;
  audit_decision?: string | null;
  audited_response?: string | null;
  resolution?: string | null;
}): { xpDelta: number; result: GamingRewardResult } {
  if (participant.status === 'accepted') {
    return { xpDelta: 300, result: 'accepted' };
  }
  if (participant.status === 'objection_accepted') {
    return { xpDelta: 150, result: 'objection_accepted' };
  }
  if (participant.status === 'scored' && participant.audit_decision === 'accepted') {
    return { xpDelta: 300, result: 'accepted' };
  }
  if (participant.status === 'scored' && participant.audited_response === 'accepted') {
    return { xpDelta: 150, result: 'objection_accepted' };
  }
  if (
    (participant.status === 'resolved' || participant.status === 'scored') &&
    participant.resolution === 'founded'
  ) {
    return { xpDelta: 150, result: 'objection_founded' };
  }
  if (
    (participant.status === 'resolved' || participant.status === 'scored') &&
    participant.resolution === 'unfounded'
  ) {
    return { xpDelta: 300, result: 'objection_unfounded' };
  }
  throw new Error('El resultado aún no está listo para puntuar.');
}

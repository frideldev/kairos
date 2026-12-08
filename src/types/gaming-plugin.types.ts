import type { Timestamp } from 'firebase/firestore';

export type GamingPluginStatus =
  | 'draft'
  | 'open'
  | 'in_review'
  | 'objected'
  | 'resolved'
  | 'closed'
  | 'cancelled';

export type GamingPluginEventAction =
  | 'created'
  | 'configuration_updated'
  | 'opened'
  | 'review_started'
  | 'objected'
  | 'resolved'
  | 'closed'
  | 'cancelled';

export interface GamingPluginDefinition {
  id: string;
  name: string;
  version: string;
  schemaVersion: number;
  description: string;
  capabilities: string[];
  parameterFields: Array<{
    key: string;
    label: string;
    type: 'string' | 'number' | 'boolean';
  }>;
  transitions: Record<GamingPluginStatus, GamingPluginStatus[]>;
  validateParameters: (value: unknown) => value is Record<string, unknown>;
}

export interface GamingPluginCatalogState {
  plugin_id: string;
  is_enabled: boolean;
  created_by: string;
  created_at: Timestamp;
  updated_by: string;
  updated_at: Timestamp;
}

export interface CourseGamingPlugin {
  plugin_id: string;
  is_enabled: boolean;
  created_by: string;
  created_at: Timestamp;
  updated_by: string;
  updated_at: Timestamp;
}

export interface GamingPluginInstance {
  id: string;
  course_id: string;
  plugin_id: string;
  schema_version: number;
  plugin_snapshot: {
    id: string;
    name: string;
    version: string;
    schema_version: number;
    capabilities: string[];
  };
  display_name: string;
  mission: string;
  instructions: string;
  acceptance_criteria: string;
  parameters: Record<string, unknown>;
  team_assignments: GamingTeamAssignment[];
  participant_count: number;
  scored_count: number;
  status: GamingPluginStatus;
  created_by: string;
  created_at: Timestamp;
  updated_by: string;
  updated_at: Timestamp;
  last_event_id: string;
}

export interface GamingPluginInstanceDraft {
  display_name: string;
  mission: string;
  instructions: string;
  acceptance_criteria: string;
  parameters: Record<string, unknown>;
  team_assignments: GamingTeamAssignment[];
}

export interface GamingTeamAssignment {
  audited_team_id: string;
  auditor_team_id: string;
}

export type GamingAuditParticipantStatus =
  | 'awaiting_submission'
  | 'submitted'
  | 'accepted'
  | 'objected'
  | 'objection_accepted'
  | 'disputed'
  | 'resolved'
  | 'scored';

export interface GamingAuditParticipant {
  id: string;
  instance_id: string;
  course_id: string;
  audited_team_id: string;
  auditor_team_id: string;
  frozen_audited_member_ids: string[];
  frozen_auditor_member_ids: string[];
  status: GamingAuditParticipantStatus;
  submission_text: string;
  submission_evidence: string;
  submission_by: string | null;
  submission_at: Timestamp | null;
  audit_decision: 'accepted' | 'objected' | null;
  objection_reason: string;
  objection_evidence: string;
  audit_by: string | null;
  audit_at: Timestamp | null;
  audited_response: 'accepted' | 'disputed' | null;
  response_text: string;
  response_evidence: string;
  response_by: string | null;
  response_at: Timestamp | null;
  resolution: 'founded' | 'unfounded' | null;
  resolution_note: string;
  resolved_by: string | null;
  resolved_at: Timestamp | null;
  score_xp: number | null;
  reward_event_id: string | null;
  last_event_id: string;
  updated_by: string;
  updated_at: Timestamp;
}

export type GamingAuditAction =
  | 'submitted'
  | 'accepted'
  | 'objected'
  | 'objection_accepted'
  | 'disputed'
  | 'resolved_founded'
  | 'resolved_unfounded'
  | 'reward_recorded';

export interface GamingAuditEvent {
  id: string;
  instance_id: string;
  course_id: string;
  audited_team_id: string;
  auditor_team_id: string;
  action: GamingAuditAction;
  from_status: GamingAuditParticipantStatus;
  to_status: GamingAuditParticipantStatus;
  actor_id: string;
  details: string;
  evidence: string;
  xp_delta: number;
  created_at: Timestamp;
}

export interface GamingRewardEvent {
  id: string;
  instance_id: string;
  course_id: string;
  audited_team_id: string;
  auditor_team_id: string;
  eligible_user_ids: string[];
  xp_delta: 150 | 300;
  result: 'accepted' | 'objection_accepted' | 'objection_founded' | 'objection_unfounded';
  actor_id: string;
  created_at: Timestamp;
}

export interface GamingPluginInstanceEvent {
  id: string;
  instance_id: string;
  course_id: string;
  plugin_id: string;
  action: GamingPluginEventAction;
  from_status: GamingPluginStatus | null;
  to_status: GamingPluginStatus;
  display_name: string;
  mission: string;
  instructions: string;
  acceptance_criteria: string;
  parameters: Record<string, unknown>;
  team_assignments: GamingTeamAssignment[];
  schema_version: number;
  actor_id: string;
  created_at: Timestamp;
}

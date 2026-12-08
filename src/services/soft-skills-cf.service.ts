import { httpsCallable } from 'firebase/functions';
import { Timestamp } from 'firebase/firestore';
import { functions } from '../config/firebase-functions';
import type { GrantConfiguredValueXPData, GrantManualXPData } from '../types/soft-skill.types';
import type { AsertivaXPRow } from '../utils/asertiva-xp-import';

type ManageSoftSkillsCallableRequest =
  | {
      action: 'grantSkillXp';
      studentId: string;
      courseId: string;
      valueId: string;
      xpAmount: number;
      recognitionReason: string;
      comment?: string;
      idempotencyKey?: string;
    }
  | {
      action: 'grantBadgeInsignia';
      studentId: string;
      courseId: string;
      skillType: 'innovacion' | 'resiliencia' | 'proactividad';
      xpAmount: number;
      innovationLevel?: 'estandar' | 'disruptivo';
      missionId?: string;
      taskId?: string;
      comment?: string;
      recognitionReason?: string;
      idempotencyKey?: string;
    }
  | {
      action: 'importAsertivaXp';
      importBatchId: string;
      fileName: string;
      cutoffDate: string;
      minimumCutoffDate: string;
      rows: Array<{
        rowNumber: number;
        eventId?: string;
        studentId: string;
        courseId: string;
        xp: number;
        xpText?: string;
        occurredAt: string;
        source: string;
        activityId: string;
      }>;
    };

export interface GrantSoftSkillCfResponse {
  success: boolean;
  alreadyGranted: boolean;
  xpEarned: number;
  logId: string;
  addedToRanking?: boolean;
  thermometerAxis: string;
}

export interface ImportAsertivaXpCfResponse {
  batchId: string;
  actorId: string;
  createdAtMs: number;
  status: string;
  importedCount: number;
  alreadyImportedCount: number;
  rejectedCount: number;
  xpTotal: number;
  rows: Array<{
    rowNumber: number;
    eventId?: string;
    studentId: string;
    courseId: string;
    outcome: 'imported' | 'already_imported' | 'rejected';
    reason: string;
    xp: number;
  }>;
}

const callManageSoftSkills = httpsCallable<ManageSoftSkillsCallableRequest, unknown>(
  functions,
  'manageSoftSkills',
  { timeout: 60_000 }
);

export const softSkillsCfService = {
  async grantSkillXp(
    data: GrantConfiguredValueXPData,
    idempotencyKey?: string
  ): Promise<GrantSoftSkillCfResponse> {
    const response = await callManageSoftSkills({
      action: 'grantSkillXp',
      studentId: data.student_id,
      courseId: data.course_id,
      valueId: data.value_id,
      xpAmount: data.xp_amount,
      recognitionReason: data.recognition_reason.trim(),
      ...(data.comment?.trim() ? { comment: data.comment.trim() } : {}),
      ...(idempotencyKey ? { idempotencyKey } : {})
    });
    return response.data as GrantSoftSkillCfResponse;
  },

  async grantBadgeInsignia(
    data: GrantManualXPData,
    idempotencyKey?: string
  ): Promise<GrantSoftSkillCfResponse> {
    if (
      data.skill_type !== 'innovacion' &&
      data.skill_type !== 'resiliencia' &&
      data.skill_type !== 'proactividad'
    ) {
      throw new Error(`La insignia ${data.skill_type} no admite otorgamiento manual.`);
    }

    const response = await callManageSoftSkills({
      action: 'grantBadgeInsignia',
      studentId: data.student_id,
      courseId: data.course_id,
      skillType: data.skill_type,
      xpAmount: data.xp_amount,
      ...(data.innovation_level ? { innovationLevel: data.innovation_level } : {}),
      ...(data.mission_id ? { missionId: data.mission_id } : {}),
      ...(data.task_id ? { taskId: data.task_id } : {}),
      ...(data.comment?.trim() ? { comment: data.comment.trim() } : {}),
      ...(data.recognition_reason?.trim()
        ? { recognitionReason: data.recognition_reason.trim() }
        : {}),
      ...(idempotencyKey ? { idempotencyKey } : {})
    });
    return response.data as GrantSoftSkillCfResponse;
  },

  async importAsertivaXp(params: {
    importBatchId: string;
    fileName: string;
    cutoffDate: string;
    minimumCutoffDate: string;
    rows: AsertivaXPRow[];
  }): Promise<{
    batchId: string;
    actorId: string;
    createdAt: Timestamp;
    status: string;
    rows: AsertivaXPRow[];
    importedCount: number;
    alreadyImportedCount: number;
    rejectedCount: number;
    xpTotal: number;
  }> {
    const validRows = params.rows.filter(
      row => row.outcome === 'pending' && typeof row.xp === 'number' && row.xp > 0
    );
    const response = await callManageSoftSkills({
      action: 'importAsertivaXp',
      importBatchId: params.importBatchId,
      fileName: params.fileName,
      cutoffDate: params.cutoffDate,
      minimumCutoffDate: params.minimumCutoffDate,
      rows: validRows.map(row => ({
        rowNumber: row.rowNumber,
        ...(row.eventId ? { eventId: row.eventId } : {}),
        studentId: row.studentId,
        courseId: row.courseId,
        xp: row.xp!,
        xpText: row.xpText,
        occurredAt: row.occurredAt,
        source: row.source,
        activityId: row.activityId
      }))
    });

    const data = response.data as ImportAsertivaXpCfResponse;
    const resultByRowNumber = new Map(
      data.rows.map(item => [item.rowNumber, item])
    );

    const mergedRows: AsertivaXPRow[] = params.rows.map(original => {
      const serverRow = resultByRowNumber.get(original.rowNumber);
      if (!serverRow) return original;
      return {
        ...original,
        outcome: serverRow.outcome,
        reason: serverRow.reason
      };
    });

    return {
      batchId: data.batchId,
      actorId: data.actorId,
      createdAt: Timestamp.fromMillis(data.createdAtMs),
      status: data.status,
      rows: mergedRows,
      importedCount: mergedRows.filter(r => r.outcome === 'imported').length,
      alreadyImportedCount: mergedRows.filter(r => r.outcome === 'already_imported').length,
      rejectedCount: mergedRows.filter(r => r.outcome === 'rejected').length,
      xpTotal: mergedRows.reduce(
        (total, r) => total + (r.outcome === 'imported' ? r.xp ?? 0 : 0),
        0
      )
    };
  }
};

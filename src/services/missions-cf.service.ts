import { httpsCallable } from 'firebase/functions';
import { functions } from '../config/firebase-functions';

type ManageMissionsCallableRequest =
  | { action: 'submitTask'; progressId: string }
  | { action: 'approveTask'; progressId: string }
  | { action: 'rejectTask'; progressId: string; reason?: string }
  | { action: 'awardMissionXp'; studentId: string; missionId: string }
  | {
      action: 'awardManualXp';
      studentId: string;
      missionId: string;
      customXp: number;
      idempotencyKey?: string;
    };

export interface SubmitTaskCfResponse {
  success: boolean;
  alreadySubmitted: boolean;
  requiresApproval: boolean;
  xpEarned: number;
  isOnTime: boolean;
  streakCurrent?: number;
}

export interface ApproveTaskCfResponse {
  success: boolean;
  alreadyApproved: boolean;
  xpEarned: number;
  responsabilidadXp?: number;
  isOnTime?: boolean;
  streakCurrent?: number;
}

export interface RejectTaskCfResponse {
  success: boolean;
  progressId: string;
  rejectionReason: string;
}

export interface AwardMissionXpCfResponse {
  success: boolean;
  alreadyAwarded: boolean;
  xpAwarded: number;
  streakCurrent?: number;
}

const callManageMissions = httpsCallable<ManageMissionsCallableRequest, unknown>(
  functions,
  'manageMissions'
);

export const missionsCfService = {
  async submitTask(progressId: string): Promise<SubmitTaskCfResponse> {
    const response = await callManageMissions({
      action: 'submitTask',
      progressId
    });
    return response.data as SubmitTaskCfResponse;
  },

  async approveTask(progressId: string): Promise<ApproveTaskCfResponse> {
    const response = await callManageMissions({
      action: 'approveTask',
      progressId
    });
    return response.data as ApproveTaskCfResponse;
  },

  async rejectTask(progressId: string, reason?: string): Promise<RejectTaskCfResponse> {
    const response = await callManageMissions({
      action: 'rejectTask',
      progressId,
      ...(reason?.trim() ? { reason: reason.trim() } : {})
    });
    return response.data as RejectTaskCfResponse;
  },

  async awardMissionXp(studentId: string, missionId: string): Promise<AwardMissionXpCfResponse> {
    const response = await callManageMissions({
      action: 'awardMissionXp',
      studentId,
      missionId
    });
    return response.data as AwardMissionXpCfResponse;
  },

  async awardManualXp(
    studentId: string,
    missionId: string,
    customXp: number,
    idempotencyKey?: string
  ): Promise<AwardMissionXpCfResponse> {
    const response = await callManageMissions({
      action: 'awardManualXp',
      studentId,
      missionId,
      customXp,
      ...(idempotencyKey ? { idempotencyKey } : {})
    });
    return response.data as AwardMissionXpCfResponse;
  }
};

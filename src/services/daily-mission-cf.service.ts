import { httpsCallable } from 'firebase/functions';
import { functions } from '../config/firebase-functions';
import type { CompleteDailyMission } from '../types/daily-mission.types';

type ManageDailyMissionsCallableRequest =
  | {
      action: 'completeDailyMission';
      dailyMissionId: string;
      response_text?: string;
      response_rating?: number;
      response_option?: string;
    }
  | {
      action: 'approveDailyMission';
      completionId: string;
    };

export interface CompleteDailyMissionCfResponse {
  success: boolean;
  message: string;
  completionId?: string;
  isAutoApproved?: boolean;
  isLate?: boolean;
  contributesToStreak?: boolean;
  streakCurrent?: number;
}

export interface ApproveDailyMissionCfResponse {
  success: boolean;
  alreadyApproved: boolean;
  xpEarned: number;
  streakCurrent?: number;
}

const callManageDailyMissions = httpsCallable<ManageDailyMissionsCallableRequest, unknown>(
  functions,
  'manageDailyMissions'
);

export const dailyMissionCfService = {
  async completeDailyMission(
    data: CompleteDailyMission
  ): Promise<CompleteDailyMissionCfResponse> {
    const response = await callManageDailyMissions({
      action: 'completeDailyMission',
      dailyMissionId: data.daily_mission_id,
      ...(data.response_text !== undefined ? { response_text: data.response_text } : {}),
      ...(data.response_rating !== undefined ? { response_rating: data.response_rating } : {}),
      ...(data.response_option !== undefined ? { response_option: data.response_option } : {})
    });
    return response.data as CompleteDailyMissionCfResponse;
  },

  async approveDailyMission(completionId: string): Promise<ApproveDailyMissionCfResponse> {
    const response = await callManageDailyMissions({
      action: 'approveDailyMission',
      completionId
    });
    return response.data as ApproveDailyMissionCfResponse;
  }
};

import {
  DEFAULT_ATTENDANCE_TIMEZONE,
  formatDateInTimeZone,
  getPreviousDateStr
} from './attendance';
import { RESPONSABILIDAD_ON_TIME_XP } from './missions';

export const MAX_DAILY_MISSION_RETRIES = 2;
export const DEFAULT_DAILY_MISSION_XP = 5;

export interface EvaluateDailyMissionSubmissionParams {
  nowMillis: number;
  missionDayDate: string;
  allowLateSubmission: boolean;
  requiresApproval: boolean;
  xpReward: number;
  missionValueTag: string;
  courseStreakValueId: string | null;
  timeZone?: string;
}

export interface DailyMissionSubmissionEvaluation {
  allowed: boolean;
  rejectionMessage?: string;
  today: string;
  yesterday: string;
  isLate: boolean;
  isAutoApproved: boolean;
  xpReward: number;
  isConfiguredStreakValue: boolean;
  contributesToStreak: boolean;
  responsabilidadXp: number;
}

export function evaluateDailyMissionSubmission(
  params: EvaluateDailyMissionSubmissionParams
): DailyMissionSubmissionEvaluation {
  const {
    nowMillis,
    missionDayDate,
    allowLateSubmission,
    requiresApproval,
    xpReward,
    missionValueTag,
    courseStreakValueId,
    timeZone = DEFAULT_ATTENDANCE_TIMEZONE
  } = params;

  const today = formatDateInTimeZone(new Date(nowMillis), timeZone);
  const yesterday = getPreviousDateStr(today);
  const isLate = missionDayDate !== today;

  if (isLate && !allowLateSubmission) {
    return {
      allowed: false,
      rejectionMessage: 'Esta misión ya no acepta entregas',
      today,
      yesterday,
      isLate,
      isAutoApproved: !requiresApproval,
      xpReward: 0,
      isConfiguredStreakValue: false,
      contributesToStreak: false,
      responsabilidadXp: 0
    };
  }

  const normalizedXp = Number.isSafeInteger(xpReward) && xpReward >= 0
    ? xpReward
    : DEFAULT_DAILY_MISSION_XP;
  const isConfiguredStreakValue = Boolean(
    courseStreakValueId && missionValueTag === courseStreakValueId
  );
  const contributesToStreak = !isLate && isConfiguredStreakValue;

  return {
    allowed: true,
    today,
    yesterday,
    isLate,
    isAutoApproved: !requiresApproval,
    xpReward: normalizedXp,
    isConfiguredStreakValue,
    contributesToStreak,
    responsabilidadXp: isLate ? 0 : RESPONSABILIDAD_ON_TIME_XP
  };
}

export function canRetryDailyMissionCompletion(
  approvalStatus: string | undefined,
  retryCount: number | undefined
): { allowed: boolean; nextRetryCount: number; message?: string } {
  if (approvalStatus !== 'rejected') {
    return {
      allowed: false,
      nextRetryCount: retryCount ?? 0,
      message: 'Ya completaste esta misión'
    };
  }

  const currentRetries = retryCount ?? 0;
  if (currentRetries >= MAX_DAILY_MISSION_RETRIES) {
    return {
      allowed: false,
      nextRetryCount: currentRetries,
      message: 'Has alcanzado el límite de intentos (3)'
    };
  }

  return {
    allowed: true,
    nextRetryCount: currentRetries + 1
  };
}

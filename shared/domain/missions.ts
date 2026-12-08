import {
  DEFAULT_ATTENDANCE_TIMEZONE,
  formatDateInTimeZone,
  getPreviousDateStr
} from './attendance';

export const RESPONSABILIDAD_ON_TIME_XP = 5;
export const MAX_MANUAL_MISSION_XP = 10000;

export type MissionThermometerEvent =
  | 'task_delivery'
  | 'task_approval'
  | 'streak_milestone';

export interface EvaluateMissionDeliveryParams {
  nowMillis: number;
  missionEndMillis: number | null;
  timeZone?: string;
}

export interface MissionDeliveryEvaluation {
  isOnTime: boolean;
  deliveryDate: string;
  previousDate: string;
  responsabilidadXp: number;
  thermometerSkillType: 'responsabilidad';
}

export interface CalculateTaskXpRewardParams {
  taskXpValue: number;
  isOnTime: boolean;
}

export interface TaskXpRewardCalculation {
  taskXp: number;
  responsabilidadXp: number;
  thermometerSkillType: 'responsabilidad';
}

export interface CalculateMissionBonusXpParams {
  missionXpReward: number;
  customXp?: number;
}

export interface MissionBonusXpCalculation {
  missionXp: number;
}

export function mapMissionEventToThermometerSkill(
  eventType: MissionThermometerEvent
): 'responsabilidad' {
  switch (eventType) {
    case 'task_delivery':
    case 'task_approval':
    case 'streak_milestone':
      return 'responsabilidad';
  }
}

export function evaluateMissionDelivery(
  params: EvaluateMissionDeliveryParams
): MissionDeliveryEvaluation {
  const { nowMillis, missionEndMillis, timeZone = DEFAULT_ATTENDANCE_TIMEZONE } = params;
  const isOnTime = missionEndMillis === null ? true : nowMillis <= missionEndMillis;
  const deliveryDate = formatDateInTimeZone(new Date(nowMillis), timeZone);
  const previousDate = getPreviousDateStr(deliveryDate);
  const thermometerSkillType = mapMissionEventToThermometerSkill('task_delivery');

  return {
    isOnTime,
    deliveryDate,
    previousDate,
    responsabilidadXp: isOnTime ? RESPONSABILIDAD_ON_TIME_XP : 0,
    thermometerSkillType
  };
}

export function calculateTaskXpReward(
  params: CalculateTaskXpRewardParams
): TaskXpRewardCalculation {
  const { taskXpValue, isOnTime } = params;
  if (!Number.isSafeInteger(taskXpValue) || taskXpValue < 0) {
    throw new Error('El XP de la tarea debe ser un entero no negativo.');
  }

  return {
    taskXp: taskXpValue,
    responsabilidadXp: isOnTime ? RESPONSABILIDAD_ON_TIME_XP : 0,
    thermometerSkillType: mapMissionEventToThermometerSkill('task_approval')
  };
}

export function calculateMissionBonusXp(
  params: CalculateMissionBonusXpParams
): MissionBonusXpCalculation {
  const { missionXpReward, customXp } = params;
  if (customXp !== undefined) {
    if (
      !Number.isSafeInteger(customXp) ||
      customXp <= 0 ||
      customXp > MAX_MANUAL_MISSION_XP
    ) {
      throw new Error(
        `El XP manual de misión debe ser un entero entre 1 y ${MAX_MANUAL_MISSION_XP}.`
      );
    }
    return { missionXp: customXp };
  }

  if (!Number.isSafeInteger(missionXpReward) || missionXpReward <= 0) {
    throw new Error('La recompensa XP de la misión debe ser un entero positivo.');
  }
  return { missionXp: missionXpReward };
}

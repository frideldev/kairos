export type StreakTrigger = 'qr' | 'daily_mission' | 'mission_delivery';

export interface StreakActivityEntry {
  date: string;                                              // "YYYY-MM-DD"
  triggers: StreakTrigger[];                                 // qué contó ese día
  justified: boolean;                                        // día con justificación activa
  shield_used: boolean;                                      // escudo consumido ese día
}

export interface StreakData {
  current_streak: number;          // días consecutivos activos
  longest_streak: number;          // récord histórico
  last_streak_date: string;        // "YYYY-MM-DD" — último día que sumó a racha

  streak_shield_count: number;     // escudos disponibles (máx 3)
  shield_purchases_total?: number;
  shield_active_until?: string;    // ISO date — si hay un escudo activo ahora
  shield_used_dates: string[];     // historial de fechas en que se usó escudo

  milestones_reached: number[];    // ej: [7, 14, 30]
  total_streak_days: number;       // suma histórica de todos los días de racha

  // Últimos 60 días para heatmap (~3KB, vive dentro del doc users)
  activity_log: StreakActivityEntry[];
}

export const SHIELD_COST_XP = 100;
export const SHIELD_ACTIVE_DAYS = 2;
export const MAX_SHIELDS = 3;

const MILESTONE_DAYS = [7, 14, 30, 60, 100, 200, 365];
const ACTIVITY_LOG_MAX = 60;

export interface CourseStreakUpdate {
  data: StreakData;
  newMilestones: number[];
  changed: boolean;
}

function trimActivityLog(log: StreakActivityEntry[]): StreakActivityEntry[] {
  return [...log]
    .sort((left, right) => right.date.localeCompare(left.date))
    .slice(0, ACTIVITY_LOG_MAX);
}

export function applyCourseStreakActivity(
  streak: StreakData,
  trigger: StreakTrigger,
  today: string,
  yesterday: string,
  shieldActive: boolean
): CourseStreakUpdate {
  const log = [...streak.activity_log];
  const existingIndex = log.findIndex(entry => entry.date === today);

  if (existingIndex >= 0) {
    if (log[existingIndex].triggers.includes(trigger)) {
      return { data: streak, newMilestones: [], changed: false };
    }
    log[existingIndex] = {
      ...log[existingIndex],
      triggers: [...log[existingIndex].triggers, trigger]
    };
    return {
      data: { ...streak, activity_log: trimActivityLog(log) },
      newMilestones: [],
      changed: true
    };
  }

  let currentStreak = streak.current_streak;
  let totalStreakDays = streak.total_streak_days;
  let shieldUsed = false;

  if (!streak.last_streak_date || streak.last_streak_date === yesterday) {
    currentStreak += 1;
    totalStreakDays += 1;
  } else if (shieldActive) {
    currentStreak += 1;
    totalStreakDays += 1;
    shieldUsed = true;
  } else {
    currentStreak = 1;
    totalStreakDays += 1;
  }

  const milestones = [...streak.milestones_reached];
  const newMilestones: number[] = [];
  for (const milestone of MILESTONE_DAYS) {
    if (currentStreak >= milestone && !milestones.includes(milestone)) {
      milestones.push(milestone);
      newMilestones.push(milestone);
    }
  }
  log.push({
    date: today,
    triggers: [trigger],
    justified: false,
    shield_used: shieldUsed
  });

  return {
    data: {
      ...streak,
      current_streak: currentStreak,
      longest_streak: Math.max(streak.longest_streak, currentStreak),
      last_streak_date: today,
      total_streak_days: totalStreakDays,
      milestones_reached: milestones,
      activity_log: trimActivityLog(log)
    },
    newMilestones,
    changed: true
  };
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    throw new Error(`Fecha inválida: ${dateStr}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    throw new Error(`Fecha inválida: ${dateStr}`);
  }
  utcDate.setUTCDate(utcDate.getUTCDate() + days);
  const nextYear = utcDate.getUTCFullYear();
  const nextMonth = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const nextDay = String(utcDate.getUTCDate()).padStart(2, '0');
  return `${nextYear}-${nextMonth}-${nextDay}`;
}

export function isShieldActiveOnDate(
  shieldActiveUntil: string | undefined,
  today: string
): boolean {
  return Boolean(shieldActiveUntil && shieldActiveUntil >= today);
}

export function applyJustifiedDayToStreak(
  streak: StreakData,
  date: string,
  justified: boolean
): StreakData {
  const log = [...streak.activity_log];
  const index = log.findIndex(entry => entry.date === date);

  if (index >= 0) {
    log[index] = { ...log[index], justified };
  } else if (justified) {
    log.push({ date, triggers: [], justified: true, shield_used: false });
  }

  return {
    ...streak,
    activity_log: trimActivityLog(log)
  };
}

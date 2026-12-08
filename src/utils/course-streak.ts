import type { StreakData, StreakActivityEntry } from '../types/user.types';
import type { StreakTrigger } from '../services/streak.service';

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

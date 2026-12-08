import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  Timestamp,
  where
} from 'firebase/firestore';
import { FEATURE_FLAGS } from '../config/features';
import { db } from '../config/firebase';
import { streaksCfService } from './streaks-cf.service';
import type { StreakData, StreakActivityEntry, StreakTrigger } from '../../shared/domain/course-streak';
import { applyCourseStreakActivity } from '../../shared/domain/course-streak';
import { courseXPEntry, courseXPEntryRef } from './course-xp.service';

export type { StreakTrigger };
export type CourseStreakRecord = StreakData & {
  user_id: string;
  course_id: string;
};

const SHIELD_COST_XP = 100;
const SHIELD_ACTIVE_DAYS = 2;
const MAX_SHIELDS = 3;
const STREAKS = 'user_streaks';

function toDateStr(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function streakRef(userId: string, courseId: string) {
  return doc(db, STREAKS, `${userId}_${courseId}`);
}

function shieldIsActive(streak: StreakData): boolean {
  return Boolean(
    streak.shield_active_until &&
    streak.shield_active_until >= toDateStr(new Date())
  );
}

export const DEFAULT_STREAK_DATA: StreakData = {
  current_streak: 0,
  longest_streak: 0,
  last_streak_date: '',
  streak_shield_count: 0,
  shield_purchases_total: 0,
  shield_used_dates: [],
  milestones_reached: [],
  total_streak_days: 0,
  activity_log: []
};

export class StreakService {
  private static USERS = 'users';

  static async getStreakValueId(courseId: string): Promise<string | null> {
    const course = await getDoc(doc(db, 'courses', courseId));
    if (!course.exists()) throw new Error('No se encontró el curso de la racha.');
    const valueId = course.data().streak_value_id;
    return typeof valueId === 'string' && valueId.length > 0 ? valueId : null;
  }

  static async registerActivity(
    trigger: StreakTrigger,
    userId: string,
    courseId: string,
    valueId?: string
  ): Promise<{ newMilestones: number[] }> {
    if (!courseId || (trigger === 'daily_mission' && !valueId)) {
      return { newMilestones: [] };
    }

    try {
      const today = toDateStr(new Date());
      const yesterdayDate = new Date();
      yesterdayDate.setDate(yesterdayDate.getDate() - 1);
      const yesterday = toDateStr(yesterdayDate);
      const reference = streakRef(userId, courseId);
      const now = Timestamp.now();

      return await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(reference);
        const stored = snapshot.exists() ? snapshot.data() : {};
        const streak: StreakData = {
          ...DEFAULT_STREAK_DATA,
          ...stored
        };
        const update = applyCourseStreakActivity(
          streak,
          trigger,
          today,
          yesterday,
          shieldIsActive(streak)
        );
        if (!update.changed) {
          return { newMilestones: [] };
        }
        transaction.set(reference, {
          ...update.data,
          user_id: userId,
          course_id: courseId,
          created_at: stored.created_at ?? now,
          updated_at: now
        });

        return { newMilestones: update.newMilestones };
      });
    } catch (error) {
      console.error('StreakService.registerActivity error:', error);
      return { newMilestones: [] };
    }
  }

  static async markDayJustified(
    userId: string,
    courseId: string,
    date: string
  ): Promise<void> {
    const reference = streakRef(userId, courseId);
    const now = Timestamp.now();
    await runTransaction(db, async transaction => {
      const snapshot = await transaction.get(reference);
      const stored = snapshot.exists() ? snapshot.data() : {};
      const streak: StreakData = { ...DEFAULT_STREAK_DATA, ...stored };
      const log: StreakActivityEntry[] = [...streak.activity_log];
      const index = log.findIndex(entry => entry.date === date);

      if (index >= 0) {
        log[index] = { ...log[index], justified: true };
      } else {
        log.push({ date, triggers: [], justified: true, shield_used: false });
      }

      transaction.set(reference, {
        ...streak,
        user_id: userId,
        course_id: courseId,
        activity_log: log
          .sort((left, right) => right.date.localeCompare(left.date))
          .slice(0, 60),
        created_at: stored.created_at ?? now,
        updated_at: now
      });
    });
  }

  static async buyShield(
    userId: string,
    courseId: string
  ): Promise<{ success: boolean; message: string }> {
    if (FEATURE_FLAGS.USE_CF_STREAKS) {
      return streaksCfService.buyShield(courseId);
    }

    try {
      const userReference = doc(db, this.USERS, userId);
      const reference = streakRef(userId, courseId);

      return await runTransaction(db, async transaction => {
        const [userSnapshot, streakSnapshot] = await Promise.all([
          transaction.get(userReference),
          transaction.get(reference)
        ]);
        if (!userSnapshot.exists()) {
          return { success: false, message: 'Usuario no encontrado' };
        }

        const user = userSnapshot.data();
        const streak: StreakData = {
          ...DEFAULT_STREAK_DATA,
          ...(streakSnapshot.exists() ? streakSnapshot.data() : {})
        };
        const xp = user.xp_total ?? 0;

        if (xp < SHIELD_COST_XP) {
          return {
            success: false,
            message: `Necesitas ${SHIELD_COST_XP} XP para comprar un escudo`
          };
        }
        if (streak.streak_shield_count >= MAX_SHIELDS) {
          return { success: false, message: 'Ya tienes el máximo de 3 escudos' };
        }

        const now = Timestamp.now();
        const purchaseNumber = (streak.shield_purchases_total ?? 0) + 1;
        const eventId = `shield_${userId}_${courseId}_${purchaseNumber}`;
        const eventRef = courseXPEntryRef(eventId);
        const eventSnapshot = await transaction.get(eventRef);
        if (eventSnapshot.exists()) {
          throw new Error('El evento de compra del escudo ya existe.');
        }
        transaction.update(userReference, {
          xp_total: xp - SHIELD_COST_XP,
          last_course_xp_event_id: eventId,
          last_streak_shield_purchase_course_id: courseId,
          updated_at: now
        });
        transaction.set(reference, {
          ...streak,
          user_id: userId,
          course_id: courseId,
          shield_purchases_total: purchaseNumber,
          streak_shield_count: streak.streak_shield_count + 1,
          created_at: streakSnapshot.exists()
            ? streakSnapshot.data().created_at ?? now
            : now,
          updated_at: now
        });
        transaction.set(eventRef, courseXPEntry(
          userId,
          courseId,
          -SHIELD_COST_XP,
          'streak_shield',
          eventId,
          userId
        ));
        return {
          success: true,
          message: `¡Escudo adquirido! Tienes ${streak.streak_shield_count + 1} escudo(s)`
        };
      });
    } catch (error) {
      console.error('StreakService.buyShield error:', error);
      return { success: false, message: 'Error al comprar el escudo' };
    }
  }

  static async activateShield(
    userId: string,
    courseId: string
  ): Promise<{ success: boolean; message: string }> {
    if (FEATURE_FLAGS.USE_CF_STREAKS) {
      return streaksCfService.activateShield(courseId);
    }

    try {
      const reference = streakRef(userId, courseId);
      return await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(reference);
        if (!snapshot.exists()) {
          return { success: false, message: 'No tienes escudos disponibles' };
        }

        const stored = snapshot.data();
        const streak: StreakData = { ...DEFAULT_STREAK_DATA, ...stored };
        if (streak.streak_shield_count <= 0) {
          return { success: false, message: 'No tienes escudos disponibles' };
        }
        if (shieldIsActive(streak)) {
          return { success: false, message: 'Ya tienes un escudo activo' };
        }

        const until = new Date();
        until.setDate(until.getDate() + SHIELD_ACTIVE_DAYS);
        const untilDate = toDateStr(until);
        const today = toDateStr(new Date());
        const now = Timestamp.now();

        transaction.update(reference, {
          streak_shield_count: streak.streak_shield_count - 1,
          shield_active_until: untilDate,
          shield_used_dates: [...streak.shield_used_dates, today],
          updated_at: now
        });
        return {
          success: true,
          message: `¡Escudo activado! Tu racha está protegida por 48 horas (hasta ${untilDate})`
        };
      });
    } catch (error) {
      console.error('StreakService.activateShield error:', error);
      return { success: false, message: 'Error al activar el escudo' };
    }
  }

  static async getStreakData(
    userId: string,
    courseId: string
  ): Promise<StreakData> {
    const snapshot = await getDoc(streakRef(userId, courseId));
    return snapshot.exists()
      ? { ...DEFAULT_STREAK_DATA, ...snapshot.data() } as StreakData
      : { ...DEFAULT_STREAK_DATA, activity_log: [] };
  }

  static async getStreaksForCourse(courseId: string): Promise<CourseStreakRecord[]> {
    const snapshot = await getDocs(query(
      collection(db, STREAKS),
      where('course_id', '==', courseId)
    ));
    return snapshot.docs.map(document => ({
      ...DEFAULT_STREAK_DATA,
      ...document.data()
    }) as CourseStreakRecord);
  }
}

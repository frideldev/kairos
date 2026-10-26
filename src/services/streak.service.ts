import { doc, getDoc, updateDoc, increment, Timestamp } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { StreakData, StreakActivityEntry } from '../types/user.types';

export type StreakTrigger = 'qr' | 'daily_mission' | 'mission_delivery';

const MILESTONE_DAYS = [7, 14, 30, 60, 100, 200, 365];
const SHIELD_COST_XP = 100;
const SHIELD_ACTIVE_DAYS = 2; // 48h
const MAX_SHIELDS = 3;
const ACTIVITY_LOG_MAX = 60;

function toDateStr(d: Date): string {
  // Use local date components — toISOString() is UTC and shifts the day in timezones behind UTC
  const year  = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day   = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function shieldIsActive(streak: StreakData): boolean {
  if (!streak.shield_active_until) return false;
  return streak.shield_active_until >= toDateStr(new Date());
}

function trimActivityLog(log: StreakActivityEntry[]): StreakActivityEntry[] {
  return log
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, ACTIVITY_LOG_MAX);
}

const DEFAULT_STREAK_DATA: StreakData = {
  current_streak: 0,
  longest_streak: 0,
  last_streak_date: '',
  streak_shield_count: 0,
  shield_used_dates: [],
  milestones_reached: [],
  total_streak_days: 0,
  activity_log: []
};

export class StreakService {
  private static USERS = 'users';

  /**
   * Registrar actividad del día actual para la racha.
   * Llamar con trigger 'qr' después de escanear QR, 'daily_mission' al completar
   * una micro-misión, y 'mission_delivery' al entregar una misión de etapa.
   * Esta función nunca lanza error — es siempre un efecto secundario no crítico.
   * Retorna los hitos de racha recién alcanzados para que el caller pueda acreditar
   * XP de Responsabilidad vía SoftSkillService.awardStreakMilestoneXP().
   */
  static async registerActivity(
    trigger: StreakTrigger,
    userId: string,
    _courseId: string
  ): Promise<{ newMilestones: number[] }> {
    try {
      const today = toDateStr(new Date());
      const yesterdayDate = new Date();
      yesterdayDate.setDate(yesterdayDate.getDate() - 1);
      const yesterday = toDateStr(yesterdayDate);

      const userRef = doc(db, this.USERS, userId);
      const snap = await getDoc(userRef);
      if (!snap.exists()) return { newMilestones: [] };

      const userData = snap.data();
      const streak: StreakData = {
        ...DEFAULT_STREAK_DATA,
        ...(userData.streak_data ?? {})
      };

      const log: StreakActivityEntry[] = [...(streak.activity_log ?? [])];

      // Si ya se registró actividad hoy, solo agregar el trigger al log
      const existingIdx = log.findIndex(e => e.date === today);
      if (existingIdx >= 0) {
        if (!log[existingIdx].triggers.includes(trigger)) {
          log[existingIdx] = {
            ...log[existingIdx],
            triggers: [...log[existingIdx].triggers, trigger]
          };
        }
        await updateDoc(userRef, {
          'streak_data.activity_log': trimActivityLog(log),
          updated_at: Timestamp.now()
        });
        return { newMilestones: [] };
      }

      // Nuevo día — calcular impacto en racha
      let newStreak = streak.current_streak;
      let newTotal = streak.total_streak_days;
      let shieldUsed = false;

      if (!streak.last_streak_date || streak.last_streak_date === yesterday) {
        // Día consecutivo (o primer día de la racha)
        newStreak += 1;
        newTotal += 1;
      } else {
        // Se perdió al menos un día
        if (shieldIsActive(streak)) {
          // Escudo activo — la racha se mantiene
          newStreak += 1;
          newTotal += 1;
          shieldUsed = true;
        } else {
          // Sin escudo — se reinicia la racha
          newStreak = 1;
          newTotal += 1;
        }
      }

      // Verificar hitos alcanzados y detectar los nuevos
      const prevMilestones = [...(streak.milestones_reached ?? [])];
      const milestones = [...prevMilestones];
      const newMilestones: number[] = [];
      for (const m of MILESTONE_DAYS) {
        if (newStreak >= m && !milestones.includes(m)) {
          milestones.push(m);
          newMilestones.push(m);
        }
      }

      log.push({
        date: today,
        triggers: [trigger],
        justified: false,
        shield_used: shieldUsed
      });

      const newStreakData: StreakData = {
        ...streak,
        current_streak: newStreak,
        longest_streak: Math.max(streak.longest_streak, newStreak),
        last_streak_date: today,
        total_streak_days: newTotal,
        milestones_reached: milestones,
        activity_log: trimActivityLog(log)
      };

      await updateDoc(userRef, {
        streak_data: newStreakData,
        updated_at: Timestamp.now()
      });

      return { newMilestones };
    } catch (err) {
      console.error('StreakService.registerActivity error:', err);
      // Nunca lanzar — la racha nunca debe bloquear el flujo principal
      return { newMilestones: [] };
    }
  }

  /**
   * Comprar un escudo de racha (cuesta SHIELD_COST_XP de xp_total).
   * Máximo MAX_SHIELDS en inventario.
   */
  static async buyShield(
    userId: string
  ): Promise<{ success: boolean; message: string }> {
    try {
      const userRef = doc(db, this.USERS, userId);
      const snap = await getDoc(userRef);
      if (!snap.exists()) return { success: false, message: 'Usuario no encontrado' };

      const data = snap.data();
      const xp: number = data.xp_total ?? 0;
      const shields: number = data.streak_data?.streak_shield_count ?? 0;

      if (xp < SHIELD_COST_XP) {
        return { success: false, message: `Necesitas ${SHIELD_COST_XP} XP para comprar un escudo` };
      }
      if (shields >= MAX_SHIELDS) {
        return { success: false, message: 'Ya tienes el máximo de 3 escudos' };
      }

      await updateDoc(userRef, {
        xp_total: increment(-SHIELD_COST_XP),
        'streak_data.streak_shield_count': increment(1),
        updated_at: Timestamp.now()
      });

      return { success: true, message: `¡Escudo adquirido! Tienes ${shields + 1} escudo(s)` };
    } catch (err) {
      console.error('StreakService.buyShield error:', err);
      return { success: false, message: 'Error al comprar el escudo' };
    }
  }

  /**
   * Activar un escudo del inventario (protege la racha por SHIELD_ACTIVE_DAYS días).
   * Solo puede haber un escudo activo a la vez.
   */
  static async activateShield(
    userId: string
  ): Promise<{ success: boolean; message: string }> {
    try {
      const userRef = doc(db, this.USERS, userId);
      const snap = await getDoc(userRef);
      if (!snap.exists()) return { success: false, message: 'Usuario no encontrado' };

      const data = snap.data();
      const streak: StreakData = {
        ...DEFAULT_STREAK_DATA,
        ...(data.streak_data ?? {})
      };

      if (streak.streak_shield_count <= 0) {
        return { success: false, message: 'No tienes escudos disponibles' };
      }
      if (shieldIsActive(streak)) {
        return { success: false, message: 'Ya tienes un escudo activo' };
      }

      const until = new Date();
      until.setDate(until.getDate() + SHIELD_ACTIVE_DAYS);
      const untilStr = toDateStr(until);

      const today = toDateStr(new Date());
      const usedDates = [...(streak.shield_used_dates ?? []), today];

      await updateDoc(userRef, {
        'streak_data.streak_shield_count': increment(-1),
        'streak_data.shield_active_until': untilStr,
        'streak_data.shield_used_dates': usedDates,
        updated_at: Timestamp.now()
      });

      return {
        success: true,
        message: `¡Escudo activado! Tu racha está protegida por 48 horas (hasta ${untilStr})`
      };
    } catch (err) {
      console.error('StreakService.activateShield error:', err);
      return { success: false, message: 'Error al activar el escudo' };
    }
  }

  /**
   * Obtener los datos de racha de un usuario.
   */
  static async getStreakData(userId: string): Promise<StreakData | null> {
    try {
      const snap = await getDoc(doc(db, this.USERS, userId));
      if (!snap.exists()) return null;
      return snap.data().streak_data ?? null;
    } catch (err) {
      console.error('StreakService.getStreakData error:', err);
      return null;
    }
  }
}

import {
  collection,
  doc,
  addDoc,
  updateDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  Timestamp,
  increment,
  runTransaction
} from 'firebase/firestore';
import { db } from '../config/firebase';
import type {
  DailyMission,
  DailyMissionCompletion,
  CreateDailyMission,
  CompleteDailyMission,
  PendingDailyMissionCompletion
} from '../types/daily-mission.types';
import { StreakService } from './streak.service';
import { SoftSkillService } from './soft-skill.service';

function todayStr(): string {
  // Use local date components — toISOString() is UTC and shifts the day in timezones behind UTC
  const d = new Date();
  const year  = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day   = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export class DailyMissionService {
  static MISSIONS = 'daily_missions';
  static COMPLETIONS = 'daily_mission_completions';

  // ─── Teacher: CRUD ────────────────────────────────────────────────────────

  static async createMission(
    data: CreateDailyMission,
    createdBy: string
  ): Promise<string> {
    const missionData = {
      ...data,
      created_by: createdBy,
      xp_reward: data.xp_reward ?? 5,
      is_active: true,
      created_at: Timestamp.now(),
      updated_at: Timestamp.now()
    };
    const ref = await addDoc(collection(db, this.MISSIONS), missionData);
    return ref.id;
  }

  static async updateMission(
    missionId: string,
    data: Partial<CreateDailyMission>
  ): Promise<void> {
    await updateDoc(doc(db, this.MISSIONS, missionId), {
      ...data,
      updated_at: Timestamp.now()
    });
  }

  static async deactivateMission(missionId: string): Promise<void> {
    await updateDoc(doc(db, this.MISSIONS, missionId), {
      is_active: false,
      updated_at: Timestamp.now()
    });
  }

  static async getMissionById(missionId: string): Promise<DailyMission | null> {
    const snap = await getDoc(doc(db, this.MISSIONS, missionId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as DailyMission;
  }

  static async getMissionsByCourseAndDate(
    courseId: string,
    date: string
  ): Promise<DailyMission[]> {
    const q = query(
      collection(db, this.MISSIONS),
      where('course_id', '==', courseId),
      where('day_date', '==', date),
      where('is_active', '==', true),
      orderBy('created_at', 'asc')
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as DailyMission));
  }

  // ─── Student: get today's missions ──────────────────────────────────────

  static async getTodayMissions(courseId: string): Promise<DailyMission[]> {
    return this.getMissionsByCourseAndDate(courseId, todayStr());
  }

  // ─── Student: completions ───────────────────────────────────────────────

  static async getCompletionsByUser(
    userId: string,
    courseId: string
  ): Promise<DailyMissionCompletion[]> {
    const q = query(
      collection(db, this.COMPLETIONS),
      where('user_id', '==', userId),
      where('course_id', '==', courseId),
      orderBy('completed_at', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as DailyMissionCompletion));
  }

  // ─── Student: complete a mission ─────────────────────────────────────────

  static async completeMission(
    data: CompleteDailyMission
  ): Promise<{ success: boolean; message: string; completionId?: string }> {
    try {
      // 1. Obtener misión
      const missionSnap = await getDoc(doc(db, this.MISSIONS, data.daily_mission_id));
      if (!missionSnap.exists()) {
        return { success: false, message: 'Misión no encontrada' };
      }
      const mission = { id: missionSnap.id, ...missionSnap.data() } as DailyMission;

      if (!mission.is_active) {
        return { success: false, message: 'Esta misión ya no está disponible' };
      }

      // 2. Verificar fecha
      const today = todayStr();
      const isLate = mission.day_date !== today;
      if (isLate && !mission.allow_late_submission) {
        return { success: false, message: 'Esta misión ya no acepta entregas' };
      }

      // 3. Verificar completitud previa
      const existingQ = query(
        collection(db, this.COMPLETIONS),
        where('user_id', '==', data.user_id),
        where('daily_mission_id', '==', data.daily_mission_id)
      );
      const existingSnap = await getDocs(existingQ);

      if (!existingSnap.empty) {
        const prev = existingSnap.docs[0].data() as DailyMissionCompletion;
        if (prev.approval_status !== 'rejected') {
          return { success: false, message: 'Ya completaste esta misión' };
        }
        if (prev.retry_count >= 2) {
          return { success: false, message: 'Has alcanzado el límite de intentos (3)' };
        }
      }

      // 4. Preparar datos de la completitud
      const xpReward = mission.xp_reward ?? 5;
      const isAutoApproved = !mission.requires_approval;
      const retryCount = existingSnap.empty
        ? 0
        : (existingSnap.docs[0].data().retry_count ?? 0) + 1;

      // La racha siempre se acredita al enviar (no al aprobar)
      const contributesToStreak = !isLate;

      const completionBase: Omit<DailyMissionCompletion, 'id'> = {
        user_id: data.user_id,
        daily_mission_id: data.daily_mission_id,
        course_id: mission.course_id,
        stage_id: mission.stage_id,
        world_id: mission.world_id,
        approval_status: isAutoApproved ? 'auto_approved' : 'pending_approval',
        retry_count: retryCount,
        xp_earned: isAutoApproved ? xpReward : 0,
        ...(isAutoApproved ? {} : { xp_pending: xpReward }),
        streak_credited_at_submission: contributesToStreak,
        contributed_to_streak: contributesToStreak,
        is_late_submission: isLate,
        is_session_linked: mission.is_session_linked,
        completed_at: Timestamp.now(),
        created_at: Timestamp.now(),
        updated_at: Timestamp.now(),
        ...(data.response_text !== undefined && { response_text: data.response_text }),
        ...(data.response_rating !== undefined && { response_rating: data.response_rating }),
        ...(data.response_option !== undefined && { response_option: data.response_option })
      };

      // 5. Guardar completitud (con XP atómico si es auto-aprobada)
      let completionId = '';

      if (isAutoApproved && xpReward > 0) {
        const completionRef = doc(collection(db, this.COMPLETIONS));
        completionId = completionRef.id;
        await runTransaction(db, async (transaction) => {
          transaction.set(completionRef, completionBase);
          transaction.update(doc(db, 'users', data.user_id), {
            xp_total: increment(xpReward),
            updated_at: Timestamp.now()
          });
        });
      } else {
        const ref = await addDoc(collection(db, this.COMPLETIONS), completionBase);
        completionId = ref.id;
      }

      // 6. Acreditar XP de Responsabilidad + milestones de racha (efectos secundarios, no bloquean)
      if (contributesToStreak && mission.world_id) {
        // 6a. Responsabilidad XP por misión de bitácora a tiempo (+5 XP)
        await SoftSkillService.updateResponsabilidadXP(
          data.user_id,
          mission.course_id,
          mission.world_id,
          mission.id,
          true, // isOnTime
          mission.stage_id ?? null
        );

        // 6b. Racha y posibles hitos
        const { newMilestones } = await StreakService.registerActivity(
          'daily_mission', data.user_id, mission.course_id
        );
        for (const milestone of newMilestones) {
          await SoftSkillService.awardStreakMilestoneXP(
            data.user_id, mission.course_id, mission.world_id, milestone
          );
        }
      } else if (contributesToStreak) {
        // Sin world_id solo registrar racha
        await StreakService.registerActivity('daily_mission', data.user_id, mission.course_id);
      }

      return {
        success: true,
        message: isAutoApproved
          ? `¡Misión completada! +${xpReward} XP`
          : '¡Respuesta enviada! Pendiente de revisión del docente',
        completionId
      };
    } catch (err) {
      console.error('DailyMissionService.completeMission error:', err);
      return { success: false, message: 'Error al completar la misión' };
    }
  }

  // ─── Teacher: approve / reject ──────────────────────────────────────────

  static async approveMission(
    completionId: string,
    docenteId: string
  ): Promise<void> {
    const completionSnap = await getDoc(doc(db, this.COMPLETIONS, completionId));
    if (!completionSnap.exists()) throw new Error('Completion not found');

    const completion = { id: completionSnap.id, ...completionSnap.data() } as DailyMissionCompletion;
    const xp = completion.xp_pending ?? 0;

    await runTransaction(db, async (transaction) => {
      transaction.update(doc(db, this.COMPLETIONS, completionId), {
        approval_status: 'approved',
        approved_by: docenteId,
        approved_at: Timestamp.now(),
        xp_earned: xp,
        xp_pending: 0,
        updated_at: Timestamp.now()
      });

      if (xp > 0) {
        transaction.update(doc(db, 'users', completion.user_id), {
          xp_total: increment(xp),
          updated_at: Timestamp.now()
        });
      }
    });

    // Si la racha no se acreditó al enviar, acreditarla ahora + responsabilidad + milestones
    if (!completion.streak_credited_at_submission && completion.world_id) {
      const { newMilestones } = await StreakService.registerActivity(
        'daily_mission', completion.user_id, completion.course_id
      );
      // Responsabilidad XP por entrega tardía aprobada (entrega a destiempo pero aprobada = 0 XP de responsabilidad)
      // Solo acreditar racha, no XP de responsabilidad (la entrega fue tarde)
      for (const milestone of newMilestones) {
        await SoftSkillService.awardStreakMilestoneXP(
          completion.user_id, completion.course_id, completion.world_id, milestone
        );
      }
    } else if (!completion.streak_credited_at_submission) {
      await StreakService.registerActivity('daily_mission', completion.user_id, completion.course_id);
    }
  }

  static async rejectMission(
    completionId: string,
    docenteId: string,
    reason: string
  ): Promise<void> {
    await updateDoc(doc(db, this.COMPLETIONS, completionId), {
      approval_status: 'rejected',
      approved_by: docenteId,
      approved_at: Timestamp.now(),
      rejection_reason: reason,
      updated_at: Timestamp.now()
    });
  }

  // ─── Teacher: completions by mission ────────────────────────────────────

  static async getCompletionsByMission(
    missionId: string
  ): Promise<DailyMissionCompletion[]> {
    const q = query(
      collection(db, this.COMPLETIONS),
      where('daily_mission_id', '==', missionId),
      orderBy('completed_at', 'asc')
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as DailyMissionCompletion));
  }

  // ─── Teacher: pending completions list ──────────────────────────────────

  static async getPendingCompletions(
    courseId: string
  ): Promise<PendingDailyMissionCompletion[]> {
    const q = query(
      collection(db, this.COMPLETIONS),
      where('course_id', '==', courseId),
      where('approval_status', '==', 'pending_approval'),
      orderBy('completed_at', 'desc')
    );
    const snap = await getDocs(q);
    const completions = snap.docs.map(
      d => ({ id: d.id, ...d.data() } as DailyMissionCompletion)
    );

    // Enriquecer con datos de la misión (batched)
    const missionIds = [...new Set(completions.map(c => c.daily_mission_id))];
    const missionsMap: Record<string, DailyMission> = {};
    await Promise.all(
      missionIds.map(async (id) => {
        const s = await getDoc(doc(db, this.MISSIONS, id));
        if (s.exists()) missionsMap[id] = { id: s.id, ...s.data() } as DailyMission;
      })
    );

    return completions.map(c => ({
      ...c,
      student_name: '', // el llamador debe enriquecer con datos del usuario si lo necesita
      mission_title: missionsMap[c.daily_mission_id]?.title ?? '',
      mission_value_tag: missionsMap[c.daily_mission_id]?.value_tag ?? ''
    }));
  }
}

import {
  collection,
  collectionGroup,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  Timestamp,
  increment,
  runTransaction,
  deleteField,
  writeBatch
} from 'firebase/firestore';
import { db } from '../config/firebase';
import type {
  DailyMission,
  DailyMissionCompletion,
  CreateDailyMission,
  CompleteDailyMission,
  PendingDailyMissionCompletion,
  DailyMissionAudience
} from '../types/daily-mission.types';
import { FEATURE_FLAGS } from '../config/features';
import { dailyMissionCfService } from './daily-mission-cf.service';
import { StreakService } from './streak.service';
import { SoftSkillService } from './soft-skill.service';
import { courseXPEntry, courseXPEntryRef } from './course-xp.service';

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
    const { assigned_student_ids = [], ...missionFields } = data;
    this.validateAudience(data.audience_type, assigned_student_ids);
    const isSelectedAudience = data.audience_type === 'selected';
    const missionRef = doc(collection(db, this.MISSIONS));
    const missionData = {
      ...missionFields,
      audience_ready: !isSelectedAudience,
      ...(isSelectedAudience ? { pending_student_ids: assigned_student_ids } : {}),
      created_by: createdBy,
      xp_reward: data.xp_reward ?? 5,
      is_active: true,
      created_at: Timestamp.now(),
      updated_at: Timestamp.now()
    };
    await setDoc(missionRef, missionData);
    if (isSelectedAudience) {
      await this.publishAudience(
        missionRef,
        missionRef.id,
        data.course_id,
        data.day_date,
        data.audience_type,
        assigned_student_ids
      );
    }
    return missionRef.id;
  }

  static async updateMission(
    missionId: string,
    data: Partial<CreateDailyMission>
  ): Promise<void> {
    const missionRef = doc(db, this.MISSIONS, missionId);
    const missionSnapshot = await getDoc(missionRef);
    if (!missionSnapshot.exists()) throw new Error('Misión no encontrada');

    const currentMission = missionSnapshot.data() as DailyMission;
    const audienceType =
      data.audience_type ?? currentMission.audience_type ?? 'course';
    const assignedStudentIds = audienceType === 'selected'
      ? [...new Set(data.assigned_student_ids ?? await this.getAssignedStudentIds(missionId))]
      : [];
    this.validateAudience(audienceType, assignedStudentIds);
    const missionFields: Partial<CreateDailyMission> = { ...data };
    delete missionFields.assigned_student_ids;
    delete missionFields.audience_type;

    await updateDoc(missionRef, {
      ...missionFields,
      audience_type: audienceType,
      audience_ready: false,
      ...(audienceType === 'selected'
        ? { pending_student_ids: assignedStudentIds }
        : { pending_student_ids: deleteField() }),
      updated_at: Timestamp.now()
    });

    await this.publishAudience(
      missionRef,
      missionId,
      data.course_id ?? currentMission.course_id,
      data.day_date ?? currentMission.day_date,
      audienceType,
      assignedStudentIds
    );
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

  static async getStudentMissionsByCourseAndDate(
    courseId: string,
    date: string,
    userId: string,
    historicalMissionIds: string[] = []
  ): Promise<DailyMission[]> {
    const courseMissionsQuery = query(
      collection(db, this.MISSIONS),
      where('course_id', '==', courseId),
      where('day_date', '==', date),
      where('is_active', '==', true),
      where('audience_type', '==', 'course'),
      where('audience_ready', '==', true),
      orderBy('created_at', 'asc')
    );
    const assignmentsQuery = query(
      collectionGroup(db, 'assignees'),
      where('course_id', '==', courseId),
      where('student_id', '==', userId),
      where('day_date', '==', date),
      where('is_active', '==', true),
      where('audience_ready', '==', true)
    );
    const [courseMissions, assignments] = await Promise.all([
      getDocs(courseMissionsQuery),
      getDocs(assignmentsQuery)
    ]);

    const missions = new Map<string, DailyMission>();
    courseMissions.docs.forEach(snapshot => {
      missions.set(snapshot.id, {
        id: snapshot.id,
        ...snapshot.data(),
        student_can_submit: true
      } as DailyMission);
    });

    const assignedMissionIds = [...new Set(
      assignments.docs.map(assignment => assignment.data().mission_id as string)
    )];
    const assignedMissions = await Promise.all(
      assignedMissionIds.map(missionId => this.getMissionById(missionId))
    );
    assignedMissions.forEach(mission => {
      if (
        mission?.course_id === courseId &&
        mission.day_date === date &&
        mission.is_active
      ) {
        missions.set(mission.id, { ...mission, student_can_submit: true });
      }
    });

    const missingHistoricalIds = [...new Set(historicalMissionIds)]
      .filter(missionId => !missions.has(missionId));
    const historicalMissions = await Promise.all(
      missingHistoricalIds.map(missionId => this.getMissionById(missionId))
    );
    historicalMissions.forEach(mission => {
      if (mission?.course_id === courseId && mission.day_date === date) {
        missions.set(mission.id, { ...mission, student_can_submit: false });
      }
    });

    return [...missions.values()].sort((left, right) =>
      (left.created_at?.toMillis?.() ?? 0) - (right.created_at?.toMillis?.() ?? 0)
    );
  }

  static async getAssignedStudentIds(missionId: string): Promise<string[]> {
    const missionSnapshot = await getDoc(doc(db, this.MISSIONS, missionId));
    if (!missionSnapshot.exists()) throw new Error('Misión no encontrada');
    const mission = missionSnapshot.data() as DailyMission;
    if (mission.audience_ready === false) {
      return mission.pending_student_ids ?? [];
    }
    if ((mission.audience_type ?? 'course') !== 'selected') return [];

    const assignments = await getDocs(query(
      collection(db, this.MISSIONS, missionId, 'assignees'),
      where('is_active', '==', true)
    ));
    return assignments.docs.map(assignment => assignment.data().student_id as string);
  }

  private static validateAudience(
    audienceType: DailyMissionAudience,
    studentIds: string[]
  ): void {
    if (audienceType === 'selected' && studentIds.length === 0) {
      throw new Error('Selecciona al menos un estudiante para una misión individual.');
    }
    if (new Set(studentIds).size !== studentIds.length || studentIds.some(id => !id.trim())) {
      throw new Error('La lista de estudiantes asignados no es válida.');
    }
  }

  private static async publishAudience(
    missionRef: ReturnType<typeof doc>,
    missionId: string,
    courseId: string,
    dayDate: string,
    audienceType: DailyMissionAudience,
    assignedStudentIds: string[]
  ): Promise<void> {
    const assignmentsRef = collection(db, this.MISSIONS, missionId, 'assignees');
    const existingAssignments = await getDocs(assignmentsRef);
    const desiredStudents = new Set(assignedStudentIds);
    const existingStudentIds = new Set<string>();

    for (const assignment of existingAssignments.docs) {
      const studentId = assignment.data().student_id as string;
      existingStudentIds.add(studentId);
      const shouldBeActive = audienceType === 'selected' && desiredStudents.has(studentId);
      const current = assignment.data();
      if (
        current.is_active !== shouldBeActive ||
        (shouldBeActive && (
          current.day_date !== dayDate ||
          current.audience_ready !== false
        ))
      ) {
        await updateDoc(assignment.ref, {
          is_active: shouldBeActive,
          ...(shouldBeActive
            ? { day_date: dayDate, audience_ready: false }
            : {}),
          updated_at: Timestamp.now()
        });
      }
    }

    if (audienceType === 'selected') {
      for (const studentId of desiredStudents) {
        if (existingStudentIds.has(studentId)) continue;
        await setDoc(doc(assignmentsRef, studentId), {
          mission_id: missionId,
          course_id: courseId,
          student_id: studentId,
          day_date: dayDate,
          is_active: true,
          audience_ready: false,
          assigned_at: Timestamp.now(),
          updated_at: Timestamp.now()
        });
      }
    }

    await updateDoc(missionRef, {
      audience_ready: true,
      pending_student_ids: deleteField(),
      updated_at: Timestamp.now()
    });

    if (audienceType === 'selected') {
      for (let offset = 0; offset < assignedStudentIds.length; offset += 400) {
        const batch = writeBatch(db);
        assignedStudentIds.slice(offset, offset + 400).forEach(studentId => {
          batch.update(doc(assignmentsRef, studentId), {
            audience_ready: true,
            updated_at: Timestamp.now()
          });
        });
        await batch.commit();
      }
    }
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
      if (FEATURE_FLAGS.USE_CF_DAILY_MISSION) {
        const result = await dailyMissionCfService.completeDailyMission(data);
        return {
          success: result.success,
          message: result.message,
          ...(result.completionId ? { completionId: result.completionId } : {})
        };
      }

      // 1. Obtener misión
      const missionSnap = await getDoc(doc(db, this.MISSIONS, data.daily_mission_id));
      if (!missionSnap.exists()) {
        return { success: false, message: 'Misión no encontrada' };
      }
      const mission = { id: missionSnap.id, ...missionSnap.data() } as DailyMission;

      if (!mission.is_active) {
        return { success: false, message: 'Esta misión ya no está disponible' };
      }
      const streakValueId = await StreakService.getStreakValueId(mission.course_id);
      const isConfiguredStreakValue = mission.value_tag === streakValueId;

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

      const contributesToStreak = !isLate && isConfiguredStreakValue;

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
        streak_eligible: isConfiguredStreakValue,
        ...(isConfiguredStreakValue
          ? { streak_value_id_at_submission: mission.value_tag }
          : {}),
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
        const eventId = `daily_${data.user_id}_${data.daily_mission_id}`;
        const eventRef = courseXPEntryRef(eventId);
        const userRef = doc(db, 'users', data.user_id);
        await runTransaction(db, async (transaction) => {
          const [eventSnapshot, userSnapshot] = await Promise.all([
            transaction.get(eventRef),
            transaction.get(userRef)
          ]);
          if (eventSnapshot.exists()) return;
          if (!userSnapshot.exists()) throw new Error('No se encontró el perfil del estudiante.');
          transaction.set(completionRef, {
            ...completionBase,
            course_xp_event_id: eventId
          });
          transaction.update(userRef, {
            xp_total: increment(xpReward),
            last_course_xp_event_id: eventId,
            updated_at: Timestamp.now()
          });
          transaction.set(eventRef, courseXPEntry(
            data.user_id,
            mission.course_id,
            xpReward,
            'daily_mission',
            completionId,
            data.user_id
          ));
        });
      } else {
        const ref = await addDoc(collection(db, this.COMPLETIONS), completionBase);
        completionId = ref.id;
      }

      // 6. Acreditar XP de Responsabilidad + milestones de racha (efectos secundarios, no bloquean)
      if (!isLate && mission.world_id) {
        // 6a. Responsabilidad XP por misión de bitácora a tiempo (+5 XP)
        await SoftSkillService.updateResponsabilidadXP(
          data.user_id,
          mission.course_id,
          mission.world_id,
          mission.id,
          true,
          completionId,
          'daily_mission'
        );
      }

      if (contributesToStreak) {
        const { newMilestones } = await StreakService.registerActivity(
          'daily_mission', data.user_id, mission.course_id, mission.value_tag
        );
        for (const milestone of newMilestones) {
          await SoftSkillService.awardStreakMilestoneXP(
            data.user_id, mission.course_id, mission.world_id, milestone
          );
        }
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
    if (FEATURE_FLAGS.USE_CF_DAILY_MISSION) {
      await dailyMissionCfService.approveDailyMission(completionId);
      return;
    }

    const completionSnap = await getDoc(doc(db, this.COMPLETIONS, completionId));
    if (!completionSnap.exists()) throw new Error('Completion not found');

    const completion = { id: completionSnap.id, ...completionSnap.data() } as DailyMissionCompletion;
    const xp = completion.xp_pending ?? 0;
    const eventId = `daily_${completion.user_id}_${completion.daily_mission_id}`;
    const eventRef = courseXPEntryRef(eventId);
    const completionRef = doc(db, this.COMPLETIONS, completionId);
    const userRef = doc(db, 'users', completion.user_id);

    await runTransaction(db, async (transaction) => {
      const [eventSnapshot, currentCompletion, userSnapshot] = await Promise.all([
        transaction.get(eventRef),
        transaction.get(completionRef),
        xp > 0 ? transaction.get(userRef) : Promise.resolve(null)
      ]);
      if (eventSnapshot.exists()) return;
      if (!currentCompletion.exists() || currentCompletion.data().approval_status !== 'pending_approval') {
        throw new Error('La entrega ya no está pendiente de aprobación.');
      }
      if (xp > 0 && !userSnapshot?.exists()) {
        throw new Error('No se encontró el perfil del estudiante.');
      }
      transaction.update(completionRef, {
        approval_status: 'approved',
        approved_by: docenteId,
        approved_at: Timestamp.now(),
        xp_earned: xp,
        xp_pending: 0,
        ...(xp > 0 ? { course_xp_event_id: eventId } : {}),
        updated_at: Timestamp.now()
      });

      if (xp > 0) {
        transaction.update(userRef, {
          xp_total: increment(xp),
          last_course_xp_event_id: eventId,
          updated_at: Timestamp.now()
        });
        transaction.set(eventRef, courseXPEntry(
          completion.user_id,
          completion.course_id,
          xp,
          'daily_mission',
          completionId,
          docenteId
        ));
      }
    });

    // Las entregas tardías aprobadas cuentan solo si el valor estaba habilitado al enviarlas.
    if (
      !completion.streak_credited_at_submission &&
      completion.streak_eligible === true &&
      completion.world_id
    ) {
      const { newMilestones } = await StreakService.registerActivity(
        'daily_mission',
        completion.user_id,
        completion.course_id,
        completion.streak_value_id_at_submission
      );
      // Responsabilidad XP por entrega tardía aprobada (entrega a destiempo pero aprobada = 0 XP de responsabilidad)
      // Solo acreditar racha, no XP de responsabilidad (la entrega fue tarde)
      for (const milestone of newMilestones) {
        await SoftSkillService.awardStreakMilestoneXP(
          completion.user_id, completion.course_id, completion.world_id, milestone
        );
      }
    } else if (
      !completion.streak_credited_at_submission &&
      completion.streak_eligible === true
    ) {
      await StreakService.registerActivity(
        'daily_mission',
        completion.user_id,
        completion.course_id,
        completion.streak_value_id_at_submission
      );
    } else if (
      !completion.streak_credited_at_submission &&
      completion.streak_eligible === undefined
    ) {
      await StreakService.registerActivity(
        'mission_delivery',
        completion.user_id,
        completion.course_id
      );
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
    missionId: string,
    courseId: string
  ): Promise<DailyMissionCompletion[]> {
    const q = query(
      collection(db, this.COMPLETIONS),
      where('daily_mission_id', '==', missionId),
      where('course_id', '==', courseId),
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
      mission_value_tag: missionsMap[c.daily_mission_id]?.value_tag ?? '',
      mission_value_name: missionsMap[c.daily_mission_id]?.value_name_snapshot ??
        missionsMap[c.daily_mission_id]?.value_tag ?? ''
    }));
  }
}

import type { DocumentData, DocumentReference, DocumentSnapshot, Transaction } from 'firebase-admin/firestore';
import { onCall } from 'firebase-functions/v2/https';
import { z } from 'zod';
import {
  applyCourseStreakActivity,
  calculateMissionBonusXp,
  calculateTaskXpReward,
  evaluateMissionDelivery,
  formatDateInTimeZone,
  getPreviousDateStr,
  STREAK_MILESTONE_XP,
  type StreakData
} from '../../../shared/domain';
import { requireAuth, requireRole } from '../lib/auth';
import {
  asTimestampMillis,
  assertCourseManagementPermission,
  DEFAULT_STREAK_DATA,
  findActiveCourseTeamId,
  findSoftSkillXpRef,
  resolveCourseTimeZone
} from '../lib/course-helpers';
import { AppError, toHttpsError, zodErrorToHttpsError } from '../lib/errors';
import { db, FieldValue, Timestamp } from '../lib/firebase-admin';

const submitTaskSchema = z.object({
  action: z.literal('submitTask'),
  progressId: z.string().trim().min(1)
});

const approveTaskSchema = z.object({
  action: z.literal('approveTask'),
  progressId: z.string().trim().min(1)
});

const rejectTaskSchema = z.object({
  action: z.literal('rejectTask'),
  progressId: z.string().trim().min(1),
  reason: z.string().trim().min(3).max(500).optional()
});

const awardMissionXpSchema = z.object({
  action: z.literal('awardMissionXp'),
  studentId: z.string().trim().min(1),
  missionId: z.string().trim().min(1)
});

const awardManualXpSchema = z.object({
  action: z.literal('awardManualXp'),
  studentId: z.string().trim().min(1),
  missionId: z.string().trim().min(1),
  customXp: z.number().int().positive().max(10000),
  idempotencyKey: z.string().trim().min(1).max(120).optional()
});

const manageMissionsSchema = z.discriminatedUnion('action', [
  submitTaskSchema,
  approveTaskSchema,
  rejectTaskSchema,
  awardMissionXpSchema,
  awardManualXpSchema
]);

interface CourseStreakAndResponsabilidadParams {
  transaction: Transaction;
  now: Timestamp;
  studentId: string;
  courseId: string;
  worldId: string;
  missionId: string;
  timeZone: string;
  userRef: DocumentReference<DocumentData>;
  userSnap: DocumentSnapshot<DocumentData>;
  courseSnap: DocumentSnapshot<DocumentData>;
  respXpRef: DocumentReference<DocumentData>;
  respXpSnap: DocumentSnapshot<DocumentData>;
  respSettingSnap: DocumentSnapshot<DocumentData>;
  streakRef: DocumentReference<DocumentData>;
  streakSnap: DocumentSnapshot<DocumentData>;
  deliveryResponsibility?: {
    progressId: string;
    isOnTime: boolean;
    responsabilidadXp: number;
    rankingLedgerRef: DocumentReference<DocumentData>;
    rankingLedgerSnap: DocumentSnapshot<DocumentData>;
  };
  milestoneLedgerRefs: DocumentReference<DocumentData>[];
  milestoneLedgerSnaps: DocumentSnapshot<DocumentData>[];
  candidateMilestones: number[];
  streakUpdate: ReturnType<typeof applyCourseStreakActivity>;
  actorId: string;
}

function writeStreakAndResponsabilidadInTx(params: CourseStreakAndResponsabilidadParams): {
  rankingXpDelta: number;
  lastLedgerId: string | null;
} {
  const {
    transaction,
    now,
    studentId,
    courseId,
    worldId,
    missionId,
    userSnap,
    courseSnap,
    respXpRef,
    respXpSnap,
    respSettingSnap,
    streakRef,
    streakSnap,
    deliveryResponsibility,
    milestoneLedgerRefs,
    milestoneLedgerSnaps,
    candidateMilestones,
    streakUpdate,
    actorId
  } = params;

  const rankingValueId = courseSnap.data()?.ranking_value_id;
  const canRankResponsabilidad =
    rankingValueId === 'responsabilidad' &&
    respSettingSnap.exists &&
    respSettingSnap.data()?.is_active === true &&
    userSnap.exists;

  const existingResp = respXpSnap.exists ? respXpSnap.data() ?? {} : {};
  const existingMeta =
    existingResp.metadata && typeof existingResp.metadata === 'object'
      ? (existingResp.metadata as Record<string, unknown>)
      : {};

  let respTotalXp = Number(existingResp.total_xp ?? 0);
  let lastRespLogId: string | null = null;
  let rankingXpDelta = 0;
  let lastLedgerId: string | null = null;
  const nextMeta: Record<string, unknown> = { ...existingMeta };
  let shouldWriteRespXp = false;

  if (deliveryResponsibility) {
    const {
      progressId,
      isOnTime,
      responsabilidadXp,
      rankingLedgerRef,
      rankingLedgerSnap
    } = deliveryResponsibility;

    const totalDeliveries = Number(existingMeta.total_deliveries ?? 0) + 1;
    const onTimeCount = Number(existingMeta.on_time_count ?? 0) + (isOnTime ? 1 : 0);
    const lateDeliveryCount = Number(existingMeta.late_delivery_count ?? 0) + (isOnTime ? 0 : 1);
    const onTimeRate = Math.round((onTimeCount / totalDeliveries) * 100);
    const currentDeliveryStreak = isOnTime
      ? Number(existingMeta.current_delivery_streak ?? 0) + 1
      : 0;
    const longestDeliveryStreak = Math.max(
      Number(existingMeta.longest_delivery_streak ?? 0),
      currentDeliveryStreak
    );

    nextMeta.total_deliveries = totalDeliveries;
    nextMeta.on_time_count = onTimeCount;
    nextMeta.late_delivery_count = lateDeliveryCount;
    nextMeta.on_time_rate = onTimeRate;
    nextMeta.current_delivery_streak = currentDeliveryStreak;
    nextMeta.longest_delivery_streak = longestDeliveryStreak;
    respTotalXp += responsabilidadXp;
    shouldWriteRespXp = true;

    const deliveryLogRef = db.collection('soft_skills_log').doc();
    lastRespLogId = deliveryLogRef.id;
    transaction.set(deliveryLogRef, {
      student_id: studentId,
      course_id: courseId,
      world_id: worldId,
      skill_type: 'responsabilidad',
      xp_record_id: respXpRef.id,
      xp_earned: responsabilidadXp,
      granted_by: 'system',
      granted_at: now,
      context: {
        mission_id: missionId,
        progress_id: progressId,
        comment: isOnTime ? 'Entrega a tiempo' : 'Entrega tardía'
      },
      created_at: now
    });

    if (responsabilidadXp > 0 && canRankResponsabilidad && !rankingLedgerSnap.exists) {
      transaction.set(rankingLedgerRef, {
        student_id: studentId,
        course_id: courseId,
        delta: responsabilidadXp,
        source_type: 'configured_value',
        source_id: deliveryLogRef.id,
        actor_id: actorId,
        created_at: now
      });
      rankingXpDelta += responsabilidadXp;
      lastLedgerId = rankingLedgerRef.id;
    }
  }

  // Racha por curso
  if (streakUpdate.changed) {
    const storedStreak = streakSnap.exists ? streakSnap.data() ?? {} : {};
    transaction.set(streakRef, {
      ...streakUpdate.data,
      user_id: studentId,
      course_id: courseId,
      created_at: storedStreak.created_at ?? now,
      updated_at: now
    });
  }

  // Hitos de racha -> XP de 'responsabilidad'
  const creditedMilestones = Array.isArray(existingMeta.streak_milestones_credited)
    ? [...(existingMeta.streak_milestones_credited as number[])]
    : [];

  let addedMilestoneXp = 0;
  candidateMilestones.forEach((milestoneDay, index) => {
    const xpAmount = STREAK_MILESTONE_XP[milestoneDay];
    if (!xpAmount || creditedMilestones.includes(milestoneDay)) return;

    creditedMilestones.push(milestoneDay);
    addedMilestoneXp += xpAmount;
    const milestoneLogRef = db.collection('soft_skills_log').doc();
    lastRespLogId = milestoneLogRef.id;

    transaction.set(milestoneLogRef, {
      student_id: studentId,
      course_id: courseId,
      world_id: worldId,
      skill_type: 'responsabilidad',
      xp_record_id: respXpRef.id,
      xp_earned: xpAmount,
      granted_by: 'system',
      granted_at: now,
      context: {
        streak_milestone: milestoneDay,
        comment: `🏅 Hito de racha: ${milestoneDay} días consecutivos`
      },
      created_at: now
    });

    const ledgerSnap = milestoneLedgerSnaps[index];
    const ledgerRef = milestoneLedgerRefs[index];
    if (canRankResponsabilidad && ledgerSnap && !ledgerSnap.exists) {
      transaction.set(ledgerRef, {
        student_id: studentId,
        course_id: courseId,
        delta: xpAmount,
        source_type: 'configured_value',
        source_id: milestoneLogRef.id,
        actor_id: actorId,
        created_at: now
      });
      rankingXpDelta += xpAmount;
      lastLedgerId = ledgerRef.id;
    }
  });

  if (addedMilestoneXp > 0) {
    respTotalXp += addedMilestoneXp;
    nextMeta.streak_milestones_credited = creditedMilestones;
    shouldWriteRespXp = true;
  }

  if (shouldWriteRespXp) {
    if (respXpSnap.exists) {
      transaction.update(respXpRef, {
        total_xp: respTotalXp,
        metadata: nextMeta,
        ...(lastRespLogId ? { last_system_log_id: lastRespLogId } : {}),
        updated_at: now
      });
    } else {
      transaction.set(respXpRef, {
        student_id: studentId,
        course_id: courseId,
        world_id: worldId,
        skill_type: 'responsabilidad',
        total_xp: respTotalXp,
        metadata: nextMeta,
        ...(lastRespLogId ? { last_system_log_id: lastRespLogId } : {}),
        created_at: now,
        updated_at: now
      });
    }
  }

  return { rankingXpDelta, lastLedgerId };
}

async function loadProgressMissionContext(progressId: string) {
  const progressRef = db.collection('progress').doc(progressId);
  const progressSnap = await progressRef.get();
  if (!progressSnap.exists) {
    throw new AppError('not-found', 'No se encontró el progreso de la tarea');
  }

  const progressData = progressSnap.data() ?? {};
  const missionId = String(progressData.mission_id ?? '');
  const taskId = String(progressData.task_id ?? '');
  const studentId = String(progressData.user_id ?? '');

  const [missionSnap, taskSnap] = await Promise.all([
    db.collection('missions').doc(missionId).get(),
    db.collection('tasks').doc(taskId).get()
  ]);

  if (!missionSnap.exists) {
    throw new AppError('not-found', 'No se encontró la misión asociada');
  }
  if (!taskSnap.exists || taskSnap.data()?.mission_id !== missionId) {
    throw new AppError('not-found', 'No se encontró la tarea asociada');
  }

  const missionData = missionSnap.data() ?? {};
  const taskData = taskSnap.data() ?? {};
  const courseId = String(missionData.course_id ?? '');
  const worldId = String(missionData.world_id ?? progressData.world_id ?? '');

  return {
    progressRef,
    progressData,
    missionId,
    missionData,
    taskId,
    taskData,
    studentId,
    courseId,
    worldId
  };
}

function buildStreakComputation(streakSnap: DocumentSnapshot<DocumentData>, dateStr: string, prevDateStr: string) {
  const storedStreak = streakSnap.exists ? streakSnap.data() ?? {} : {};
  const streakInput: StreakData = {
    ...DEFAULT_STREAK_DATA,
    ...storedStreak
  };
  const shieldActive = Boolean(
    streakInput.shield_active_until && streakInput.shield_active_until >= dateStr
  );
  const streakUpdate = applyCourseStreakActivity(
    streakInput,
    'mission_delivery',
    dateStr,
    prevDateStr,
    shieldActive
  );
  const candidateMilestones = streakUpdate.newMilestones.filter(
    milestone => Boolean(STREAK_MILESTONE_XP[milestone])
  );
  return { streakUpdate, candidateMilestones };
}

async function handleSubmitTask(
  input: z.infer<typeof submitTaskSchema>,
  callerUid: string
) {
  const ctx = await loadProgressMissionContext(input.progressId);
  if (ctx.studentId !== callerUid) {
    throw new AppError('permission-denied', 'No puedes entregar el progreso de otro estudiante');
  }

  const courseRef = db.collection('courses').doc(ctx.courseId);
  const coursePreSnap = await courseRef.get();
  if (!coursePreSnap.exists) {
    throw new AppError('not-found', 'No se encontró el curso de la misión');
  }

  const timeZone = await resolveCourseTimeZone(coursePreSnap.data(), ctx.worldId);
  const taskXp = Number(ctx.taskData.xp_value ?? 0);
  const requiresApproval = Boolean(ctx.missionData.requires_approval);
  const missionEndMillis = asTimestampMillis(ctx.missionData.end_time);

  if (requiresApproval) {
    return db.runTransaction(async transaction => {
      const currentProgressSnap = await transaction.get(ctx.progressRef);
      if (!currentProgressSnap.exists) {
        throw new AppError('not-found', 'No se encontró el progreso de la tarea');
      }
      const currentProgress = currentProgressSnap.data() ?? {};
      if (currentProgress.user_id !== callerUid) {
        throw new AppError('permission-denied', 'No puedes entregar el progreso de otro estudiante');
      }
      if (
        currentProgress.approval_status === 'approved' ||
        currentProgress.approval_status === 'pending_approval'
      ) {
        return {
          success: true,
          alreadySubmitted: true,
          requiresApproval: true,
          xpEarned: 0,
          isOnTime: Boolean(currentProgress.is_on_time_delivery)
        };
      }

      const now = Timestamp.now();
      const delivery = evaluateMissionDelivery({
        nowMillis: now.toMillis(),
        missionEndMillis,
        timeZone
      });
      const reward = calculateTaskXpReward({
        taskXpValue: taskXp,
        isOnTime: delivery.isOnTime
      });

      transaction.update(ctx.progressRef, {
        status: 'completed',
        completed_at: now,
        xp_earned: reward.taskXp,
        approval_status: 'pending_approval',
        is_on_time_delivery: delivery.isOnTime,
        updated_at: now
      });

      return {
        success: true,
        alreadySubmitted: false,
        requiresApproval: true,
        xpEarned: 0,
        isOnTime: delivery.isOnTime
      };
    });
  }

  // Flujo auto-aprobado en una sola transacción atómica
  const syndicateEnabled = Boolean(ctx.missionData.syndicate_xp);
  const [teamId, respXpRef] = await Promise.all([
    syndicateEnabled ? findActiveCourseTeamId(callerUid, ctx.courseId) : Promise.resolve(null),
    findSoftSkillXpRef(callerUid, ctx.courseId, 'responsabilidad')
  ]);

  const taskLedgerId = `task_${input.progressId}`;
  const taskLedgerRef = db.collection('course_xp_ledger').doc(taskLedgerId);
  const userRef = db.collection('users').doc(callerUid);
  const streakRef = db.collection('user_streaks').doc(`${callerUid}_${ctx.courseId}`);
  const respSettingRef = courseRef.collection('value_settings').doc('responsabilidad');
  const respRankingLedgerRef = db
    .collection('course_xp_ledger')
    .doc(`configured_value_auto_responsabilidad_progress_${input.progressId}`);
  const syndicateRef = teamId ? db.collection('syndicates').doc(teamId) : null;

  return db.runTransaction(async transaction => {
    const [
      currentProgressSnap,
      taskLedgerSnap,
      userSnap,
      courseSnap,
      respXpSnap,
      streakSnap,
      respSettingSnap,
      respRankingLedgerSnap,
      syndicateSnap
    ] = await Promise.all([
      transaction.get(ctx.progressRef),
      transaction.get(taskLedgerRef),
      transaction.get(userRef),
      transaction.get(courseRef),
      transaction.get(respXpRef),
      transaction.get(streakRef),
      transaction.get(respSettingRef),
      transaction.get(respRankingLedgerRef),
      syndicateRef ? transaction.get(syndicateRef) : Promise.resolve(null)
    ]);

    if (!currentProgressSnap.exists) {
      throw new AppError('not-found', 'No se encontró el progreso de la tarea');
    }
    const currentProgress = currentProgressSnap.data() ?? {};
    if (currentProgress.user_id !== callerUid) {
      throw new AppError('permission-denied', 'No puedes entregar el progreso de otro estudiante');
    }
    if (taskLedgerSnap.exists || currentProgress.approval_status === 'approved') {
      return {
        success: true,
        alreadySubmitted: true,
        requiresApproval: false,
        xpEarned: 0,
        isOnTime: Boolean(currentProgress.is_on_time_delivery)
      };
    }

    const now = Timestamp.now();
    const delivery = evaluateMissionDelivery({
      nowMillis: now.toMillis(),
      missionEndMillis,
      timeZone
    });
    const reward = calculateTaskXpReward({
      taskXpValue: taskXp,
      isOnTime: delivery.isOnTime
    });
    const { streakUpdate, candidateMilestones } = buildStreakComputation(
      streakSnap,
      delivery.deliveryDate,
      delivery.previousDate
    );

    const milestoneLedgerRefs = candidateMilestones.map(milestone =>
      db
        .collection('course_xp_ledger')
        .doc(`configured_value_auto_streak_${callerUid}_${ctx.courseId}_${milestone}`)
    );
    const milestoneLedgerSnaps = milestoneLedgerRefs.length > 0
      ? await Promise.all(milestoneLedgerRefs.map(ref => transaction.get(ref)))
      : [];

    if (reward.taskXp > 0 && !userSnap.exists) {
      throw new AppError('not-found', 'No se encontró el perfil del estudiante');
    }

    transaction.update(ctx.progressRef, {
      status: 'completed',
      completed_at: now,
      xp_earned: reward.taskXp,
      approval_status: 'approved',
      is_on_time_delivery: delivery.isOnTime,
      ...(reward.taskXp > 0 ? { course_xp_event_id: taskLedgerId } : {}),
      ...(teamId && syndicateEnabled ? { team_xp_progress_id: input.progressId } : {}),
      updated_at: now
    });

    let totalUserXpDelta = 0;
    let lastCourseXpEventId: string | null = null;

    if (reward.taskXp > 0) {
      transaction.set(taskLedgerRef, {
        student_id: callerUid,
        course_id: ctx.courseId,
        delta: reward.taskXp,
        source_type: 'task',
        source_id: input.progressId,
        actor_id: callerUid,
        created_at: now
      });
      totalUserXpDelta += reward.taskXp;
      lastCourseXpEventId = taskLedgerId;

      if (syndicateRef && syndicateSnap?.exists) {
        transaction.update(syndicateRef, {
          total_xp: FieldValue.increment(reward.taskXp),
          last_xp_progress_id: input.progressId,
          updated_at: now
        });
      }
    }

    const { rankingXpDelta, lastLedgerId } = writeStreakAndResponsabilidadInTx({
      transaction,
      now,
      studentId: callerUid,
      courseId: ctx.courseId,
      worldId: ctx.worldId,
      missionId: ctx.missionId,
      timeZone,
      userRef,
      userSnap,
      courseSnap,
      respXpRef,
      respXpSnap,
      respSettingSnap,
      streakRef,
      streakSnap,
      deliveryResponsibility: {
        progressId: input.progressId,
        isOnTime: delivery.isOnTime,
        responsabilidadXp: reward.responsabilidadXp,
        rankingLedgerRef: respRankingLedgerRef,
        rankingLedgerSnap: respRankingLedgerSnap
      },
      milestoneLedgerRefs,
      milestoneLedgerSnaps,
      candidateMilestones,
      streakUpdate,
      actorId: callerUid
    });

    totalUserXpDelta += rankingXpDelta;
    if (lastLedgerId) {
      lastCourseXpEventId = lastLedgerId;
    }

    if (totalUserXpDelta > 0 && userSnap.exists && lastCourseXpEventId) {
      transaction.update(userRef, {
        xp_total: FieldValue.increment(totalUserXpDelta),
        last_course_xp_event_id: lastCourseXpEventId,
        updated_at: now
      });
    }

    return {
      success: true,
      alreadySubmitted: false,
      requiresApproval: false,
      xpEarned: reward.taskXp,
      isOnTime: delivery.isOnTime,
      streakCurrent: streakUpdate.data.current_streak
    };
  });
}

async function handleApproveTask(
  input: z.infer<typeof approveTaskSchema>,
  docenteUid: string,
  callerRole: string
) {
  const ctx = await loadProgressMissionContext(input.progressId);
  const courseData = await assertCourseManagementPermission(
    docenteUid,
    callerRole,
    ctx.courseId
  );

  const timeZone = await resolveCourseTimeZone(courseData, ctx.worldId);
  const taskXp = Number(ctx.taskData.xp_value ?? 0);
  const missionEndMillis = asTimestampMillis(ctx.missionData.end_time);
  const syndicateEnabled = Boolean(ctx.missionData.syndicate_xp);

  const [teamId, respXpRef] = await Promise.all([
    syndicateEnabled ? findActiveCourseTeamId(ctx.studentId, ctx.courseId) : Promise.resolve(null),
    findSoftSkillXpRef(ctx.studentId, ctx.courseId, 'responsabilidad')
  ]);

  const taskLedgerId = `task_${input.progressId}`;
  const taskLedgerRef = db.collection('course_xp_ledger').doc(taskLedgerId);
  const courseRef = db.collection('courses').doc(ctx.courseId);
  const userRef = db.collection('users').doc(ctx.studentId);
  const streakRef = db.collection('user_streaks').doc(`${ctx.studentId}_${ctx.courseId}`);
  const respSettingRef = courseRef.collection('value_settings').doc('responsabilidad');
  const respRankingLedgerRef = db
    .collection('course_xp_ledger')
    .doc(`configured_value_auto_responsabilidad_progress_${input.progressId}`);
  const syndicateRef = teamId ? db.collection('syndicates').doc(teamId) : null;

  return db.runTransaction(async transaction => {
    const [
      currentProgressSnap,
      taskLedgerSnap,
      userSnap,
      courseSnap,
      respXpSnap,
      streakSnap,
      respSettingSnap,
      respRankingLedgerSnap,
      syndicateSnap
    ] = await Promise.all([
      transaction.get(ctx.progressRef),
      transaction.get(taskLedgerRef),
      transaction.get(userRef),
      transaction.get(courseRef),
      transaction.get(respXpRef),
      transaction.get(streakRef),
      transaction.get(respSettingRef),
      transaction.get(respRankingLedgerRef),
      syndicateRef ? transaction.get(syndicateRef) : Promise.resolve(null)
    ]);

    if (!currentProgressSnap.exists) {
      throw new AppError('not-found', 'No se encontró el progreso de la tarea');
    }
    const currentProgress = currentProgressSnap.data() ?? {};

    // Idempotencia ante doble clic o llamadas concurrentes
    if (taskLedgerSnap.exists || currentProgress.approval_status === 'approved') {
      return {
        success: true,
        alreadyApproved: true,
        xpEarned: 0
      };
    }

    if (currentProgress.approval_status === 'rejected') {
      throw new AppError(
        'failed-precondition',
        'La tarea fue rechazada; el estudiante debe reenviarla antes de aprobar.'
      );
    }

    const now = Timestamp.now();
    const serverDelivery = evaluateMissionDelivery({
      nowMillis: now.toMillis(),
      missionEndMillis,
      timeZone
    });
    const isOnTime = typeof currentProgress.is_on_time_delivery === 'boolean'
      ? currentProgress.is_on_time_delivery
      : serverDelivery.isOnTime;

    const reward = calculateTaskXpReward({
      taskXpValue: taskXp,
      isOnTime
    });

    const { streakUpdate, candidateMilestones } = buildStreakComputation(
      streakSnap,
      serverDelivery.deliveryDate,
      serverDelivery.previousDate
    );

    const milestoneLedgerRefs = candidateMilestones.map(milestone =>
      db
        .collection('course_xp_ledger')
        .doc(`configured_value_auto_streak_${ctx.studentId}_${ctx.courseId}_${milestone}`)
    );
    const milestoneLedgerSnaps = milestoneLedgerRefs.length > 0
      ? await Promise.all(milestoneLedgerRefs.map(ref => transaction.get(ref)))
      : [];

    if (reward.taskXp > 0 && !userSnap.exists) {
      throw new AppError('not-found', 'No se encontró el perfil del estudiante');
    }

    transaction.update(ctx.progressRef, {
      approval_status: 'approved',
      approved_by: docenteUid,
      approved_at: now,
      xp_earned: reward.taskXp,
      is_on_time_delivery: isOnTime,
      ...(reward.taskXp > 0 ? { course_xp_event_id: taskLedgerId } : {}),
      ...(teamId && syndicateEnabled ? { team_xp_progress_id: input.progressId } : {}),
      updated_at: now
    });

    let totalUserXpDelta = 0;
    let lastCourseXpEventId: string | null = null;

    if (reward.taskXp > 0) {
      transaction.set(taskLedgerRef, {
        student_id: ctx.studentId,
        course_id: ctx.courseId,
        delta: reward.taskXp,
        source_type: 'task',
        source_id: input.progressId,
        actor_id: docenteUid,
        created_at: now
      });
      totalUserXpDelta += reward.taskXp;
      lastCourseXpEventId = taskLedgerId;

      if (syndicateRef && syndicateSnap?.exists) {
        transaction.update(syndicateRef, {
          total_xp: FieldValue.increment(reward.taskXp),
          last_xp_progress_id: input.progressId,
          updated_at: now
        });
      }
    }

    const { rankingXpDelta, lastLedgerId } = writeStreakAndResponsabilidadInTx({
      transaction,
      now,
      studentId: ctx.studentId,
      courseId: ctx.courseId,
      worldId: ctx.worldId,
      missionId: ctx.missionId,
      timeZone,
      userRef,
      userSnap,
      courseSnap,
      respXpRef,
      respXpSnap,
      respSettingSnap,
      streakRef,
      streakSnap,
      deliveryResponsibility: {
        progressId: input.progressId,
        isOnTime,
        responsabilidadXp: reward.responsabilidadXp,
        rankingLedgerRef: respRankingLedgerRef,
        rankingLedgerSnap: respRankingLedgerSnap
      },
      milestoneLedgerRefs,
      milestoneLedgerSnaps,
      candidateMilestones,
      streakUpdate,
      actorId: docenteUid
    });

    totalUserXpDelta += rankingXpDelta;
    if (lastLedgerId) {
      lastCourseXpEventId = lastLedgerId;
    }

    if (totalUserXpDelta > 0 && userSnap.exists && lastCourseXpEventId) {
      transaction.update(userRef, {
        xp_total: FieldValue.increment(totalUserXpDelta),
        last_course_xp_event_id: lastCourseXpEventId,
        updated_at: now
      });
    }

    return {
      success: true,
      alreadyApproved: false,
      xpEarned: reward.taskXp,
      responsabilidadXp: reward.responsabilidadXp,
      isOnTime,
      streakCurrent: streakUpdate.data.current_streak
    };
  });
}

async function handleRejectTask(
  input: z.infer<typeof rejectTaskSchema>,
  docenteUid: string,
  callerRole: string
) {
  const ctx = await loadProgressMissionContext(input.progressId);
  await assertCourseManagementPermission(docenteUid, callerRole, ctx.courseId);

  const reason = input.reason || 'No cumple con los requisitos';

  return db.runTransaction(async transaction => {
    const currentProgressSnap = await transaction.get(ctx.progressRef);
    if (!currentProgressSnap.exists) {
      throw new AppError('not-found', 'No se encontró el progreso de la tarea');
    }
    const currentProgress = currentProgressSnap.data() ?? {};
    if (currentProgress.approval_status === 'approved') {
      throw new AppError(
        'failed-precondition',
        'No se puede rechazar una tarea que ya fue aprobada'
      );
    }

    const now = Timestamp.now();
    transaction.update(ctx.progressRef, {
      approval_status: 'rejected',
      approved_by: docenteUid,
      approved_at: now,
      rejection_reason: reason,
      status: 'pending',
      completed_at: null,
      updated_at: now
    });

    return {
      success: true,
      progressId: input.progressId,
      rejectionReason: reason
    };
  });
}

async function handleMissionLevelXpAward(params: {
  studentId: string;
  missionId: string;
  docenteUid: string;
  callerRole: string;
  sourceType: 'mission_reward' | 'manual_mission';
  ledgerId: string;
  customXp?: number;
}) {
  const { studentId, missionId, docenteUid, callerRole, sourceType, ledgerId, customXp } = params;

  const missionRef = db.collection('missions').doc(missionId);
  const missionSnap = await missionRef.get();
  if (!missionSnap.exists) {
    throw new AppError('not-found', 'No se encontró la misión');
  }

  const missionData = missionSnap.data() ?? {};
  const courseId = String(missionData.course_id ?? '');
  const worldId = String(missionData.world_id ?? '');
  const courseData = await assertCourseManagementPermission(docenteUid, callerRole, courseId);
  const timeZone = await resolveCourseTimeZone(courseData, worldId);

  const { missionXp } = calculateMissionBonusXp({
    missionXpReward: Number(missionData.xp_reward ?? 0),
    customXp
  });

  const syndicateEnabled = Boolean(missionData.syndicate_xp);
  const [teamId, respXpRef, progressQuerySnap] = await Promise.all([
    syndicateEnabled ? findActiveCourseTeamId(studentId, courseId) : Promise.resolve(null),
    findSoftSkillXpRef(studentId, courseId, 'responsabilidad'),
    db
      .collection('progress')
      .where('user_id', '==', studentId)
      .where('mission_id', '==', missionId)
      .limit(1)
      .get()
  ]);

  const progressRef = progressQuerySnap.empty ? null : progressQuerySnap.docs[0].ref;
  const ledgerRef = db.collection('course_xp_ledger').doc(ledgerId);
  const userRef = db.collection('users').doc(studentId);
  const courseRef = db.collection('courses').doc(courseId);
  const streakRef = db.collection('user_streaks').doc(`${studentId}_${courseId}`);
  const respSettingRef = courseRef.collection('value_settings').doc('responsabilidad');
  const syndicateRef = teamId ? db.collection('syndicates').doc(teamId) : null;

  return db.runTransaction(async transaction => {
    const [
      ledgerSnap,
      userSnap,
      courseSnap,
      progressSnap,
      respXpSnap,
      streakSnap,
      respSettingSnap,
      syndicateSnap
    ] = await Promise.all([
      transaction.get(ledgerRef),
      transaction.get(userRef),
      transaction.get(courseRef),
      progressRef ? transaction.get(progressRef) : Promise.resolve(null),
      transaction.get(respXpRef),
      transaction.get(streakRef),
      transaction.get(respSettingRef),
      syndicateRef ? transaction.get(syndicateRef) : Promise.resolve(null)
    ]);

    if (ledgerSnap.exists) {
      return {
        success: true,
        alreadyAwarded: true,
        xpAwarded: 0
      };
    }

    if (!userSnap.exists) {
      throw new AppError('not-found', 'No se encontró el perfil del estudiante');
    }

    const now = Timestamp.now();
    const today = formatDateInTimeZone(now.toDate(), timeZone);
    const yesterday = getPreviousDateStr(today);
    const { streakUpdate, candidateMilestones } = buildStreakComputation(
      streakSnap,
      today,
      yesterday
    );

    const milestoneLedgerRefs = candidateMilestones.map(milestone =>
      db
        .collection('course_xp_ledger')
        .doc(`configured_value_auto_streak_${studentId}_${courseId}_${milestone}`)
    );
    const milestoneLedgerSnaps = milestoneLedgerRefs.length > 0
      ? await Promise.all(milestoneLedgerRefs.map(ref => transaction.get(ref)))
      : [];

    transaction.set(ledgerRef, {
      student_id: studentId,
      course_id: courseId,
      delta: missionXp,
      source_type: sourceType,
      source_id: missionId,
      actor_id: docenteUid,
      created_at: now
    });

    if (syndicateRef && syndicateSnap?.exists) {
      transaction.update(syndicateRef, {
        total_xp: FieldValue.increment(missionXp),
        updated_at: now
      });
    }

    if (progressRef && progressSnap?.exists) {
      transaction.update(progressRef, {
        mission_xp_awarded: missionXp,
        mission_xp_awarded_by: docenteUid,
        mission_xp_awarded_at: now,
        updated_at: now
      });
    }

    const { rankingXpDelta, lastLedgerId } = writeStreakAndResponsabilidadInTx({
      transaction,
      now,
      studentId,
      courseId,
      worldId,
      missionId,
      timeZone,
      userRef,
      userSnap,
      courseSnap,
      respXpRef,
      respXpSnap,
      respSettingSnap,
      streakRef,
      streakSnap,
      milestoneLedgerRefs,
      milestoneLedgerSnaps,
      candidateMilestones,
      streakUpdate,
      actorId: docenteUid
    });

    transaction.update(userRef, {
      xp_total: FieldValue.increment(missionXp + rankingXpDelta),
      last_course_xp_event_id: lastLedgerId ?? ledgerId,
      updated_at: now
    });

    return {
      success: true,
      alreadyAwarded: false,
      xpAwarded: missionXp,
      streakCurrent: streakUpdate.data.current_streak
    };
  });
}

export const manageMissions = onCall(async request => {
  const parsed = manageMissionsSchema.safeParse(request.data);
  if (!parsed.success) {
    throw zodErrorToHttpsError(parsed.error);
  }

  try {
    const data = parsed.data;
    switch (data.action) {
      case 'submitTask': {
        const callerUid = requireAuth(request);
        return await handleSubmitTask(data, callerUid);
      }
      case 'approveTask': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleApproveTask(data, caller.uid, caller.role);
      }
      case 'rejectTask': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleRejectTask(data, caller.uid, caller.role);
      }
      case 'awardMissionXp': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleMissionLevelXpAward({
          studentId: data.studentId,
          missionId: data.missionId,
          docenteUid: caller.uid,
          callerRole: caller.role,
          sourceType: 'mission_reward',
          ledgerId: `mission_reward_${data.studentId}_${data.missionId}`
        });
      }
      case 'awardManualXp': {
        const caller = await requireRole(request, ['admin', 'docente']);
        const ledgerId = data.idempotencyKey
          ? `manual_mission_${data.studentId}_${data.missionId}_${data.idempotencyKey}`
          : `manual_mission_${data.studentId}_${data.missionId}`;
        return await handleMissionLevelXpAward({
          studentId: data.studentId,
          missionId: data.missionId,
          docenteUid: caller.uid,
          callerRole: caller.role,
          sourceType: 'manual_mission',
          ledgerId,
          customXp: data.customXp
        });
      }
    }
  } catch (error) {
    throw toHttpsError(error);
  }
});

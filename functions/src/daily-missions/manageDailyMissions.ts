import type { DocumentData, DocumentReference, DocumentSnapshot } from 'firebase-admin/firestore';
import { onCall } from 'firebase-functions/v2/https';
import { z } from 'zod';
import {
  applyCourseStreakActivity,
  canRetryDailyMissionCompletion,
  evaluateDailyMissionSubmission,
  formatDateInTimeZone,
  getPreviousDateStr,
  STREAK_MILESTONE_XP,
  type StreakData,
  type StreakTrigger
} from '../../../shared/domain';
import { requireAuth, requireRole } from '../lib/auth';
import {
  assertCourseManagementPermission,
  DEFAULT_STREAK_DATA,
  findSoftSkillXpRef,
  isStudentEnrolledInCourse,
  resolveCourseTimeZone
} from '../lib/course-helpers';
import { AppError, toHttpsError, zodErrorToHttpsError } from '../lib/errors';
import { db, FieldValue, Timestamp } from '../lib/firebase-admin';

const completeDailyMissionSchema = z.object({
  action: z.literal('completeDailyMission'),
  dailyMissionId: z.string().trim().min(1),
  response_text: z.string().max(5000).optional(),
  response_rating: z.number().int().min(1).max(5).optional(),
  response_option: z.string().trim().min(1).max(200).optional()
});

const approveDailyMissionSchema = z.object({
  action: z.literal('approveDailyMission'),
  completionId: z.string().trim().min(1)
});

const manageDailyMissionsSchema = z.discriminatedUnion('action', [
  completeDailyMissionSchema,
  approveDailyMissionSchema
]);

function buildCourseStreakComputation(
  streakSnap: DocumentSnapshot<DocumentData>,
  trigger: StreakTrigger,
  today: string,
  yesterday: string
) {
  const storedStreak = streakSnap.exists ? streakSnap.data() ?? {} : {};
  const streakInput: StreakData = {
    ...DEFAULT_STREAK_DATA,
    ...storedStreak
  };
  const shieldActive = Boolean(
    streakInput.shield_active_until && streakInput.shield_active_until >= today
  );
  const streakUpdate = applyCourseStreakActivity(
    streakInput,
    trigger,
    today,
    yesterday,
    shieldActive
  );
  const candidateMilestones = streakUpdate.newMilestones.filter(
    milestone => Boolean(STREAK_MILESTONE_XP[milestone])
  );
  return { storedStreak, streakUpdate, candidateMilestones };
}

async function handleCompleteDailyMission(
  input: z.infer<typeof completeDailyMissionSchema>,
  studentId: string
) {
  const missionRef = db.collection('daily_missions').doc(input.dailyMissionId);
  const missionPreSnap = await missionRef.get();
  if (!missionPreSnap.exists) {
    return { success: false, message: 'Misión no encontrada' };
  }

  const missionPre = missionPreSnap.data() ?? {};
  if (missionPre.is_active !== true) {
    return { success: false, message: 'Esta misión ya no está disponible' };
  }

  const courseId = String(missionPre.course_id ?? '');
  const worldId = String(missionPre.world_id ?? '');

  const enrolled = await isStudentEnrolledInCourse(studentId, courseId);
  if (!enrolled) {
    return { success: false, message: 'No estás inscrito en el curso de esta misión' };
  }

  if (missionPre.audience_type === 'selected') {
    const assigneeSnap = await missionRef.collection('assignees').doc(studentId).get();
    if (!assigneeSnap.exists) {
      return { success: false, message: 'Esta misión no está asignada a tu usuario' };
    }
  }

  const courseRef = db.collection('courses').doc(courseId);
  const coursePreSnap = await courseRef.get();
  if (!coursePreSnap.exists) {
    throw new AppError('not-found', 'No se encontró el curso de la misión');
  }
  const timeZone = await resolveCourseTimeZone(coursePreSnap.data(), worldId);

  const [existingSnap, respXpRef] = await Promise.all([
    db
      .collection('daily_mission_completions')
      .where('user_id', '==', studentId)
      .where('daily_mission_id', '==', input.dailyMissionId)
      .limit(1)
      .get(),
    findSoftSkillXpRef(studentId, courseId, 'responsabilidad')
  ]);

  const completionRef = existingSnap.empty
    ? db.collection('daily_mission_completions').doc(`${studentId}_${input.dailyMissionId}`)
    : existingSnap.docs[0].ref;

  const eventId = `daily_${studentId}_${input.dailyMissionId}`;
  const eventRef = db.collection('course_xp_ledger').doc(eventId);
  const userRef = db.collection('users').doc(studentId);
  const streakRef = db.collection('user_streaks').doc(`${studentId}_${courseId}`);
  const respSettingRef = courseRef.collection('value_settings').doc('responsabilidad');
  const respRankingLedgerRef = db
    .collection('course_xp_ledger')
    .doc(`configured_value_auto_responsabilidad_daily_mission_${completionRef.id}`);

  return db.runTransaction(async transaction => {
    const [
      missionSnap,
      completionSnap,
      eventSnap,
      userSnap,
      courseSnap,
      respXpSnap,
      streakSnap,
      respSettingSnap,
      respRankingLedgerSnap
    ] = await Promise.all([
      transaction.get(missionRef),
      transaction.get(completionRef),
      transaction.get(eventRef),
      transaction.get(userRef),
      transaction.get(courseRef),
      transaction.get(respXpRef),
      transaction.get(streakRef),
      transaction.get(respSettingRef),
      transaction.get(respRankingLedgerRef)
    ]);

    if (!missionSnap.exists || missionSnap.data()?.is_active !== true) {
      return { success: false, message: 'Esta misión ya no está disponible' };
    }
    const mission = missionSnap.data() ?? {};

    let retryCount = 0;
    if (completionSnap.exists) {
      const prev = completionSnap.data() ?? {};
      const retryCheck = canRetryDailyMissionCompletion(
        typeof prev.approval_status === 'string' ? prev.approval_status : undefined,
        typeof prev.retry_count === 'number' ? prev.retry_count : 0
      );
      if (!retryCheck.allowed) {
        return { success: false, message: retryCheck.message ?? 'Ya completaste esta misión' };
      }
      retryCount = retryCheck.nextRetryCount;
    }

    const courseData = courseSnap.data() ?? {};
    const courseStreakValueId = typeof courseData.streak_value_id === 'string' && courseData.streak_value_id.length > 0
      ? courseData.streak_value_id
      : null;

    const now = Timestamp.now();
    const evaluation = evaluateDailyMissionSubmission({
      nowMillis: now.toMillis(),
      missionDayDate: String(mission.day_date ?? ''),
      allowLateSubmission: Boolean(mission.allow_late_submission),
      requiresApproval: Boolean(mission.requires_approval),
      xpReward: Number(mission.xp_reward ?? 5),
      missionValueTag: String(mission.value_tag ?? ''),
      courseStreakValueId,
      timeZone
    });

    if (!evaluation.allowed) {
      return {
        success: false,
        message: evaluation.rejectionMessage ?? 'Esta misión ya no acepta entregas'
      };
    }

    if (evaluation.isAutoApproved && evaluation.xpReward > 0 && eventSnap.exists) {
      return { success: false, message: 'Ya completaste esta misión' };
    }
    if (!userSnap.exists) {
      throw new AppError('not-found', 'No se encontró el perfil del estudiante');
    }

    const streakComputation = evaluation.contributesToStreak
      ? buildCourseStreakComputation(streakSnap, 'daily_mission', evaluation.today, evaluation.yesterday)
      : null;

    const milestoneLedgerRefs: DocumentReference<DocumentData>[] = streakComputation
      ? streakComputation.candidateMilestones.map(milestone =>
          db
            .collection('course_xp_ledger')
            .doc(`configured_value_auto_streak_${studentId}_${courseId}_${milestone}`)
        )
      : [];

    const milestoneLedgerSnaps = milestoneLedgerRefs.length > 0
      ? await Promise.all(milestoneLedgerRefs.map(ref => transaction.get(ref)))
      : [];

    const completionPayload: Record<string, unknown> = {
      user_id: studentId,
      daily_mission_id: input.dailyMissionId,
      course_id: courseId,
      stage_id: String(mission.stage_id ?? ''),
      world_id: worldId,
      approval_status: evaluation.isAutoApproved ? 'auto_approved' : 'pending_approval',
      retry_count: retryCount,
      xp_earned: evaluation.isAutoApproved ? evaluation.xpReward : 0,
      ...(evaluation.isAutoApproved ? {} : { xp_pending: evaluation.xpReward }),
      ...(evaluation.isAutoApproved && evaluation.xpReward > 0
        ? { course_xp_event_id: eventId }
        : {}),
      streak_credited_at_submission: evaluation.contributesToStreak,
      contributed_to_streak: evaluation.contributesToStreak,
      streak_eligible: evaluation.isConfiguredStreakValue,
      ...(evaluation.isConfiguredStreakValue
        ? { streak_value_id_at_submission: String(mission.value_tag ?? '') }
        : {}),
      is_late_submission: evaluation.isLate,
      is_session_linked: Boolean(mission.is_session_linked),
      completed_at: now,
      created_at: completionSnap.exists ? completionSnap.data()?.created_at ?? now : now,
      updated_at: now,
      ...(input.response_text !== undefined ? { response_text: input.response_text } : {}),
      ...(input.response_rating !== undefined ? { response_rating: input.response_rating } : {}),
      ...(input.response_option !== undefined ? { response_option: input.response_option } : {})
    };

    if (completionSnap.exists) {
      transaction.update(completionRef, {
        ...completionPayload,
        rejection_reason: FieldValue.delete(),
        approved_by: FieldValue.delete(),
        approved_at: FieldValue.delete()
      });
    } else {
      transaction.set(completionRef, completionPayload);
    }

    let totalUserXpDelta = 0;
    let lastCourseXpEventId: string | null = null;

    if (evaluation.isAutoApproved && evaluation.xpReward > 0) {
      transaction.set(eventRef, {
        student_id: studentId,
        course_id: courseId,
        delta: evaluation.xpReward,
        source_type: 'daily_mission',
        source_id: completionRef.id,
        actor_id: studentId,
        created_at: now
      });
      totalUserXpDelta += evaluation.xpReward;
      lastCourseXpEventId = eventId;
    }

    const rankingValueId = courseData.ranking_value_id;
    const canRankResponsabilidad =
      rankingValueId === 'responsabilidad' &&
      respSettingSnap.exists &&
      respSettingSnap.data()?.is_active === true;

    const existingResp = respXpSnap.exists ? respXpSnap.data() ?? {} : {};
    const existingMeta =
      existingResp.metadata && typeof existingResp.metadata === 'object'
        ? (existingResp.metadata as Record<string, unknown>)
        : {};
    let respTotalXp = Number(existingResp.total_xp ?? 0);
    const nextMeta: Record<string, unknown> = { ...existingMeta };
    let lastRespLogId: string | null = null;
    let shouldWriteRespXp = false;

    // Responsabilidad XP (+5) si entrega a tiempo
    if (!evaluation.isLate && worldId) {
      const totalDeliveries = Number(existingMeta.total_deliveries ?? 0) + 1;
      const onTimeCount = Number(existingMeta.on_time_count ?? 0) + 1;
      const lateDeliveryCount = Number(existingMeta.late_delivery_count ?? 0);
      const onTimeRate = Math.round((onTimeCount / totalDeliveries) * 100);
      const currentDeliveryStreak = Number(existingMeta.current_delivery_streak ?? 0) + 1;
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
      respTotalXp += evaluation.responsabilidadXp;
      shouldWriteRespXp = true;

      const respLogRef = db.collection('soft_skills_log').doc();
      lastRespLogId = respLogRef.id;
      transaction.set(respLogRef, {
        student_id: studentId,
        course_id: courseId,
        world_id: worldId,
        skill_type: 'responsabilidad',
        xp_record_id: respXpRef.id,
        xp_earned: evaluation.responsabilidadXp,
        granted_by: 'system',
        granted_at: now,
        context: {
          mission_id: input.dailyMissionId,
          daily_mission_completion_id: completionRef.id,
          comment: 'Entrega a tiempo'
        },
        created_at: now
      });

      if (canRankResponsabilidad && !respRankingLedgerSnap.exists) {
        transaction.set(respRankingLedgerRef, {
          student_id: studentId,
          course_id: courseId,
          delta: evaluation.responsabilidadXp,
          source_type: 'configured_value',
          source_id: respLogRef.id,
          actor_id: studentId,
          created_at: now
        });
        totalUserXpDelta += evaluation.responsabilidadXp;
        lastCourseXpEventId = respRankingLedgerRef.id;
      }
    }

    // Racha por curso + hitos
    if (streakComputation) {
      if (streakComputation.streakUpdate.changed) {
        transaction.set(streakRef, {
          ...streakComputation.streakUpdate.data,
          user_id: studentId,
          course_id: courseId,
          created_at: streakComputation.storedStreak.created_at ?? now,
          updated_at: now
        });
      }

      const creditedMilestones = Array.isArray(existingMeta.streak_milestones_credited)
        ? [...(existingMeta.streak_milestones_credited as number[])]
        : [];
      let addedMilestoneXp = 0;

      streakComputation.candidateMilestones.forEach((milestoneDay, index) => {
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
            actor_id: studentId,
            created_at: now
          });
          totalUserXpDelta += xpAmount;
          lastCourseXpEventId = ledgerRef.id;
        }
      });

      if (addedMilestoneXp > 0) {
        respTotalXp += addedMilestoneXp;
        nextMeta.streak_milestones_credited = creditedMilestones;
        shouldWriteRespXp = true;
      }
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

    if (totalUserXpDelta > 0 && lastCourseXpEventId) {
      transaction.update(userRef, {
        xp_total: FieldValue.increment(totalUserXpDelta),
        last_course_xp_event_id: lastCourseXpEventId,
        updated_at: now
      });
    }

    return {
      success: true,
      message: evaluation.isAutoApproved
        ? `¡Misión completada! +${evaluation.xpReward} XP`
        : '¡Respuesta enviada! Pendiente de revisión del docente',
      completionId: completionRef.id,
      isAutoApproved: evaluation.isAutoApproved,
      isLate: evaluation.isLate,
      contributesToStreak: evaluation.contributesToStreak,
      streakCurrent: streakComputation?.streakUpdate.data.current_streak
    };
  });
}

async function handleApproveDailyMission(
  input: z.infer<typeof approveDailyMissionSchema>,
  docenteUid: string,
  callerRole: string
) {
  const completionRef = db.collection('daily_mission_completions').doc(input.completionId);
  const completionPreSnap = await completionRef.get();
  if (!completionPreSnap.exists) {
    throw new AppError('not-found', 'No se encontró la entrega de la bitácora');
  }

  const completionPre = completionPreSnap.data() ?? {};
  const studentId = String(completionPre.user_id ?? '');
  const dailyMissionId = String(completionPre.daily_mission_id ?? '');
  const courseId = String(completionPre.course_id ?? '');
  const worldId = String(completionPre.world_id ?? '');

  const courseData = await assertCourseManagementPermission(
    docenteUid,
    callerRole,
    courseId
  );
  const timeZone = await resolveCourseTimeZone(courseData, worldId);

  const eventId = `daily_${studentId}_${dailyMissionId}`;
  const eventRef = db.collection('course_xp_ledger').doc(eventId);
  const userRef = db.collection('users').doc(studentId);
  const courseRef = db.collection('courses').doc(courseId);
  const streakRef = db.collection('user_streaks').doc(`${studentId}_${courseId}`);
  const respSettingRef = courseRef.collection('value_settings').doc('responsabilidad');
  const respXpRef = await findSoftSkillXpRef(studentId, courseId, 'responsabilidad');

  return db.runTransaction(async transaction => {
    const [
      completionSnap,
      eventSnap,
      userSnap,
      courseSnap,
      streakSnap,
      respXpSnap,
      respSettingSnap
    ] = await Promise.all([
      transaction.get(completionRef),
      transaction.get(eventRef),
      transaction.get(userRef),
      transaction.get(courseRef),
      transaction.get(streakRef),
      transaction.get(respXpRef),
      transaction.get(respSettingRef)
    ]);

    if (!completionSnap.exists) {
      throw new AppError('not-found', 'No se encontró la entrega de la bitácora');
    }
    const completion = completionSnap.data() ?? {};

    // Idempotencia ante doble clic
    if (
      completion.approval_status === 'approved' ||
      completion.approval_status === 'auto_approved' ||
      eventSnap.exists
    ) {
      return {
        success: true,
        alreadyApproved: true,
        xpEarned: 0
      };
    }

    if (completion.approval_status !== 'pending_approval') {
      throw new AppError('failed-precondition', 'La entrega ya no está pendiente de aprobación.');
    }

    const xp = Number(completion.xp_pending ?? 0);
    if (xp > 0 && !userSnap.exists) {
      throw new AppError('not-found', 'No se encontró el perfil del estudiante.');
    }

    const now = Timestamp.now();
    const today = formatDateInTimeZone(now.toDate(), timeZone);
    const yesterday = getPreviousDateStr(today);

    const shouldUpdateStreak =
      !completion.streak_credited_at_submission &&
      (completion.streak_eligible === true || completion.streak_eligible === undefined);

    const streakTrigger: StreakTrigger = completion.streak_eligible === true
      ? 'daily_mission'
      : 'mission_delivery';

    const streakComputation = shouldUpdateStreak
      ? buildCourseStreakComputation(streakSnap, streakTrigger, today, yesterday)
      : null;

    const milestoneLedgerRefs: DocumentReference<DocumentData>[] = streakComputation
      ? streakComputation.candidateMilestones.map(milestone =>
          db
            .collection('course_xp_ledger')
            .doc(`configured_value_auto_streak_${studentId}_${courseId}_${milestone}`)
        )
      : [];

    const milestoneLedgerSnaps = milestoneLedgerRefs.length > 0
      ? await Promise.all(milestoneLedgerRefs.map(ref => transaction.get(ref)))
      : [];

    transaction.update(completionRef, {
      approval_status: 'approved',
      approved_by: docenteUid,
      approved_at: now,
      xp_earned: xp,
      xp_pending: 0,
      ...(xp > 0 ? { course_xp_event_id: eventId } : {}),
      updated_at: now
    });

    let totalUserXpDelta = 0;
    let lastCourseXpEventId: string | null = null;

    if (xp > 0) {
      transaction.set(eventRef, {
        student_id: studentId,
        course_id: courseId,
        delta: xp,
        source_type: 'daily_mission',
        source_id: input.completionId,
        actor_id: docenteUid,
        created_at: now
      });
      totalUserXpDelta += xp;
      lastCourseXpEventId = eventId;
    }

    if (streakComputation) {
      if (streakComputation.streakUpdate.changed) {
        transaction.set(streakRef, {
          ...streakComputation.streakUpdate.data,
          user_id: studentId,
          course_id: courseId,
          created_at: streakComputation.storedStreak.created_at ?? now,
          updated_at: now
        });
      }

      const canRankResponsabilidad =
        courseSnap.data()?.ranking_value_id === 'responsabilidad' &&
        respSettingSnap.exists &&
        respSettingSnap.data()?.is_active === true &&
        userSnap.exists;

      const existingResp = respXpSnap.exists ? respXpSnap.data() ?? {} : {};
      const existingMeta =
        existingResp.metadata && typeof existingResp.metadata === 'object'
          ? (existingResp.metadata as Record<string, unknown>)
          : {};
      const creditedMilestones = Array.isArray(existingMeta.streak_milestones_credited)
        ? [...(existingMeta.streak_milestones_credited as number[])]
        : [];
      let addedMilestoneXp = 0;
      let lastMilestoneLogId: string | null = null;

      streakComputation.candidateMilestones.forEach((milestoneDay, index) => {
        const xpAmount = STREAK_MILESTONE_XP[milestoneDay];
        if (!xpAmount || creditedMilestones.includes(milestoneDay)) return;

        creditedMilestones.push(milestoneDay);
        addedMilestoneXp += xpAmount;
        const milestoneLogRef = db.collection('soft_skills_log').doc();
        lastMilestoneLogId = milestoneLogRef.id;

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
            actor_id: docenteUid,
            created_at: now
          });
          totalUserXpDelta += xpAmount;
          lastCourseXpEventId = ledgerRef.id;
        }
      });

      if (addedMilestoneXp > 0) {
        const nextTotalXp = Number(existingResp.total_xp ?? 0) + addedMilestoneXp;
        const nextMeta = {
          ...existingMeta,
          streak_milestones_credited: creditedMilestones
        };
        if (respXpSnap.exists) {
          transaction.update(respXpRef, {
            total_xp: nextTotalXp,
            metadata: nextMeta,
            ...(lastMilestoneLogId ? { last_system_log_id: lastMilestoneLogId } : {}),
            updated_at: now
          });
        } else {
          transaction.set(respXpRef, {
            student_id: studentId,
            course_id: courseId,
            world_id: worldId,
            skill_type: 'responsabilidad',
            total_xp: nextTotalXp,
            metadata: nextMeta,
            ...(lastMilestoneLogId ? { last_system_log_id: lastMilestoneLogId } : {}),
            created_at: now,
            updated_at: now
          });
        }
      }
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
      xpEarned: xp,
      streakCurrent: streakComputation?.streakUpdate.data.current_streak
    };
  });
}

export const manageDailyMissions = onCall(async request => {
  const parsed = manageDailyMissionsSchema.safeParse(request.data);
  if (!parsed.success) {
    throw zodErrorToHttpsError(parsed.error);
  }

  try {
    const data = parsed.data;
    switch (data.action) {
      case 'completeDailyMission': {
        const studentId = requireAuth(request);
        return await handleCompleteDailyMission(data, studentId);
      }
      case 'approveDailyMission': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleApproveDailyMission(data, caller.uid, caller.role);
      }
    }
  } catch (error) {
    throw toHttpsError(error);
  }
});

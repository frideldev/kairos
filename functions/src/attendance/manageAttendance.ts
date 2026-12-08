import { randomBytes, randomInt } from 'node:crypto';
import type { DocumentData, DocumentReference, Transaction } from 'firebase-admin/firestore';
import { onCall } from 'firebase-functions/v2/https';
import { z } from 'zod';
import {
  applyCourseStreakActivity,
  DEFAULT_ATTENDANCE_TIMEZONE,
  evaluateSessionPunctuality,
  formatDateInTimeZone,
  getPreviousDateStr,
  getSoftSkillXPDocumentId,
  PUNCTUAL_ATTENDANCE_XP,
  STREAK_MILESTONE_XP,
  type StreakData
} from '../../../shared/domain';
import { requireAuth, requireRole } from '../lib/auth';
import { AppError, toHttpsError, zodErrorToHttpsError } from '../lib/errors';
import { db, FieldValue, Timestamp } from '../lib/firebase-admin';

const DEFAULT_STREAK_DATA: StreakData = {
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

const createSessionSchema = z.object({
  action: z.literal('createSession'),
  courseId: z.string().trim().min(1),
  session_number: z.number().int().positive(),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(1000).optional(),
  qr_valid_duration: z.number().int().min(1).max(120),
  total_students: z.number().int().min(0).max(10000),
  scheduled_start_time_ms: z.number().int().positive().optional(),
  punctuality_deadline_ms: z.number().int().positive().optional(),
  session_duration: z.number().int().min(1).max(600).optional(),
  stage_id: z.string().trim().min(1).nullable().optional()
});

const rotateQrSchema = z.object({
  action: z.literal('rotateQr'),
  sessionId: z.string().trim().min(1)
});

const recordAttendanceSchema = z.object({
  action: z.literal('recordAttendance'),
  qrToken: z.string().trim().min(1).optional(),
  sessionCode: z.string().trim().regex(/^\d{6}$/, 'El código de sesión debe tener 6 dígitos').optional()
});

const adjustAttendanceSchema = z.object({
  action: z.literal('adjustAttendance'),
  attendanceId: z.string().trim().min(1),
  adjustmentAction: z.enum(['void', 'correct_punctuality']),
  reason: z.string().trim().min(3).max(500)
});

const manageAttendanceSchema = z
  .discriminatedUnion('action', [
    createSessionSchema,
    rotateQrSchema,
    recordAttendanceSchema,
    adjustAttendanceSchema
  ])
  .superRefine((data, ctx) => {
    if (data.action === 'recordAttendance' && !data.qrToken && !data.sessionCode) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Se requiere qrToken o sessionCode para registrar asistencia',
        path: ['qrToken']
      });
    }
  });

function generateQrToken(): string {
  return randomBytes(12).toString('base64url').slice(0, 16);
}

function generateSessionCode(): string {
  return String(randomInt(100000, 1000000));
}

function asTimestampMillis(value: unknown): number | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof (value as { toMillis?: () => number }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  return null;
}

async function resolveCourseTimeZone(
  courseData: DocumentData | undefined,
  worldId: unknown
): Promise<string> {
  const courseTz = typeof courseData?.timezone === 'string' ? courseData.timezone.trim() : '';
  if (courseTz) return courseTz;

  if (typeof worldId === 'string' && worldId.trim().length > 0) {
    const worldSnap = await db.collection('worlds').doc(worldId).get();
    const worldTz = typeof worldSnap.data()?.timezone === 'string'
      ? worldSnap.data()?.timezone.trim()
      : '';
    if (worldTz) return worldTz;
  }

  return DEFAULT_ATTENDANCE_TIMEZONE;
}

async function isStudentEnrolledInCourse(studentId: string, courseId: string): Promise<boolean> {
  const canonicalSnap = await db
    .collection('course_memberships')
    .doc(studentId)
    .collection('courses')
    .doc(courseId)
    .get();

  if (canonicalSnap.exists) {
    return canonicalSnap.data()?.is_active === true;
  }

  const legacySnap = await db
    .collection('enrollments')
    .where('user_id', '==', studentId)
    .where('course_id', '==', courseId)
    .where('status', '==', 'active')
    .limit(1)
    .get();

  return !legacySnap.empty;
}

async function findSoftSkillXpRef(
  studentId: string,
  courseId: string,
  skillType: string
): Promise<DocumentReference<DocumentData>> {
  const existingSnap = await db
    .collection('soft_skills_xp')
    .where('student_id', '==', studentId)
    .where('course_id', '==', courseId)
    .where('skill_type', '==', skillType)
    .limit(1)
    .get();

  if (!existingSnap.empty) {
    return existingSnap.docs[0].ref;
  }

  return db
    .collection('soft_skills_xp')
    .doc(getSoftSkillXPDocumentId(studentId, courseId, skillType));
}

async function assertCourseManagementPermission(
  callerUid: string,
  callerRole: string,
  courseId: string,
  sessionDocenteId?: unknown
): Promise<DocumentData> {
  const courseSnap = await db.collection('courses').doc(courseId).get();
  if (!courseSnap.exists) {
    throw new AppError('not-found', 'No se encontró el curso asociado');
  }

  const courseData = courseSnap.data() ?? {};
  if (
    callerRole !== 'admin' &&
    courseData.docente_id !== callerUid &&
    sessionDocenteId !== callerUid
  ) {
    throw new AppError('permission-denied', 'No tienes permisos para administrar sesiones de este curso');
  }

  return courseData;
}

async function handleCreateSession(
  input: z.infer<typeof createSessionSchema>,
  callerUid: string,
  callerRole: string
) {
  const courseData = await assertCourseManagementPermission(
    callerUid,
    callerRole,
    input.courseId
  );

  const worldId = typeof courseData.world_id === 'string' ? courseData.world_id : '';
  if (!worldId) {
    throw new AppError('failed-precondition', 'El curso no tiene un mundo asignado');
  }

  const qrToken = generateQrToken();
  const sessionCode = generateSessionCode();
  const now = Timestamp.now();

  const sessionPayload: Record<string, unknown> = {
    course_id: input.courseId,
    docente_id: callerUid,
    world_id: worldId,
    session_number: input.session_number,
    title: input.title,
    qr_token: qrToken,
    session_code: sessionCode,
    qr_valid_duration: input.qr_valid_duration,
    stage_id: input.stage_id ?? null,
    created_at: now,
    started_at: now,
    ended_at: null,
    status: 'active',
    total_students: input.total_students,
    punctual_count: 0,
    late_count: 0,
    absent_count: input.total_students
  };

  if (input.description !== undefined) {
    sessionPayload.description = input.description;
  }
  if (input.scheduled_start_time_ms !== undefined) {
    sessionPayload.scheduled_start_time = Timestamp.fromMillis(input.scheduled_start_time_ms);
  }
  if (input.punctuality_deadline_ms !== undefined) {
    sessionPayload.punctuality_deadline = Timestamp.fromMillis(input.punctuality_deadline_ms);
  }
  if (input.session_duration !== undefined) {
    sessionPayload.session_duration = input.session_duration;
  }

  const sessionRef = await db.collection('class_sessions').add(sessionPayload);

  return {
    session: {
      id: sessionRef.id,
      course_id: input.courseId,
      docente_id: callerUid,
      world_id: worldId,
      session_number: input.session_number,
      title: input.title,
      ...(input.description !== undefined ? { description: input.description } : {}),
      qr_token: qrToken,
      session_code: sessionCode,
      qr_valid_duration: input.qr_valid_duration,
      ...(input.scheduled_start_time_ms !== undefined
        ? { scheduled_start_time_ms: input.scheduled_start_time_ms }
        : {}),
      ...(input.punctuality_deadline_ms !== undefined
        ? { punctuality_deadline_ms: input.punctuality_deadline_ms }
        : {}),
      ...(input.session_duration !== undefined
        ? { session_duration: input.session_duration }
        : {}),
      stage_id: input.stage_id ?? null,
      created_at_ms: now.toMillis(),
      started_at_ms: now.toMillis(),
      ended_at_ms: null,
      status: 'active' as const,
      total_students: input.total_students,
      punctual_count: 0,
      late_count: 0,
      absent_count: input.total_students
    }
  };
}

async function handleRotateQr(
  input: z.infer<typeof rotateQrSchema>,
  callerUid: string,
  callerRole: string
) {
  const sessionRef = db.collection('class_sessions').doc(input.sessionId);
  const sessionSnap = await sessionRef.get();
  if (!sessionSnap.exists) {
    throw new AppError('not-found', 'Sesión de clase no encontrada');
  }

  const sessionData = sessionSnap.data() ?? {};
  await assertCourseManagementPermission(
    callerUid,
    callerRole,
    String(sessionData.course_id ?? ''),
    sessionData.docente_id
  );

  if (sessionData.status !== 'active') {
    throw new AppError('failed-precondition', 'Solo puedes regenerar el QR de una sesión activa');
  }

  const qrToken = generateQrToken();
  const now = Timestamp.now();
  await sessionRef.update({
    qr_token: qrToken,
    updated_at: now
  });

  return {
    sessionId: input.sessionId,
    qr_token: qrToken,
    updated_at_ms: now.toMillis()
  };
}

async function findSessionForAttendance(
  input: z.infer<typeof recordAttendanceSchema>
): Promise<{ ref: DocumentReference<DocumentData>; data: DocumentData } | null> {
  const field = input.qrToken ? 'qr_token' : 'session_code';
  const value = input.qrToken ?? input.sessionCode!;

  const activeSnap = await db
    .collection('class_sessions')
    .where(field, '==', value)
    .where('status', '==', 'active')
    .limit(1)
    .get();

  if (!activeSnap.empty) {
    const docSnap = activeSnap.docs[0];
    return { ref: docSnap.ref, data: docSnap.data() };
  }

  const anyStatusSnap = await db
    .collection('class_sessions')
    .where(field, '==', value)
    .limit(1)
    .get();

  if (!anyStatusSnap.empty) {
    const docSnap = anyStatusSnap.docs[0];
    return { ref: docSnap.ref, data: docSnap.data() };
  }

  return null;
}

async function handleRecordAttendance(
  input: z.infer<typeof recordAttendanceSchema>,
  studentId: string
) {
  const foundSession = await findSessionForAttendance(input);
  if (!foundSession) {
    return {
      success: false,
      is_punctual: false,
      xp_earned: 0,
      message: 'Código QR inválido o sesión no activa'
    };
  }

  const sessionId = foundSession.ref.id;
  const sessionInitial = foundSession.data;
  const courseId = String(sessionInitial.course_id ?? '');

  if (sessionInitial.status !== 'active' || !sessionInitial.started_at) {
    return {
      success: false,
      is_punctual: false,
      xp_earned: 0,
      message: 'Esta sesión aún no ha iniciado o ya finalizó'
    };
  }

  const enrolled = await isStudentEnrolledInCourse(studentId, courseId);
  if (!enrolled) {
    return {
      success: false,
      is_punctual: false,
      xp_earned: 0,
      message: 'No estás inscrito en el curso de esta sesión'
    };
  }

  const attendanceDocId = `${sessionId}_${studentId}`;
  const legacyAttendancesSnap = await db
    .collection('attendance_records')
    .where('session_id', '==', sessionId)
    .where('student_id', '==', studentId)
    .get();

  const existingActive = legacyAttendancesSnap.docs.find(
    docSnap => docSnap.data().status !== 'voided'
  );
  if (existingActive) {
    return {
      success: false,
      is_punctual: Boolean(existingActive.data().is_punctual),
      xp_earned: 0,
      message: 'Ya registraste tu asistencia para esta clase'
    };
  }

  const courseRef = db.collection('courses').doc(courseId);
  const coursePreSnap = await courseRef.get();
  if (!coursePreSnap.exists) {
    throw new AppError('not-found', 'Curso no encontrado');
  }
  const timeZone = await resolveCourseTimeZone(
    coursePreSnap.data(),
    sessionInitial.world_id ?? coursePreSnap.data()?.world_id
  );

  const [punctualityXpRef, responsabilidadXpRef] = await Promise.all([
    findSoftSkillXpRef(studentId, courseId, 'puntualidad'),
    findSoftSkillXpRef(studentId, courseId, 'responsabilidad')
  ]);

  const attendanceRef = db.collection('attendance_records').doc(attendanceDocId);
  const streakRef = db.collection('user_streaks').doc(`${studentId}_${courseId}`);
  const userRef = db.collection('users').doc(studentId);
  const punctualitySettingRef = courseRef.collection('value_settings').doc('puntualidad');
  const responsabilidadSettingRef = courseRef.collection('value_settings').doc('responsabilidad');
  const punctualityLedgerId = `configured_value_auto_puntualidad_${attendanceDocId}`;
  const punctualityLedgerRef = db.collection('course_xp_ledger').doc(punctualityLedgerId);

  return db.runTransaction(async transaction => {
    const [
      sessionSnap,
      attendanceSnap,
      punctualityXpSnap,
      streakSnap,
      courseSnap,
      userSnap,
      responsabilidadXpSnap,
      punctualitySettingSnap,
      responsabilidadSettingSnap,
      punctualityLedgerSnap
    ] = await Promise.all([
      transaction.get(foundSession.ref),
      transaction.get(attendanceRef),
      transaction.get(punctualityXpRef),
      transaction.get(streakRef),
      transaction.get(courseRef),
      transaction.get(userRef),
      transaction.get(responsabilidadXpRef),
      transaction.get(punctualitySettingRef),
      transaction.get(responsabilidadSettingRef),
      transaction.get(punctualityLedgerRef)
    ]);

    if (!sessionSnap.exists) {
      return {
        success: false,
        is_punctual: false,
        xp_earned: 0,
        message: 'Sesión no encontrada'
      };
    }

    const session = sessionSnap.data() ?? {};
    const tokenMatches = input.qrToken
      ? session.qr_token === input.qrToken
      : session.session_code === input.sessionCode;

    if (!tokenMatches) {
      return {
        success: false,
        is_punctual: false,
        xp_earned: 0,
        message: 'El código QR fue renovado o ya no es válido'
      };
    }

    if (attendanceSnap.exists && attendanceSnap.data()?.status !== 'voided') {
      return {
        success: false,
        is_punctual: Boolean(attendanceSnap.data()?.is_punctual),
        xp_earned: 0,
        message: 'Ya registraste tu asistencia para esta clase'
      };
    }

    const now = Timestamp.now();
    const nowDate = now.toDate();
    const nowMillis = now.toMillis();

    const evaluation = evaluateSessionPunctuality({
      nowMillis,
      status: String(session.status ?? ''),
      startedAtMillis: asTimestampMillis(session.started_at),
      punctualityDeadlineMillis: asTimestampMillis(session.punctuality_deadline),
      qrValidDurationMinutes: Number(session.qr_valid_duration ?? 0),
      timeZone
    });

    if (!evaluation.valid) {
      return {
        success: false,
        is_punctual: false,
        xp_earned: 0,
        message: evaluation.message
      };
    }

    const worldId = String(session.world_id ?? courseSnap.data()?.world_id ?? '');
    const stageId = typeof session.stage_id === 'string' && session.stage_id.length > 0
      ? session.stage_id
      : null;

    // Racha exclusivamente por curso con hora del servidor y zona horaria del curso/mundo
    const today = formatDateInTimeZone(nowDate, timeZone);
    const yesterday = getPreviousDateStr(today);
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
      'qr',
      today,
      yesterday,
      shieldActive
    );

    const candidateMilestones = streakUpdate.newMilestones.filter(
      milestone => Boolean(STREAK_MILESTONE_XP[milestone])
    );
    const milestoneLedgerRefs = candidateMilestones.map(milestone =>
      db
        .collection('course_xp_ledger')
        .doc(`configured_value_auto_streak_${studentId}_${courseId}_${milestone}`)
    );
    const milestoneLedgerSnaps = milestoneLedgerRefs.length > 0
      ? await Promise.all(milestoneLedgerRefs.map(ref => transaction.get(ref)))
      : [];

    // 1. Attendance record (set o reactivación desde 'voided')
    const attendanceData = {
      session_id: sessionId,
      student_id: studentId,
      course_id: courseId,
      world_id: worldId,
      scanned_at: now,
      is_punctual: evaluation.isPunctual,
      xp_earned: evaluation.xpEarned,
      status: 'active' as const,
      created_at: now
    };

    if (attendanceSnap.exists) {
      transaction.update(attendanceRef, {
        scanned_at: now,
        is_punctual: evaluation.isPunctual,
        xp_earned: evaluation.xpEarned,
        status: 'active',
        created_at: now,
        last_adjustment_id: FieldValue.delete(),
        last_adjustment_reason: FieldValue.delete(),
        last_adjusted_by: FieldValue.delete()
      });
    } else {
      transaction.set(attendanceRef, attendanceData);
    }

    // 2. Contadores de sesión
    const currentPunctualCount = Number(session.punctual_count ?? 0);
    const currentLateCount = Number(session.late_count ?? 0);
    const currentAbsentCount = Number(session.absent_count ?? 0);
    transaction.update(foundSession.ref, {
      punctual_count: currentPunctualCount + (evaluation.isPunctual ? 1 : 0),
      late_count: currentLateCount + (evaluation.isPunctual ? 0 : 1),
      absent_count: Math.max(0, currentAbsentCount - 1)
    });

    // 3. Soft skill 'puntualidad'
    const existingPunctuality = punctualityXpSnap.exists ? punctualityXpSnap.data() ?? {} : {};
    const existingPunctualityMeta =
      existingPunctuality.metadata && typeof existingPunctuality.metadata === 'object'
        ? (existingPunctuality.metadata as Record<string, unknown>)
        : {};
    const prevStageSessions =
      existingPunctualityMeta.stage_sessions &&
      typeof existingPunctualityMeta.stage_sessions === 'object'
        ? { ...(existingPunctualityMeta.stage_sessions as Record<string, number>) }
        : {};
    if (stageId) {
      prevStageSessions[stageId] = Number(prevStageSessions[stageId] ?? 0) + 1;
    }

    const nextTotalSessions = Number(existingPunctualityMeta.total_sessions ?? 0) + 1;
    const nextSkillPunctual =
      Number(existingPunctualityMeta.punctual_count ?? 0) + (evaluation.isPunctual ? 1 : 0);
    const nextSkillLate =
      Number(existingPunctualityMeta.late_count ?? 0) + (evaluation.isPunctual ? 0 : 1);
    const nextPunctualityRate = Math.round((nextSkillPunctual / nextTotalSessions) * 100);
    const nextPunctualityStreak = evaluation.isPunctual
      ? Number(existingPunctualityMeta.current_streak ?? 0) + 1
      : 0;
    const nextPunctualityTotalXp =
      Number(existingPunctuality.total_xp ?? 0) + evaluation.xpEarned;

    const punctualityLogRef = evaluation.xpEarned > 0
      ? db.collection('soft_skills_log').doc()
      : null;

    const nextPunctualityMetadata = {
      ...existingPunctualityMeta,
      total_sessions: nextTotalSessions,
      punctual_count: nextSkillPunctual,
      late_count: nextSkillLate,
      punctuality_rate: nextPunctualityRate,
      current_streak: nextPunctualityStreak,
      ...(stageId ? { stage_sessions: prevStageSessions } : {})
    };

    if (punctualityXpSnap.exists) {
      transaction.update(punctualityXpRef, {
        total_xp: nextPunctualityTotalXp,
        metadata: nextPunctualityMetadata,
        ...(punctualityLogRef ? { last_system_log_id: punctualityLogRef.id } : {}),
        updated_at: now
      });
    } else {
      transaction.set(punctualityXpRef, {
        student_id: studentId,
        course_id: courseId,
        world_id: worldId,
        skill_type: 'puntualidad',
        total_xp: nextPunctualityTotalXp,
        metadata: nextPunctualityMetadata,
        ...(punctualityLogRef ? { last_system_log_id: punctualityLogRef.id } : {}),
        created_at: now,
        updated_at: now
      });
    }

    const rankingValueId = courseSnap.data()?.ranking_value_id;
    let totalUserRankingDelta = 0;
    let lastCourseXpEventId: string | null = null;

    if (punctualityLogRef && evaluation.xpEarned > 0) {
      transaction.set(punctualityLogRef, {
        student_id: studentId,
        course_id: courseId,
        world_id: worldId,
        skill_type: 'puntualidad',
        xp_record_id: punctualityXpRef.id,
        xp_earned: evaluation.xpEarned,
        granted_by: 'system',
        granted_at: now,
        context: {
          session_id: sessionId,
          attendance_id: attendanceDocId,
          is_punctual: evaluation.isPunctual,
          scanned_at: now
        },
        created_at: now
      });

      if (
        rankingValueId === 'puntualidad' &&
        punctualitySettingSnap.exists &&
        punctualitySettingSnap.data()?.is_active === true &&
        userSnap.exists &&
        !punctualityLedgerSnap.exists
      ) {
        transaction.set(punctualityLedgerRef, {
          student_id: studentId,
          course_id: courseId,
          delta: evaluation.xpEarned,
          source_type: 'configured_value',
          source_id: punctualityLogRef.id,
          actor_id: studentId,
          created_at: now
        });
        totalUserRankingDelta += evaluation.xpEarned;
        lastCourseXpEventId = punctualityLedgerId;
      }
    }

    // 4. Racha por curso
    if (streakUpdate.changed) {
      transaction.set(streakRef, {
        ...streakUpdate.data,
        user_id: studentId,
        course_id: courseId,
        created_at: storedStreak.created_at ?? now,
        updated_at: now
      });
    }

    // 5. Milestones de racha -> XP de 'responsabilidad'
    const existingResp = responsabilidadXpSnap.exists
      ? responsabilidadXpSnap.data() ?? {}
      : {};
    const existingRespMeta =
      existingResp.metadata && typeof existingResp.metadata === 'object'
        ? (existingResp.metadata as Record<string, unknown>)
        : {};
    const creditedMilestones = Array.isArray(existingRespMeta.streak_milestones_credited)
      ? [...(existingRespMeta.streak_milestones_credited as number[])]
      : [];

    let addedMilestoneXp = 0;
    let lastMilestoneLogId: string | null = null;

    candidateMilestones.forEach((milestoneDay, index) => {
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
        xp_record_id: responsabilidadXpRef.id,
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
      if (
        rankingValueId === 'responsabilidad' &&
        responsabilidadSettingSnap.exists &&
        responsabilidadSettingSnap.data()?.is_active === true &&
        userSnap.exists &&
        ledgerSnap &&
        !ledgerSnap.exists
      ) {
        transaction.set(ledgerRef, {
          student_id: studentId,
          course_id: courseId,
          delta: xpAmount,
          source_type: 'configured_value',
          source_id: milestoneLogRef.id,
          actor_id: studentId,
          created_at: now
        });
        totalUserRankingDelta += xpAmount;
        lastCourseXpEventId = ledgerRef.id;
      }
    });

    if (addedMilestoneXp > 0) {
      const nextRespTotalXp = Number(existingResp.total_xp ?? 0) + addedMilestoneXp;
      const nextRespMetadata = {
        ...existingRespMeta,
        streak_milestones_credited: creditedMilestones
      };

      if (responsabilidadXpSnap.exists) {
        transaction.update(responsabilidadXpRef, {
          total_xp: nextRespTotalXp,
          metadata: nextRespMetadata,
          ...(lastMilestoneLogId ? { last_system_log_id: lastMilestoneLogId } : {}),
          updated_at: now
        });
      } else {
        transaction.set(responsabilidadXpRef, {
          student_id: studentId,
          course_id: courseId,
          world_id: worldId,
          skill_type: 'responsabilidad',
          total_xp: nextRespTotalXp,
          metadata: nextRespMetadata,
          ...(lastMilestoneLogId ? { last_system_log_id: lastMilestoneLogId } : {}),
          created_at: now,
          updated_at: now
        });
      }
    }

    if (totalUserRankingDelta > 0 && userSnap.exists && lastCourseXpEventId) {
      transaction.update(userRef, {
        xp_total: FieldValue.increment(totalUserRankingDelta),
        last_course_xp_event_id: lastCourseXpEventId,
        updated_at: now
      });
    }

    return {
      success: true,
      is_punctual: evaluation.isPunctual,
      xp_earned: evaluation.xpEarned,
      message: evaluation.message,
      attendance: {
        id: attendanceDocId,
        ...attendanceData,
        scanned_at_ms: nowMillis,
        created_at_ms: nowMillis
      },
      streak: {
        current_streak: streakUpdate.data.current_streak,
        new_milestones: streakUpdate.newMilestones
      }
    };
  });
}

async function handleAdjustAttendance(
  input: z.infer<typeof adjustAttendanceSchema>,
  actorId: string,
  callerRole: string
) {
  const attendanceRef = db.collection('attendance_records').doc(input.attendanceId);
  const initialAttendanceSnap = await attendanceRef.get();
  if (!initialAttendanceSnap.exists) {
    throw new AppError('not-found', 'El registro de asistencia ya no existe');
  }

  const initialAttendance = initialAttendanceSnap.data() ?? {};
  if (initialAttendance.status === 'voided') {
    throw new AppError('failed-precondition', 'Esta asistencia ya fue anulada');
  }
  if (
    input.adjustmentAction === 'correct_punctuality' &&
    initialAttendance.is_punctual === true &&
    Number(initialAttendance.xp_earned ?? 0) >= PUNCTUAL_ATTENDANCE_XP
  ) {
    throw new AppError('failed-precondition', 'Esta asistencia ya tiene los 5 XP de puntualidad');
  }

  const sessionId = String(initialAttendance.session_id ?? '');
  const studentId = String(initialAttendance.student_id ?? '');
  const courseId = String(initialAttendance.course_id ?? '');

  const sessionRef = db.collection('class_sessions').doc(sessionId);
  const [sessionSnap, courseData, studentAttendancesSnap, xpRef] = await Promise.all([
    sessionRef.get(),
    assertCourseManagementPermission(actorId, callerRole, courseId),
    db
      .collection('attendance_records')
      .where('student_id', '==', studentId)
      .where('course_id', '==', courseId)
      .get(),
    findSoftSkillXpRef(studentId, courseId, 'puntualidad')
  ]);

  if (!sessionSnap.exists || sessionSnap.data()?.course_id !== courseId) {
    throw new AppError('failed-precondition', 'La sesión asociada a esta asistencia no es válida');
  }

  const sessionPreData = sessionSnap.data() ?? {};
  const activeAttendances = studentAttendancesSnap.docs
    .filter(docSnap => docSnap.data().status !== 'voided')
    .map(docSnap => ({ id: docSnap.id, ...docSnap.data() } as Record<string, unknown>));

  const historyAfterAdjustment = activeAttendances
    .filter(record => record.id !== input.attendanceId)
    .concat(
      input.adjustmentAction === 'correct_punctuality'
        ? [{ ...initialAttendance, id: input.attendanceId, is_punctual: true, xp_earned: PUNCTUAL_ATTENDANCE_XP, status: 'active' }]
        : []
    );

  let currentStreak = 0;
  [...historyAfterAdjustment]
    .sort((left, right) => {
      const leftMs = asTimestampMillis(left.scanned_at) ?? 0;
      const rightMs = asTimestampMillis(right.scanned_at) ?? 0;
      return leftMs - rightMs;
    })
    .forEach(record => {
      currentStreak = record.is_punctual ? currentStreak + 1 : 0;
    });

  const adjustmentRef = db.collection('attendance_adjustments').doc();
  const logRef = db.collection('soft_skills_log').doc();
  const previousXP = Math.max(0, Number(initialAttendance.xp_earned ?? 0));
  const nextXP = input.adjustmentAction === 'void' ? 0 : PUNCTUAL_ATTENDANCE_XP;
  const xpDelta = nextXP - previousXP;
  const previousStatus = String(initialAttendance.status ?? 'active');
  const nextStatus = input.adjustmentAction === 'void' ? 'voided' : 'active';
  const nextIsPunctual = input.adjustmentAction === 'void'
    ? Boolean(initialAttendance.is_punctual)
    : true;

  const courseRef = db.collection('courses').doc(courseId);
  const userRef = db.collection('users').doc(studentId);
  const settingRef = courseRef.collection('value_settings').doc('puntualidad');
  const originalAutoEntryId = `configured_value_auto_puntualidad_${input.attendanceId}`;
  const originalAutoEntryRef = db.collection('course_xp_ledger').doc(originalAutoEntryId);
  const forwardEntryRef = db.collection('course_xp_ledger').doc(`configured_value_${logRef.id}`);
  const reversalEntryRef = db
    .collection('course_xp_ledger')
    .doc(`configured_value_adjustment_${adjustmentRef.id}`);

  let resolvedXpDelta = 0;

  await db.runTransaction(async (transaction: Transaction) => {
    const [
      attendanceSnap,
      currentSessionSnap,
      currentXpSnap,
      currentCourseSnap,
      settingSnap,
      userSnap,
      originalAutoEntrySnap,
      forwardEntrySnap,
      reversalEntrySnap
    ] = await Promise.all([
      transaction.get(attendanceRef),
      transaction.get(sessionRef),
      transaction.get(xpRef),
      transaction.get(courseRef),
      transaction.get(settingRef),
      transaction.get(userRef),
      transaction.get(originalAutoEntryRef),
      transaction.get(forwardEntryRef),
      transaction.get(reversalEntryRef)
    ]);

    if (!attendanceSnap.exists || !currentSessionSnap.exists) {
      throw new AppError('not-found', 'La asistencia o la sesión ya no existe');
    }

    const attendance = attendanceSnap.data() ?? {};
    const currentSession = currentSessionSnap.data() ?? {};
    if (attendance.status === 'voided') {
      throw new AppError('failed-precondition', 'Esta asistencia ya fue anulada');
    }
    if (
      String(attendance.status ?? 'active') !== previousStatus ||
      attendance.is_punctual !== initialAttendance.is_punctual ||
      Number(attendance.xp_earned ?? 0) !== Number(initialAttendance.xp_earned ?? 0)
    ) {
      throw new AppError(
        'aborted',
        'La asistencia cambió mientras se procesaba el ajuste. Recarga e intenta de nuevo.'
      );
    }

    const xpData = currentXpSnap.exists ? currentXpSnap.data() ?? {} : {};
    const metadata =
      xpData.metadata && typeof xpData.metadata === 'object'
        ? (xpData.metadata as Record<string, unknown>)
        : {};
    const punctualDelta = input.adjustmentAction === 'void'
      ? (attendance.is_punctual ? -1 : 0)
      : (attendance.is_punctual ? 0 : 1);
    const lateDelta = input.adjustmentAction === 'void'
      ? (attendance.is_punctual ? 0 : -1)
      : (attendance.is_punctual ? 0 : -1);
    const sessionsDelta = input.adjustmentAction === 'void' ? -1 : 0;

    const punctualCount = currentXpSnap.exists
      ? Math.max(0, Number(metadata.punctual_count ?? 0) + punctualDelta)
      : historyAfterAdjustment.filter(record => Boolean(record.is_punctual)).length;
    const lateCount = currentXpSnap.exists
      ? Math.max(0, Number(metadata.late_count ?? 0) + lateDelta)
      : historyAfterAdjustment.filter(record => !record.is_punctual).length;
    const totalSessions = currentXpSnap.exists
      ? Math.max(0, Number(metadata.total_sessions ?? 0) + sessionsDelta)
      : historyAfterAdjustment.length;
    const punctualityRate = totalSessions > 0
      ? Math.round((punctualCount / totalSessions) * 100)
      : 0;
    const previousTotalXP = currentXpSnap.exists
      ? Math.max(0, Number(xpData.total_xp ?? 0))
      : 0;
    const newTotalXP = currentXpSnap.exists
      ? Math.max(0, previousTotalXP + xpDelta)
      : Math.max(0, xpDelta);

    const stageSessions = {
      ...(metadata.stage_sessions && typeof metadata.stage_sessions === 'object'
        ? (metadata.stage_sessions as Record<string, number>)
        : {})
    };
    const stageId = typeof sessionPreData.stage_id === 'string' ? sessionPreData.stage_id : '';
    if (input.adjustmentAction === 'void' && stageId) {
      stageSessions[stageId] = Math.max(0, Number(stageSessions[stageId] ?? 0) - 1);
    }

    const nextMetadata = {
      ...metadata,
      total_sessions: totalSessions,
      punctual_count: punctualCount,
      late_count: lateCount,
      punctuality_rate: punctualityRate,
      current_streak: currentStreak,
      stage_sessions: stageSessions
    };

    const now = Timestamp.now();
    const adjustmentXPDelta = newTotalXP - previousTotalXP;
    resolvedXpDelta = adjustmentXPDelta;
    const worldId = String(
      attendance.world_id || currentSession.world_id || courseData.world_id || ''
    );

    const rankingValueId = currentCourseSnap.data()?.ranking_value_id;
    let rankingEntryRef: DocumentReference<DocumentData> | null = null;
    if (adjustmentXPDelta > 0 && rankingValueId === 'puntualidad') {
      if (
        settingSnap.exists &&
        settingSnap.data()?.is_active === true &&
        userSnap.exists &&
        !forwardEntrySnap.exists
      ) {
        rankingEntryRef = forwardEntryRef;
      }
    } else if (adjustmentXPDelta < 0 && originalAutoEntrySnap.exists && !reversalEntrySnap.exists) {
      const original = originalAutoEntrySnap.data() ?? {};
      if (
        original.source_type === 'configured_value' &&
        original.student_id === studentId &&
        original.course_id === courseId &&
        original.delta === -adjustmentXPDelta &&
        userSnap.exists
      ) {
        const currentUserXp = Number(userSnap.data()?.xp_total ?? 0);
        if (currentUserXp + adjustmentXPDelta < 0) {
          throw new AppError(
            'failed-precondition',
            'No se puede anular esta asistencia porque el XP global acreditado ya fue utilizado.'
          );
        }
        rankingEntryRef = reversalEntryRef;
      }
    }

    transaction.update(attendanceRef, {
      status: nextStatus,
      is_punctual: nextIsPunctual,
      xp_earned: nextXP,
      last_adjustment_id: adjustmentRef.id,
      last_adjustment_reason: input.reason,
      last_adjusted_by: actorId
    });

    transaction.update(sessionRef, {
      punctual_count: Math.max(0, Number(currentSession.punctual_count ?? 0) + punctualDelta),
      late_count: Math.max(0, Number(currentSession.late_count ?? 0) + lateDelta),
      absent_count: Math.max(
        0,
        Number(currentSession.absent_count ?? 0) + (input.adjustmentAction === 'void' ? 1 : 0)
      )
    });

    if (currentXpSnap.exists) {
      transaction.update(xpRef, {
        total_xp: newTotalXP,
        metadata: nextMetadata,
        last_attendance_adjustment_id: adjustmentRef.id,
        updated_at: now
      });
    } else {
      transaction.set(xpRef, {
        student_id: studentId,
        course_id: courseId,
        world_id: worldId,
        xp_record_id: xpRef.id,
        skill_type: 'puntualidad',
        total_xp: newTotalXP,
        metadata: nextMetadata,
        last_attendance_adjustment_id: adjustmentRef.id,
        created_at: now,
        updated_at: now
      });
    }

    transaction.set(adjustmentRef, {
      attendance_id: input.attendanceId,
      session_id: sessionId,
      student_id: studentId,
      course_id: courseId,
      world_id: worldId,
      xp_record_id: xpRef.id,
      action: input.adjustmentAction,
      reason: input.reason,
      actor_uid: actorId,
      previous_status: previousStatus,
      previous_is_punctual: Boolean(attendance.is_punctual),
      previous_xp_earned: previousXP,
      previous_total_xp: previousTotalXP,
      new_status: nextStatus,
      new_is_punctual: nextIsPunctual,
      new_xp_earned: nextXP,
      new_total_xp: newTotalXP,
      xp_delta: adjustmentXPDelta,
      ...(adjustmentXPDelta !== 0 ? { log_id: logRef.id } : {}),
      created_at: now
    });

    if (adjustmentXPDelta !== 0) {
      transaction.set(logRef, {
        student_id: studentId,
        course_id: courseId,
        world_id: worldId,
        skill_type: 'puntualidad',
        skill_name_snapshot: 'Puntualidad (ajuste)',
        xp_record_id: xpRef.id,
        xp_earned: adjustmentXPDelta,
        granted_by: actorId,
        granted_at: now,
        context: {
          session_id: sessionId,
          attendance_adjustment_id: adjustmentRef.id,
          is_punctual: nextIsPunctual,
          comment: input.reason
        },
        created_at: now
      });

      if (rankingEntryRef) {
        transaction.update(userRef, {
          xp_total: FieldValue.increment(adjustmentXPDelta),
          last_course_xp_event_id: rankingEntryRef.id,
          updated_at: now
        });
        transaction.set(rankingEntryRef, {
          student_id: studentId,
          course_id: courseId,
          delta: adjustmentXPDelta,
          source_type: 'configured_value',
          source_id: logRef.id,
          actor_id: actorId,
          created_at: now
        });
      }
    }
  });

  return {
    success: true,
    attendanceId: input.attendanceId,
    adjustmentAction: input.adjustmentAction,
    xpDelta: resolvedXpDelta
  };
}

export const manageAttendance = onCall(async request => {
  const parsed = manageAttendanceSchema.safeParse(request.data);
  if (!parsed.success) {
    throw zodErrorToHttpsError(parsed.error);
  }

  try {
    const data = parsed.data;
    switch (data.action) {
      case 'createSession': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleCreateSession(data, caller.uid, caller.role);
      }
      case 'rotateQr': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleRotateQr(data, caller.uid, caller.role);
      }
      case 'recordAttendance': {
        const studentId = requireAuth(request);
        return await handleRecordAttendance(data, studentId);
      }
      case 'adjustAttendance': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleAdjustAttendance(data, caller.uid, caller.role);
      }
    }
  } catch (error) {
    throw toHttpsError(error);
  }
});

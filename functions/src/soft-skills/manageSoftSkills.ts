import { createHash } from 'node:crypto';
import { onCall } from 'firebase-functions/v2/https';
import { z } from 'zod';
import {
  CONFIGURED_VALUE_XP_MAX,
  CONFIGURED_VALUE_XP_MIN,
  getSoftSkillXPDocumentId,
  LEGACY_BADGE_XP_LIMITS,
  mapSkillToThermometerAxis,
  sanitizeIdempotencySegment,
  validateSoftSkillXpRange
} from '../../../shared/domain';
import { requireRole } from '../lib/auth';
import { assertCourseManagementPermission } from '../lib/course-helpers';
import { AppError, toHttpsError, zodErrorToHttpsError } from '../lib/errors';
import { db, FieldValue, Timestamp } from '../lib/firebase-admin';

const grantSkillXpSchema = z.object({
  action: z.literal('grantSkillXp'),
  studentId: z.string().trim().min(1),
  courseId: z.string().trim().min(1),
  valueId: z.string().trim().min(1),
  xpAmount: z.number().int().min(CONFIGURED_VALUE_XP_MIN).max(CONFIGURED_VALUE_XP_MAX),
  recognitionReason: z.string().trim().min(3).max(500),
  comment: z.string().trim().max(500).optional(),
  idempotencyKey: z.string().trim().min(1).max(120).optional()
});

const grantBadgeInsigniaSchema = z.object({
  action: z.literal('grantBadgeInsignia'),
  studentId: z.string().trim().min(1),
  courseId: z.string().trim().min(1),
  skillType: z.enum(['innovacion', 'resiliencia', 'proactividad']),
  xpAmount: z.number().int().min(1).max(100),
  innovationLevel: z.enum(['estandar', 'disruptivo']).optional(),
  missionId: z.string().trim().min(1).optional(),
  taskId: z.string().trim().min(1).optional(),
  comment: z.string().trim().max(500).optional(),
  recognitionReason: z.string().trim().max(500).optional(),
  idempotencyKey: z.string().trim().min(1).max(120).optional()
});

const asertivaRowSchema = z.object({
  rowNumber: z.number().int().positive(),
  eventId: z.string().trim().min(1).optional(),
  studentId: z.string().trim().min(1),
  courseId: z.string().trim().min(1),
  xp: z.number().int().positive().max(100000),
  xpText: z.string().optional(),
  occurredAt: z.string().trim().min(1),
  source: z.string().trim().default('asertiva'),
  activityId: z.string().trim().min(1)
});

const importAsertivaXpSchema = z.object({
  action: z.literal('importAsertivaXp'),
  importBatchId: z.string().trim().min(1).max(120),
  fileName: z.string().trim().min(1).max(180),
  cutoffDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  minimumCutoffDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  rows: z.array(asertivaRowSchema).max(500)
});

const manageSoftSkillsSchema = z.discriminatedUnion('action', [
  grantSkillXpSchema,
  grantBadgeInsigniaSchema,
  importAsertivaXpSchema
]);

function isValidUtcDateOnly(dateStr: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function asertivaEventDocId(importBatchId: string, studentId: string, eventId?: string): string {
  if (eventId) {
    const hash = createHash('sha256').update(eventId).digest('hex');
    return `asertiva_${hash}`;
  }
  return `asertiva_${sanitizeIdempotencySegment(importBatchId)}_${sanitizeIdempotencySegment(studentId)}`;
}

async function handleGrantSkillXp(
  input: z.infer<typeof grantSkillXpSchema>,
  actorUid: string,
  callerRole: string
) {
  validateSoftSkillXpRange(input.valueId, input.xpAmount, 'configured_value');
  await assertCourseManagementPermission(actorUid, callerRole, input.courseId);

  const xpDocId = getSoftSkillXPDocumentId(input.studentId, input.courseId, input.valueId);
  const xpRef = db.collection('soft_skills_xp').doc(xpDocId);
  const logRef = input.idempotencyKey
    ? db.collection('soft_skills_log').doc(`soft_skill_${sanitizeIdempotencySegment(input.idempotencyKey)}`)
    : db.collection('soft_skills_log').doc();

  const courseRef = db.collection('courses').doc(input.courseId);
  const settingRef = courseRef.collection('value_settings').doc(input.valueId);
  const userRef = db.collection('users').doc(input.studentId);
  const rankingLedgerId = `configured_value_${logRef.id}`;
  const rankingLedgerRef = db.collection('course_xp_ledger').doc(rankingLedgerId);

  return db.runTransaction(async transaction => {
    const [courseSnap, settingSnap, xpSnap, logSnap, userSnap, rankingLedgerSnap] =
      await Promise.all([
        transaction.get(courseRef),
        transaction.get(settingRef),
        transaction.get(xpRef),
        transaction.get(logRef),
        transaction.get(userRef),
        transaction.get(rankingLedgerRef)
      ]);

    if (logSnap.exists) {
      return {
        success: true,
        alreadyGranted: true,
        xpEarned: 0,
        logId: logRef.id,
        thermometerAxis: mapSkillToThermometerAxis(input.valueId)
      };
    }

    if (!courseSnap.exists) {
      throw new AppError('not-found', 'No se encontró el curso.');
    }
    const courseData = courseSnap.data() ?? {};
    const worldId = typeof courseData.world_id === 'string' ? courseData.world_id : '';
    if (!worldId) {
      throw new AppError('failed-precondition', 'El curso no tiene un mundo válido.');
    }

    const settingData = settingSnap.data();
    if (
      !settingSnap.exists ||
      settingData?.course_id !== input.courseId ||
      settingData?.value_id !== input.valueId ||
      settingData?.is_active !== true
    ) {
      throw new AppError('failed-precondition', 'El valor debe estar activo en la configuración del curso.');
    }

    if (!userSnap.exists) {
      throw new AppError('not-found', 'No se encontró el perfil del estudiante.');
    }

    const now = Timestamp.now();

    if (xpSnap.exists) {
      const current = xpSnap.data() ?? {};
      if (
        current.student_id !== input.studentId ||
        current.course_id !== input.courseId ||
        current.skill_type !== input.valueId ||
        typeof current.total_xp !== 'number' ||
        !Number.isFinite(current.total_xp) ||
        current.total_xp < 0
      ) {
        throw new AppError('failed-precondition', 'El registro de XP del valor tiene datos incompatibles.');
      }
      transaction.update(xpRef, {
        total_xp: current.total_xp + input.xpAmount,
        updated_at: now,
        last_manual_log_id: logRef.id
      });
    } else {
      transaction.set(xpRef, {
        student_id: input.studentId,
        course_id: input.courseId,
        world_id: worldId,
        skill_type: input.valueId,
        total_xp: input.xpAmount,
        metadata: {},
        last_manual_log_id: logRef.id,
        created_at: now,
        updated_at: now
      });
    }

    transaction.set(logRef, {
      student_id: input.studentId,
      course_id: input.courseId,
      world_id: worldId,
      skill_type: input.valueId,
      skill_name_snapshot: settingData.name_snapshot ?? input.valueId,
      xp_record_id: xpRef.id,
      xp_earned: input.xpAmount,
      granted_by: actorUid,
      granted_at: now,
      context: {
        recognition_reason: input.recognitionReason,
        ...(input.comment ? { comment: input.comment } : {})
      },
      created_at: now
    });

    let addedToRanking = false;
    if (courseData.ranking_value_id === input.valueId && !rankingLedgerSnap.exists) {
      transaction.set(rankingLedgerRef, {
        student_id: input.studentId,
        course_id: input.courseId,
        delta: input.xpAmount,
        source_type: 'configured_value',
        source_id: logRef.id,
        actor_id: actorUid,
        created_at: now
      });
      transaction.update(userRef, {
        xp_total: FieldValue.increment(input.xpAmount),
        last_course_xp_event_id: rankingLedgerId,
        updated_at: now
      });
      addedToRanking = true;
    }

    return {
      success: true,
      alreadyGranted: false,
      xpEarned: input.xpAmount,
      logId: logRef.id,
      addedToRanking,
      thermometerAxis: mapSkillToThermometerAxis(input.valueId)
    };
  });
}

async function handleGrantBadgeInsignia(
  input: z.infer<typeof grantBadgeInsigniaSchema>,
  actorUid: string,
  callerRole: string
) {
  validateSoftSkillXpRange(input.skillType, input.xpAmount, 'legacy_badge');
  await assertCourseManagementPermission(actorUid, callerRole, input.courseId);

  const xpDocId = getSoftSkillXPDocumentId(input.studentId, input.courseId, input.skillType);
  const xpRef = db.collection('soft_skills_xp').doc(xpDocId);
  const logRef = input.idempotencyKey
    ? db.collection('soft_skills_log').doc(`badge_${sanitizeIdempotencySegment(input.idempotencyKey)}`)
    : db.collection('soft_skills_log').doc();

  const courseRef = db.collection('courses').doc(input.courseId);
  const settingRef = courseRef.collection('value_settings').doc(input.skillType);
  const userRef = db.collection('users').doc(input.studentId);
  const rankingLedgerId = `configured_value_${logRef.id}`;
  const rankingLedgerRef = db.collection('course_xp_ledger').doc(rankingLedgerId);

  return db.runTransaction(async transaction => {
    const [courseSnap, settingSnap, xpSnap, logSnap, userSnap, rankingLedgerSnap] =
      await Promise.all([
        transaction.get(courseRef),
        transaction.get(settingRef),
        transaction.get(xpRef),
        transaction.get(logRef),
        transaction.get(userRef),
        transaction.get(rankingLedgerRef)
      ]);

    if (logSnap.exists) {
      return {
        success: true,
        alreadyGranted: true,
        xpEarned: 0,
        logId: logRef.id,
        thermometerAxis: mapSkillToThermometerAxis(input.skillType)
      };
    }

    if (!courseSnap.exists) {
      throw new AppError('not-found', 'No se encontró el curso.');
    }
    if (!userSnap.exists) {
      throw new AppError('not-found', 'No se encontró el perfil del estudiante.');
    }

    const courseData = courseSnap.data() ?? {};
    const worldId = typeof courseData.world_id === 'string' ? courseData.world_id : '';
    const now = Timestamp.now();

    const existingXp = xpSnap.exists ? xpSnap.data() ?? {} : {};
    const existingMeta =
      existingXp.metadata && typeof existingXp.metadata === 'object'
        ? { ...(existingXp.metadata as Record<string, unknown>) }
        : {};
    const newTotalXp = Number(existingXp.total_xp ?? 0) + input.xpAmount;

    const nextMetadata: Record<string, unknown> = { ...existingMeta };
    if (input.skillType === 'innovacion') {
      const totalEvaluations = Number(existingMeta.total_evaluations ?? 0) + 1;
      const estandarCount =
        Number(existingMeta.estandar_count ?? 0) + (input.innovationLevel === 'estandar' ? 1 : 0);
      const disruptivoCount =
        Number(existingMeta.disruptivo_count ?? 0) + (input.innovationLevel === 'disruptivo' ? 1 : 0);
      const qualityRatio = Math.round((disruptivoCount / totalEvaluations) * 100);
      nextMetadata.total_evaluations = totalEvaluations;
      nextMetadata.estandar_count = estandarCount;
      nextMetadata.disruptivo_count = disruptivoCount;
      nextMetadata.quality_ratio = qualityRatio;
    } else {
      const totalRecognitions = Number(existingMeta.total_recognitions ?? 0) + 1;
      nextMetadata.total_recognitions = totalRecognitions;
      nextMetadata.avg_xp_per_recognition = LEGACY_BADGE_XP_LIMITS[input.skillType].defaultXp;
    }

    if (xpSnap.exists) {
      transaction.update(xpRef, {
        total_xp: newTotalXp,
        metadata: nextMetadata,
        updated_at: now
      });
    } else {
      transaction.set(xpRef, {
        student_id: input.studentId,
        course_id: input.courseId,
        world_id: worldId,
        skill_type: input.skillType,
        total_xp: newTotalXp,
        metadata: nextMetadata,
        created_at: now,
        updated_at: now
      });
    }

    const context: Record<string, unknown> = {};
    if (input.innovationLevel) context.innovation_level = input.innovationLevel;
    if (input.missionId) context.mission_id = input.missionId;
    if (input.taskId) context.task_id = input.taskId;
    if (input.comment) context.comment = input.comment;
    if (input.recognitionReason) context.recognition_reason = input.recognitionReason;

    transaction.set(logRef, {
      student_id: input.studentId,
      course_id: input.courseId,
      world_id: worldId,
      skill_type: input.skillType,
      xp_record_id: xpRef.id,
      xp_earned: input.xpAmount,
      granted_by: actorUid,
      granted_at: now,
      context,
      created_at: now
    });

    let addedToRanking = false;
    if (
      courseData.ranking_value_id === input.skillType &&
      settingSnap.exists &&
      settingSnap.data()?.is_active === true &&
      !rankingLedgerSnap.exists
    ) {
      transaction.set(rankingLedgerRef, {
        student_id: input.studentId,
        course_id: input.courseId,
        delta: input.xpAmount,
        source_type: 'configured_value',
        source_id: logRef.id,
        actor_id: actorUid,
        created_at: now
      });
      transaction.update(userRef, {
        xp_total: FieldValue.increment(input.xpAmount),
        last_course_xp_event_id: rankingLedgerId,
        updated_at: now
      });
      addedToRanking = true;
    }

    return {
      success: true,
      alreadyGranted: false,
      xpEarned: input.xpAmount,
      logId: logRef.id,
      addedToRanking,
      thermometerAxis: mapSkillToThermometerAxis(input.skillType)
    };
  });
}

async function handleImportAsertivaXp(
  input: z.infer<typeof importAsertivaXpSchema>,
  actorUid: string,
  callerRole: string
) {
  if (
    !isValidUtcDateOnly(input.cutoffDate) ||
    !isValidUtcDateOnly(input.minimumCutoffDate) ||
    input.cutoffDate < input.minimumCutoffDate
  ) {
    throw new AppError(
      'invalid-argument',
      `La fecha de inicio no puede ser anterior a ${input.minimumCutoffDate} UTC.`
    );
  }

  // Verificar permisos por curso si el llamador es docente
  if (callerRole !== 'admin') {
    const uniqueCourseIds = [...new Set(input.rows.map(row => row.courseId))];
    await Promise.all(
      uniqueCourseIds.map(courseId =>
        assertCourseManagementPermission(actorUid, callerRole, courseId)
      )
    );
  }

  const cutoffMillis = Date.parse(`${input.cutoffDate}T00:00:00.000Z`);
  const batchRef = db.collection('xp_import_batches').doc(input.importBatchId);
  const now = Timestamp.now();

  await batchRef.set({
    source: 'asertiva',
    cutoff_date: input.cutoffDate,
    cutoff_at: Timestamp.fromMillis(cutoffMillis),
    file_name: input.fileName,
    actor_id: actorUid,
    row_count: input.rows.length,
    status: 'processing',
    imported_count: 0,
    already_imported_count: 0,
    rejected_count: 0,
    xp_total: 0,
    created_at: now
  }, { merge: true });

  const results: Array<{
    rowNumber: number;
    eventId?: string;
    studentId: string;
    courseId: string;
    outcome: 'imported' | 'already_imported' | 'rejected';
    reason: string;
    xp: number;
  }> = [];

  for (const row of input.rows) {
    const reportRef = batchRef.collection('rows').doc(String(row.rowNumber).padStart(6, '0'));
    const occurredMillis = Date.parse(row.occurredAt);
    if (Number.isNaN(occurredMillis) || occurredMillis < cutoffMillis) {
      const reason = Number.isNaN(occurredMillis)
        ? 'occurred_at inválido.'
        : `occurred_at es anterior a la fecha de inicio acordada (${input.cutoffDate} UTC).`;
      await reportRef.set({
        batch_id: input.importBatchId,
        actor_id: actorUid,
        row_number: row.rowNumber,
        event_id: row.eventId ?? null,
        result: 'rejected',
        reason,
        student_id: row.studentId,
        course_id: row.courseId,
        xp: row.xpText ?? String(row.xp),
        occurred_at: row.occurredAt,
        source: row.source,
        activity_id: row.activityId,
        created_at: now
      });
      results.push({
        rowNumber: row.rowNumber,
        eventId: row.eventId,
        studentId: row.studentId,
        courseId: row.courseId,
        outcome: 'rejected',
        reason,
        xp: row.xp
      });
      continue;
    }

    const entryId = asertivaEventDocId(input.importBatchId, row.studentId, row.eventId);
    const eventRef = db.collection('course_xp_ledger').doc(entryId);
    const userRef = db.collection('users').doc(row.studentId);
    const courseRef = db.collection('courses').doc(row.courseId);
    const membershipRef = db
      .collection('course_memberships')
      .doc(row.studentId)
      .collection('courses')
      .doc(row.courseId);

    const rowResult = await db.runTransaction(async transaction => {
      const [eventSnap, userSnap, courseSnap, membershipSnap] = await Promise.all([
        transaction.get(eventRef),
        transaction.get(userRef),
        transaction.get(courseRef),
        transaction.get(membershipRef)
      ]);

      const txNow = Timestamp.now();
      let outcome: 'imported' | 'already_imported' | 'rejected' = 'rejected';
      let reason = '';

      if (eventSnap.exists) {
        const existing = eventSnap.data() ?? {};
        const matchesSamePayload =
          existing.source_type === 'asertiva' &&
          existing.student_id === row.studentId &&
          existing.course_id === row.courseId &&
          existing.delta === row.xp &&
          existing.activity_id === row.activityId &&
          (!row.eventId || existing.external_event_id === row.eventId);

        if (matchesSamePayload) {
          outcome = 'already_imported';
          reason = 'El evento ya está acreditado con los mismos datos.';
        } else {
          outcome = 'rejected';
          reason = 'Conflicto: el identificador del evento ya existe con datos distintos.';
        }
      } else if (
        !userSnap.exists ||
        userSnap.data()?.role !== 'estudiante' ||
        userSnap.data()?.is_active !== true
      ) {
        reason = 'student_id no corresponde a un estudiante activo de Kairos.';
      } else if (!courseSnap.exists || courseSnap.data()?.is_active !== true) {
        reason = 'course_id no corresponde a un curso activo de Kairos.';
      } else if (
        !membershipSnap.exists ||
        membershipSnap.data()?.user_id !== row.studentId ||
        membershipSnap.data()?.course_id !== row.courseId ||
        membershipSnap.data()?.is_active !== true
      ) {
        reason = 'El estudiante no tiene una inscripción activa en el curso indicado.';
      } else {
        const currentXp = userSnap.data()?.xp_total ?? 0;
        if (
          typeof currentXp !== 'number' ||
          !Number.isSafeInteger(currentXp) ||
          currentXp < 0 ||
          currentXp + row.xp > Number.MAX_SAFE_INTEGER
        ) {
          reason = 'El saldo actual del estudiante no permite acreditar este XP de forma segura.';
        } else {
          transaction.update(userRef, {
            xp_total: FieldValue.increment(row.xp),
            last_course_xp_event_id: entryId,
            updated_at: txNow
          });
          transaction.set(eventRef, {
            student_id: row.studentId,
            course_id: row.courseId,
            delta: row.xp,
            source_type: 'asertiva',
            source_id: row.activityId,
            actor_id: actorUid,
            created_at: txNow,
            ...(row.eventId ? { external_event_id: row.eventId } : {}),
            activity_id: row.activityId,
            occurred_at: Timestamp.fromMillis(occurredMillis),
            import_batch_id: input.importBatchId
          });
          outcome = 'imported';
          reason = 'XP acreditado.';
        }
      }

      transaction.set(reportRef, {
        batch_id: input.importBatchId,
        actor_id: actorUid,
        row_number: row.rowNumber,
        event_id: row.eventId ?? null,
        result: outcome,
        reason,
        student_id: row.studentId,
        course_id: row.courseId,
        xp: row.xpText ?? String(row.xp),
        occurred_at: row.occurredAt,
        source: row.source,
        activity_id: row.activityId,
        created_at: txNow
      });

      return {
        rowNumber: row.rowNumber,
        eventId: row.eventId,
        studentId: row.studentId,
        courseId: row.courseId,
        outcome,
        reason,
        xp: row.xp
      };
    });

    results.push(rowResult);
  }

  const importedCount = results.filter(r => r.outcome === 'imported').length;
  const alreadyImportedCount = results.filter(r => r.outcome === 'already_imported').length;
  const rejectedCount = results.filter(r => r.outcome === 'rejected').length;
  const xpTotal = results.reduce(
    (sum, r) => sum + (r.outcome === 'imported' ? r.xp : 0),
    0
  );
  const status = rejectedCount > 0 ? 'completed_with_rejections' : 'completed';
  const completedAt = Timestamp.now();

  await batchRef.update({
    status,
    imported_count: importedCount,
    already_imported_count: alreadyImportedCount,
    rejected_count: rejectedCount,
    xp_total: xpTotal,
    completed_at: completedAt
  });

  return {
    batchId: input.importBatchId,
    actorId: actorUid,
    createdAtMs: now.toMillis(),
    status,
    importedCount,
    alreadyImportedCount,
    rejectedCount,
    xpTotal,
    rows: results
  };
}

export const manageSoftSkills = onCall({ timeoutSeconds: 60 }, async request => {
  const parsed = manageSoftSkillsSchema.safeParse(request.data);
  if (!parsed.success) {
    throw zodErrorToHttpsError(parsed.error);
  }

  try {
    const caller = await requireRole(request, ['admin', 'docente']);
    const data = parsed.data;

    switch (data.action) {
      case 'grantSkillXp':
        return await handleGrantSkillXp(data, caller.uid, caller.role);
      case 'grantBadgeInsignia':
        return await handleGrantBadgeInsignia(data, caller.uid, caller.role);
      case 'importAsertivaXp':
        return await handleImportAsertivaXp(data, caller.uid, caller.role);
    }
  } catch (error) {
    throw toHttpsError(error);
  }
});

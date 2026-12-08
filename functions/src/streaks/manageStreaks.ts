import { onCall } from 'firebase-functions/v2/https';
import { z } from 'zod';
import {
  addDaysToDateStr,
  applyJustifiedDayToStreak,
  formatDateInTimeZone,
  isShieldActiveOnDate,
  MAX_SHIELDS,
  SHIELD_ACTIVE_DAYS,
  SHIELD_COST_XP,
  type StreakData
} from '../../../shared/domain';
import { requireAuth, requireRole } from '../lib/auth';
import {
  assertCourseManagementPermission,
  DEFAULT_STREAK_DATA,
  isStudentEnrolledInCourse,
  resolveCourseTimeZone
} from '../lib/course-helpers';
import { AppError, toHttpsError, zodErrorToHttpsError } from '../lib/errors';
import { db, Timestamp } from '../lib/firebase-admin';

const buyShieldSchema = z.object({
  action: z.literal('buyShield'),
  courseId: z.string().trim().min(1)
});

const activateShieldSchema = z.object({
  action: z.literal('activateShield'),
  courseId: z.string().trim().min(1)
});

const createJustificationSchema = z.object({
  action: z.literal('createJustification'),
  studentId: z.string().trim().min(1),
  courseId: z.string().trim().min(1),
  absenceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().trim().min(3).max(500),
  category: z.enum(['medical', 'academic', 'family', 'institutional', 'other']).default('other'),
  protectsStreak: z.boolean().default(true),
  evidenceNote: z.string().trim().max(500).optional()
});

const revokeJustificationSchema = z.object({
  action: z.literal('revokeJustification'),
  justificationId: z.string().trim().min(1),
  revokeReason: z.string().trim().min(3).max(500)
});

const manageStreaksSchema = z.discriminatedUnion('action', [
  buyShieldSchema,
  activateShieldSchema,
  createJustificationSchema,
  revokeJustificationSchema
]);

function streakDocRef(userId: string, courseId: string) {
  return db.collection('user_streaks').doc(`${userId}_${courseId}`);
}

async function handleBuyShield(
  input: z.infer<typeof buyShieldSchema>,
  studentId: string
) {
  const enrolled = await isStudentEnrolledInCourse(studentId, input.courseId);
  if (!enrolled) {
    return { success: false, message: 'No estás inscrito en este curso' };
  }

  const userRef = db.collection('users').doc(studentId);
  const streakRef = streakDocRef(studentId, input.courseId);

  return db.runTransaction(async transaction => {
    const [userSnap, streakSnap] = await Promise.all([
      transaction.get(userRef),
      transaction.get(streakRef)
    ]);

    if (!userSnap.exists) {
      return { success: false, message: 'Usuario no encontrado' };
    }

    const userData = userSnap.data() ?? {};
    const stored = streakSnap.exists ? streakSnap.data() ?? {} : {};
    const streak: StreakData = { ...DEFAULT_STREAK_DATA, ...stored };
    const xp = Number(userData.xp_total ?? 0);

    if (xp < SHIELD_COST_XP) {
      return {
        success: false,
        message: `Necesitas ${SHIELD_COST_XP} XP para comprar un escudo`
      };
    }
    if (streak.streak_shield_count >= MAX_SHIELDS) {
      return { success: false, message: 'Ya tienes el máximo de 3 escudos' };
    }

    const purchaseNumber = (streak.shield_purchases_total ?? 0) + 1;
    const eventId = `shield_${studentId}_${input.courseId}_${purchaseNumber}`;
    const eventRef = db.collection('course_xp_ledger').doc(eventId);
    const eventSnap = await transaction.get(eventRef);
    if (eventSnap.exists) {
      throw new AppError('already-exists', 'El evento de compra del escudo ya existe.');
    }

    const now = Timestamp.now();
    const nextShieldCount = streak.streak_shield_count + 1;

    transaction.update(userRef, {
      xp_total: xp - SHIELD_COST_XP,
      last_course_xp_event_id: eventId,
      last_streak_shield_purchase_course_id: input.courseId,
      updated_at: now
    });
    transaction.set(streakRef, {
      ...streak,
      user_id: studentId,
      course_id: input.courseId,
      shield_purchases_total: purchaseNumber,
      streak_shield_count: nextShieldCount,
      created_at: stored.created_at ?? now,
      updated_at: now
    });
    transaction.set(eventRef, {
      student_id: studentId,
      course_id: input.courseId,
      delta: -SHIELD_COST_XP,
      source_type: 'streak_shield',
      source_id: eventId,
      actor_id: studentId,
      created_at: now
    });

    return {
      success: true,
      message: `¡Escudo adquirido! Tienes ${nextShieldCount} escudo(s)`,
      shieldCount: nextShieldCount,
      xpTotal: xp - SHIELD_COST_XP
    };
  });
}

async function handleActivateShield(
  input: z.infer<typeof activateShieldSchema>,
  studentId: string
) {
  const courseSnap = await db.collection('courses').doc(input.courseId).get();
  if (!courseSnap.exists) {
    return { success: false, message: 'Curso no encontrado' };
  }
  const timeZone = await resolveCourseTimeZone(
    courseSnap.data(),
    courseSnap.data()?.world_id
  );

  const streakRef = streakDocRef(studentId, input.courseId);

  return db.runTransaction(async transaction => {
    const streakSnap = await transaction.get(streakRef);
    if (!streakSnap.exists) {
      return { success: false, message: 'No tienes escudos disponibles' };
    }

    const stored = streakSnap.data() ?? {};
    const streak: StreakData = { ...DEFAULT_STREAK_DATA, ...stored };

    if (streak.streak_shield_count <= 0) {
      return { success: false, message: 'No tienes escudos disponibles' };
    }

    const now = Timestamp.now();
    const today = formatDateInTimeZone(now.toDate(), timeZone);
    if (isShieldActiveOnDate(streak.shield_active_until, today)) {
      return { success: false, message: 'Ya tienes un escudo activo' };
    }

    const untilDate = addDaysToDateStr(today, SHIELD_ACTIVE_DAYS);
    transaction.update(streakRef, {
      streak_shield_count: streak.streak_shield_count - 1,
      shield_active_until: untilDate,
      shield_used_dates: [...streak.shield_used_dates, today],
      updated_at: now
    });

    return {
      success: true,
      message: `¡Escudo activado! Tu racha está protegida por 48 horas (hasta ${untilDate})`,
      shieldActiveUntil: untilDate,
      shieldCount: streak.streak_shield_count - 1
    };
  });
}

async function handleCreateJustification(
  input: z.infer<typeof createJustificationSchema>,
  actorUid: string,
  callerRole: string
) {
  const courseData = await assertCourseManagementPermission(
    actorUid,
    callerRole,
    input.courseId
  );
  const worldId = String(courseData.world_id ?? '');

  const enrolled = await isStudentEnrolledInCourse(input.studentId, input.courseId);
  if (!enrolled) {
    throw new AppError('failed-precondition', 'El estudiante no está inscrito en este curso.');
  }

  const justRef = db.collection('absence_justifications').doc();
  const streakRef = streakDocRef(input.studentId, input.courseId);

  await db.runTransaction(async transaction => {
    const streakSnap = input.protectsStreak
      ? await transaction.get(streakRef)
      : null;

    const now = Timestamp.now();
    transaction.set(justRef, {
      student_id: input.studentId,
      course_id: input.courseId,
      world_id: worldId,
      absence_date: input.absenceDate,
      reason: input.reason,
      category: input.category,
      protects_streak: input.protectsStreak,
      ...(input.evidenceNote ? { evidence_note: input.evidenceNote } : {}),
      granted_by: actorUid,
      status: 'active',
      created_at: now,
      updated_at: now
    });

    if (input.protectsStreak && streakSnap) {
      const stored = streakSnap.exists ? streakSnap.data() ?? {} : {};
      const currentStreak: StreakData = { ...DEFAULT_STREAK_DATA, ...stored };
      const updatedStreak = applyJustifiedDayToStreak(currentStreak, input.absenceDate, true);

      transaction.set(streakRef, {
        ...updatedStreak,
        user_id: input.studentId,
        course_id: input.courseId,
        created_at: stored.created_at ?? now,
        updated_at: now
      });
    }
  });

  return {
    success: true,
    justificationId: justRef.id
  };
}

async function handleRevokeJustification(
  input: z.infer<typeof revokeJustificationSchema>,
  actorUid: string,
  callerRole: string
) {
  const justRef = db.collection('absence_justifications').doc(input.justificationId);
  const justPreSnap = await justRef.get();
  if (!justPreSnap.exists) {
    throw new AppError('not-found', 'Justificación no encontrada');
  }

  const justPre = justPreSnap.data() ?? {};
  const courseId = String(justPre.course_id ?? '');
  const studentId = String(justPre.student_id ?? '');
  const absenceDate = String(justPre.absence_date ?? '');
  await assertCourseManagementPermission(actorUid, callerRole, courseId);

  // Verificar si existen otras justificaciones activas que protejan esa misma fecha
  const otherActiveSnap = await db
    .collection('absence_justifications')
    .where('student_id', '==', studentId)
    .where('course_id', '==', courseId)
    .where('absence_date', '==', absenceDate)
    .where('status', '==', 'active')
    .get();

  const hasOtherActiveProtection = otherActiveSnap.docs.some(
    docSnap => docSnap.id !== input.justificationId && docSnap.data().protects_streak === true
  );

  const streakRef = streakDocRef(studentId, courseId);

  return db.runTransaction(async transaction => {
    const [justSnap, streakSnap] = await Promise.all([
      transaction.get(justRef),
      transaction.get(streakRef)
    ]);

    if (!justSnap.exists) {
      throw new AppError('not-found', 'Justificación no encontrada');
    }
    const justData = justSnap.data() ?? {};
    if (justData.status === 'revoked') {
      throw new AppError('failed-precondition', 'Esta justificación ya fue revocada');
    }

    const now = Timestamp.now();
    transaction.update(justRef, {
      status: 'revoked',
      revoked_by: actorUid,
      revoke_reason: input.revokeReason,
      updated_at: now
    });

    if (justData.protects_streak === true && !hasOtherActiveProtection && streakSnap.exists) {
      const stored = streakSnap.data() ?? {};
      const currentStreak: StreakData = { ...DEFAULT_STREAK_DATA, ...stored };
      const updatedStreak = applyJustifiedDayToStreak(currentStreak, absenceDate, false);
      transaction.update(streakRef, {
        activity_log: updatedStreak.activity_log,
        updated_at: now
      });
    }

    return {
      success: true,
      justificationId: input.justificationId
    };
  });
}

export const manageStreaks = onCall(async request => {
  const parsed = manageStreaksSchema.safeParse(request.data);
  if (!parsed.success) {
    throw zodErrorToHttpsError(parsed.error);
  }

  try {
    const data = parsed.data;
    switch (data.action) {
      case 'buyShield': {
        const studentUid = requireAuth(request);
        return await handleBuyShield(data, studentUid);
      }
      case 'activateShield': {
        const studentUid = requireAuth(request);
        return await handleActivateShield(data, studentUid);
      }
      case 'createJustification': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleCreateJustification(data, caller.uid, caller.role);
      }
      case 'revokeJustification': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleRevokeJustification(data, caller.uid, caller.role);
      }
    }
  } catch (error) {
    throw toHttpsError(error);
  }
});

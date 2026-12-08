import { createHash, randomBytes } from 'node:crypto';
import { onCall } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { requireAuth, requireRole, type UserRole } from '../lib/auth';
import { assertCourseManagementPermission } from '../lib/course-helpers';
import { AppError, toHttpsError, zodErrorToHttpsError } from '../lib/errors';
import { auth, db, Timestamp } from '../lib/firebase-admin';

const createInvitationSchema = z.object({
  action: z.literal('createInvitation'),
  email: z.string().trim().email(),
  role: z.enum(['docente', 'estudiante']),
  worldId: z.string().trim().min(1).optional(),
  courseId: z.string().trim().min(1).optional(),
  expiresInDays: z.number().int().min(1).max(90).default(7)
});

const revokeInvitationSchema = z.object({
  action: z.literal('revokeInvitation'),
  invitationId: z.string().trim().min(1)
});

const acceptInvitationSchema = z.object({
  action: z.literal('acceptInvitation'),
  token: z.string().trim().min(16),
  name: z.string().trim().max(120).optional()
});

const approveDocenteSchema = z.object({
  action: z.literal('approveDocente'),
  docenteId: z.string().trim().min(1)
});

const rejectDocenteSchema = z.object({
  action: z.literal('rejectDocente'),
  docenteId: z.string().trim().min(1),
  reason: z.string().trim().min(3).max(500)
});

const syncUserClaimsSchema = z.object({
  action: z.literal('syncUserClaims'),
  targetUid: z.string().trim().min(1).optional()
});

const manageAccessSchema = z.discriminatedUnion('action', [
  createInvitationSchema,
  revokeInvitationSchema,
  acceptInvitationSchema,
  approveDocenteSchema,
  rejectDocenteSchema,
  syncUserClaimsSchema
]);

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function hashToken(token: string): string {
  return createHash('sha256').update(token.trim()).digest('hex');
}

async function syncAuthCustomClaims(
  uid: string,
  role: UserRole,
  worldId: string | null
): Promise<void> {
  const userRecord = await auth.getUser(uid);
  const existingClaims = userRecord.customClaims ?? {};
  await auth.setCustomUserClaims(uid, {
    ...existingClaims,
    role,
    worldId
  });
}

async function handleCreateInvitation(
  input: z.infer<typeof createInvitationSchema>,
  actorUid: string,
  callerRole: UserRole
) {
  const email = normalizeEmail(input.email);

  if (callerRole === 'docente' && input.role !== 'estudiante') {
    throw new AppError('permission-denied', 'Solo los administradores pueden invitar docentes.');
  }

  let worldId = input.worldId ?? '';
  let courseId: string | undefined;
  let courseName: string | undefined;

  if (input.role === 'estudiante') {
    if (!input.courseId) {
      throw new AppError('invalid-argument', 'Debes seleccionar el curso para invitar un estudiante.');
    }
    const courseData = await assertCourseManagementPermission(
      actorUid,
      callerRole,
      input.courseId
    );
    courseId = input.courseId;
    courseName = typeof courseData.name === 'string' ? courseData.name : undefined;
    worldId = String(courseData.world_id ?? '');
  } else {
    if (!worldId) {
      throw new AppError('invalid-argument', 'Debes seleccionar el mundo para invitar un docente.');
    }
  }

  const worldSnap = await db.collection('worlds').doc(worldId).get();
  if (!worldSnap.exists || worldSnap.data()?.is_active !== true) {
    throw new AppError('failed-precondition', 'El mundo seleccionado no está activo.');
  }

  const existingPendingSnap = await db
    .collection('invitations')
    .where('email', '==', email)
    .where('status', '==', 'pending')
    .get();

  const nowMillis = Date.now();
  const hasDuplicate = existingPendingSnap.docs.some(docSnap => {
    const current = docSnap.data();
    const sameTarget = input.role === 'docente'
      ? current.world_id === worldId
      : current.course_id === courseId;
    const expiresMs = typeof current.expires_at?.toMillis === 'function'
      ? current.expires_at.toMillis()
      : 0;
    return current.role === input.role && sameTarget && expiresMs > nowMillis;
  });

  if (hasDuplicate) {
    throw new AppError(
      'already-exists',
      input.role === 'docente'
        ? 'Ya existe una invitación pendiente para este correo y mundo.'
        : 'Ya existe una invitación pendiente para este correo y curso.'
    );
  }

  const token = randomBytes(24).toString('base64url');
  const tokenHash = hashToken(token);
  const now = Timestamp.now();
  const expiresAt = Timestamp.fromMillis(
    now.toMillis() + input.expiresInDays * 24 * 60 * 60 * 1000
  );

  const invitationPayload = {
    email,
    role: input.role,
    world_id: worldId,
    ...(courseId ? { course_id: courseId, course_name: courseName ?? '' } : {}),
    created_by: actorUid,
    created_at: now,
    expires_at: expiresAt,
    status: 'pending'
  };

  await db.collection('invitations').doc(tokenHash).set(invitationPayload);

  return {
    invitationId: tokenHash,
    token,
    worldId,
    ...(courseId ? { courseId } : {}),
    expiresAtMs: expiresAt.toMillis()
  };
}

async function handleRevokeInvitation(
  input: z.infer<typeof revokeInvitationSchema>,
  actorUid: string,
  callerRole: UserRole
) {
  const invitationRef = db.collection('invitations').doc(input.invitationId);

  await db.runTransaction(async transaction => {
    const snap = await transaction.get(invitationRef);
    if (!snap.exists) {
      throw new AppError('not-found', 'No se encontró la invitación.');
    }
    const data = snap.data() ?? {};
    if (callerRole !== 'admin' && data.created_by !== actorUid) {
      throw new AppError('permission-denied', 'No tienes permisos para revocar esta invitación.');
    }
    if (data.status !== 'pending') {
      throw new AppError('failed-precondition', 'Solo se pueden revocar invitaciones pendientes.');
    }

    const now = Timestamp.now();
    transaction.update(invitationRef, {
      status: 'revoked',
      revoked_by: actorUid,
      revoked_at: now,
      updated_at: now
    });
  });

  return { success: true, invitationId: input.invitationId };
}

async function handleAcceptInvitation(
  input: z.infer<typeof acceptInvitationSchema>,
  actorUid: string,
  tokenEmail: string | undefined
) {
  const actorEmail = tokenEmail ? normalizeEmail(tokenEmail) : '';
  if (!actorEmail) {
    throw new AppError('failed-precondition', 'Tu sesión no tiene un correo verificado.');
  }

  const tokenHash = hashToken(input.token);
  const invitationRef = db.collection('invitations').doc(tokenHash);
  const userRef = db.collection('users').doc(actorUid);

  const result = await db.runTransaction(async transaction => {
    const [invitationSnap, userSnap] = await Promise.all([
      transaction.get(invitationRef),
      transaction.get(userRef)
    ]);

    if (!invitationSnap.exists) {
      throw new AppError('not-found', 'El enlace de invitación no existe.');
    }

    const invitation = invitationSnap.data() ?? {};
    if (invitation.email !== actorEmail) {
      throw new AppError('permission-denied', `Esta invitación está dirigida a ${String(invitation.email)}.`);
    }

    if (invitation.status === 'accepted') {
      if (invitation.accepted_by === actorUid) {
        return {
          alreadyAccepted: true,
          role: invitation.role as Exclude<UserRole, 'admin'>,
          worldId: String(invitation.world_id ?? '')
        };
      }
      throw new AppError('failed-precondition', 'Esta invitación ya fue utilizada por otra cuenta.');
    }

    const now = Timestamp.now();
    const expiresAtMs = typeof invitation.expires_at?.toMillis === 'function'
      ? invitation.expires_at.toMillis()
      : 0;
    if (invitation.status !== 'pending' || expiresAtMs <= now.toMillis()) {
      throw new AppError('failed-precondition', 'La invitación está revocada o vencida.');
    }

    const expectedRole = invitation.role as Exclude<UserRole, 'admin'>;
    const worldId = String(invitation.world_id ?? '');
    const courseId = typeof invitation.course_id === 'string' ? invitation.course_id : undefined;

    if (userSnap.exists) {
      const userData = userSnap.data() ?? {};
      if (userData.role !== expectedRole) {
        throw new AppError(
          'failed-precondition',
          `Tu cuenta ya tiene el rol ${String(userData.role)}; no es posible aceptar una invitación de otro rol global.`
        );
      }
    } else if (!input.name || input.name.trim().length < 2) {
      throw new AppError('invalid-argument', 'Ingresa tu nombre para crear el perfil.');
    }

    const worldRef = db.collection('worlds').doc(worldId);
    const worldMemberRef = worldRef.collection('members').doc(actorUid);
    const courseMemberRef = courseId
      ? db.collection('course_memberships').doc(actorUid).collection('courses').doc(courseId)
      : null;

    const [worldSnap, worldMemberSnap, courseMemberSnap] = await Promise.all([
      transaction.get(worldRef),
      transaction.get(worldMemberRef),
      courseMemberRef ? transaction.get(courseMemberRef) : Promise.resolve(null)
    ]);

    if (!worldSnap.exists || worldSnap.data()?.is_active !== true) {
      throw new AppError('failed-precondition', 'El mundo de esta invitación ya no está activo.');
    }

    if (worldMemberSnap.exists && worldMemberSnap.data()?.role !== expectedRole) {
      throw new AppError(
        'failed-precondition',
        'Existe una membresía inactiva o con un rol incompatible en este mundo.'
      );
    }

    if (expectedRole === 'estudiante' && (!courseId || !courseMemberRef || !courseMemberSnap)) {
      throw new AppError('failed-precondition', 'La invitación de estudiante debe indicar un curso.');
    }

    if (!userSnap.exists) {
      transaction.set(userRef, {
        email: actorEmail,
        name: input.name!.trim(),
        role: expectedRole,
        world_id: worldId,
        invitation_id: tokenHash,
        ...(expectedRole === 'estudiante'
          ? { invitation_course_id: courseId }
          : { invitation_world_id: worldId }),
        is_active: true,
        xp_total: 0,
        created_at: now,
        updated_at: now
      });
    }

    if (worldMemberSnap.exists) {
      transaction.update(worldMemberRef, {
        is_active: true,
        last_invitation_id: tokenHash,
        updated_at: now
      });
    } else {
      transaction.set(worldMemberRef, {
        user_id: actorUid,
        world_id: worldId,
        role: expectedRole,
        is_active: true,
        last_invitation_id: tokenHash,
        created_at: now,
        updated_at: now
      });
    }

    if (expectedRole === 'estudiante' && courseId && courseMemberRef && courseMemberSnap) {
      transaction.set(
        courseMemberRef,
        {
          user_id: actorUid,
          course_id: courseId,
          invitation_id: tokenHash,
          is_active: true,
          enrolled_at: courseMemberSnap.data()?.enrolled_at ?? now,
          updated_at: now
        },
        { merge: true }
      );
      const legacyEnrollmentRef = db.collection('enrollments').doc();
      transaction.set(legacyEnrollmentRef, {
        user_id: actorUid,
        course_id: courseId,
        world_id: worldId,
        role: expectedRole,
        invitation_id: tokenHash,
        is_active: true,
        enrolled_at: now,
        updated_at: now
      });
    }

    transaction.update(invitationRef, {
      status: 'accepted',
      accepted_by: actorUid,
      accepted_at: now,
      updated_at: now
    });

    return {
      alreadyAccepted: false,
      role: expectedRole,
      worldId
    };
  });

  await syncAuthCustomClaims(actorUid, result.role, result.worldId || null);

  return {
    success: true,
    alreadyAccepted: result.alreadyAccepted,
    role: result.role,
    worldId: result.worldId
  };
}

async function handleDocenteVerification(params: {
  docenteId: string;
  adminUid: string;
  approve: boolean;
  reason?: string;
}) {
  const { docenteId, adminUid, approve, reason } = params;
  const userRef = db.collection('users').doc(docenteId);

  const resolved = await db.runTransaction(async transaction => {
    const userSnap = await transaction.get(userRef);
    if (!userSnap.exists) {
      throw new AppError('not-found', `No se encontró el docente ${docenteId}.`);
    }

    const userData = userSnap.data() ?? {};
    const role = (userData.role as UserRole) ?? 'docente';
    const worldId = typeof userData.world_id === 'string' && userData.world_id.length > 0
      ? userData.world_id
      : null;

    const worldMemberRef = worldId
      ? db.collection('worlds').doc(worldId).collection('members').doc(docenteId)
      : null;
    const worldMemberSnap = worldMemberRef ? await transaction.get(worldMemberRef) : null;

    const now = Timestamp.now();
    transaction.update(userRef, {
      is_active: approve,
      verification_status: approve ? 'approved' : 'rejected',
      verified_by: adminUid,
      verification_date: now,
      ...(approve ? {} : { rejection_reason: reason }),
      updated_at: now
    });

    if (worldMemberRef && worldId) {
      if (worldMemberSnap?.exists) {
        transaction.update(worldMemberRef, {
          is_active: approve,
          role,
          updated_at: now
        });
      } else if (approve) {
        transaction.set(worldMemberRef, {
          user_id: docenteId,
          world_id: worldId,
          role,
          is_active: true,
          created_at: now,
          updated_at: now
        });
      }
    }

    return { role, worldId };
  });

  await syncAuthCustomClaims(
    docenteId,
    resolved.role,
    approve ? resolved.worldId : null
  );

  return {
    success: true,
    docenteId,
    verificationStatus: approve ? 'approved' : 'rejected'
  };
}

async function handleSyncUserClaims(targetUid: string) {
  const userSnap = await db.collection('users').doc(targetUid).get();
  if (!userSnap.exists) {
    throw new AppError('not-found', 'Perfil de usuario no encontrado.');
  }

  const data = userSnap.data() ?? {};
  const role = data.role as UserRole;
  if (role !== 'admin' && role !== 'docente' && role !== 'estudiante') {
    throw new AppError('failed-precondition', 'Rol de usuario no válido.');
  }

  const worldId = typeof data.world_id === 'string' && data.world_id.length > 0
    ? data.world_id
    : null;

  await syncAuthCustomClaims(targetUid, role, data.is_active === false ? null : worldId);

  return {
    success: true,
    uid: targetUid,
    role,
    worldId: data.is_active === false ? null : worldId
  };
}

export const manageAccess = onCall(async request => {
  const parsed = manageAccessSchema.safeParse(request.data);
  if (!parsed.success) {
    throw zodErrorToHttpsError(parsed.error);
  }

  try {
    const data = parsed.data;
    switch (data.action) {
      case 'createInvitation': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleCreateInvitation(data, caller.uid, caller.role);
      }
      case 'revokeInvitation': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleRevokeInvitation(data, caller.uid, caller.role);
      }
      case 'acceptInvitation': {
        const actorUid = requireAuth(request);
        const tokenEmail = typeof request.auth?.token?.email === 'string'
          ? request.auth.token.email
          : undefined;
        return await handleAcceptInvitation(data, actorUid, tokenEmail);
      }
      case 'approveDocente': {
        const caller = await requireRole(request, ['admin']);
        return await handleDocenteVerification({
          docenteId: data.docenteId,
          adminUid: caller.uid,
          approve: true
        });
      }
      case 'rejectDocente': {
        const caller = await requireRole(request, ['admin']);
        return await handleDocenteVerification({
          docenteId: data.docenteId,
          adminUid: caller.uid,
          approve: false,
          reason: data.reason
        });
      }
      case 'syncUserClaims': {
        const actorUid = requireAuth(request);
        if (data.targetUid && data.targetUid !== actorUid) {
          await requireRole(request, ['admin']);
          return await handleSyncUserClaims(data.targetUid);
        }
        return await handleSyncUserClaims(actorUid);
      }
    }
  } catch (error) {
    throw toHttpsError(error);
  }
});

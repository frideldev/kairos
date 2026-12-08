import { randomInt } from 'node:crypto';
import type { DocumentData, DocumentSnapshot, Transaction } from 'firebase-admin/firestore';
import { onCall } from 'firebase-functions/v2/https';
import { z } from 'zod';
import {
  assertUniqueProposedStudents,
  MAX_SYNDICATE_PROPOSED_MEMBERS,
  SYNDICATE_INVITE_CODE_LENGTH,
  validateTeamCapacity
} from '../../../shared/domain';
import { requireAuth, requireRole } from '../lib/auth';
import { assertCourseManagementPermission } from '../lib/course-helpers';
import { AppError, toHttpsError, zodErrorToHttpsError } from '../lib/errors';
import { db, Timestamp } from '../lib/firebase-admin';

const INVITE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function assertTeamCapacity(params: {
  currentCount: number;
  maxMembers: number;
  delta: number;
}): number {
  try {
    return validateTeamCapacity(params);
  } catch (error) {
    throw new AppError(
      'failed-precondition',
      error instanceof Error ? error.message : 'Cupo del Team inválido.'
    );
  }
}

const createSyndicateSchema = z.object({
  action: z.literal('createSyndicate'),
  courseId: z.string().trim().min(1),
  name: z.string().trim().min(2).max(100),
  maxMembers: z.number().int().min(1).max(100),
  isActive: z.boolean().optional()
});

const updateSyndicateSchema = z.object({
  action: z.literal('updateSyndicate'),
  syndicateId: z.string().trim().min(1),
  name: z.string().trim().min(2).max(100).optional(),
  maxMembers: z.number().int().min(1).max(100).optional(),
  isActive: z.boolean().optional()
});

const requestJoinSchema = z.object({
  action: z.literal('requestJoin'),
  courseId: z.string().trim().min(1),
  syndicateId: z.string().trim().min(1),
  proposedMemberIds: z.array(z.string().trim().min(1)).min(1).max(MAX_SYNDICATE_PROPOSED_MEMBERS).optional()
});

const requestLeaveSchema = z.object({
  action: z.literal('requestLeave'),
  courseId: z.string().trim().min(1)
});

const cancelRequestSchema = z.object({
  action: z.literal('cancelRequest'),
  courseId: z.string().trim().min(1)
});

const approveRequestSchema = z.object({
  action: z.literal('approveRequest'),
  studentId: z.string().trim().min(1),
  courseId: z.string().trim().min(1)
});

const rejectRequestSchema = z.object({
  action: z.literal('rejectRequest'),
  studentId: z.string().trim().min(1),
  courseId: z.string().trim().min(1),
  reason: z.string().trim().max(500).optional()
});

const assignStudentSchema = z.object({
  action: z.literal('assignStudent'),
  studentId: z.string().trim().min(1),
  courseId: z.string().trim().min(1),
  syndicateId: z.string().trim().min(1)
});

const removeStudentSchema = z.object({
  action: z.literal('removeStudent'),
  studentId: z.string().trim().min(1),
  courseId: z.string().trim().min(1),
  syndicateId: z.string().trim().min(1)
});

const manageSyndicatesSchema = z.discriminatedUnion('action', [
  createSyndicateSchema,
  updateSyndicateSchema,
  requestJoinSchema,
  requestLeaveSchema,
  cancelRequestSchema,
  approveRequestSchema,
  rejectRequestSchema,
  assignStudentSchema,
  removeStudentSchema
]);

function membershipRef(userId: string, courseId: string) {
  return db.collection('course_team_memberships').doc(userId).collection('course_teams').doc(courseId);
}

function membershipHistoryRef(userId: string, courseId: string) {
  return membershipRef(userId, courseId).collection('history').doc();
}

function requestRef(userId: string, courseId: string) {
  return db.collection('team_membership_requests').doc(userId).collection('course_requests').doc(courseId);
}

function requestHistoryRef(userId: string, courseId: string) {
  return requestRef(userId, courseId).collection('history').doc();
}

async function generateUniqueInviteCode(): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    let code = '';
    for (let i = 0; i < SYNDICATE_INVITE_CODE_LENGTH; i += 1) {
      code += INVITE_CHARS.charAt(randomInt(0, INVITE_CHARS.length));
    }
    const existing = await db
      .collection('syndicates')
      .where('invite_code', '==', code)
      .limit(1)
      .get();
    if (existing.empty) {
      return code;
    }
  }
  throw new AppError('internal', 'No se pudo generar un código de invitación único');
}

async function resolveCurrentTeamIdsInTx(
  transaction: Transaction,
  userIds: string[],
  courseId: string,
  memberships: DocumentSnapshot<DocumentData>[],
  profiles: DocumentSnapshot<DocumentData>[]
): Promise<Map<string, string | null>> {
  const legacyIds = new Set<string>();
  const legacyIdsByUser = new Map<string, string>();

  userIds.forEach((userId, index) => {
    if (memberships[index].exists) return;
    const legacyId = profiles[index].data()?.syndicate_id;
    if (typeof legacyId === 'string' && legacyId) {
      legacyIds.add(legacyId);
      legacyIdsByUser.set(userId, legacyId);
    }
  });

  const legacyTeamSnapshots = legacyIds.size > 0
    ? await Promise.all([...legacyIds].map(id => transaction.get(db.collection('syndicates').doc(id))))
    : [];
  const legacyTeamsById = new Map(
    [...legacyIds].map((id, index) => [id, legacyTeamSnapshots[index].data()])
  );

  return new Map(
    userIds.map((userId, index) => {
      const currentMembership = memberships[index];
      if (currentMembership.exists) {
        const data = currentMembership.data();
        return [
          userId,
          data?.is_active === true && typeof data.syndicate_id === 'string'
            ? data.syndicate_id
            : null
        ];
      }
      const legacyId = legacyIdsByUser.get(userId);
      return [
        userId,
        legacyId && legacyTeamsById.get(legacyId)?.course_id === courseId ? legacyId : null
      ];
    })
  );
}

async function handleCreateSyndicate(
  input: z.infer<typeof createSyndicateSchema>,
  actorUid: string,
  callerRole: string
) {
  await assertCourseManagementPermission(actorUid, callerRole, input.courseId);
  const inviteCode = await generateUniqueInviteCode();
  const now = Timestamp.now();

  const ref = await db.collection('syndicates').add({
    course_id: input.courseId,
    name: input.name,
    max_members: input.maxMembers,
    invite_code: inviteCode,
    total_xp: 0,
    member_count: 0,
    is_active: input.isActive ?? true,
    created_at: now,
    updated_at: now
  });

  return {
    syndicateId: ref.id,
    inviteCode
  };
}

async function handleUpdateSyndicate(
  input: z.infer<typeof updateSyndicateSchema>,
  actorUid: string,
  callerRole: string
) {
  const syndicateRef = db.collection('syndicates').doc(input.syndicateId);
  const preSnap = await syndicateRef.get();
  if (!preSnap.exists) {
    throw new AppError('not-found', 'No se encontró el Team');
  }
  const courseId = String(preSnap.data()?.course_id ?? '');
  await assertCourseManagementPermission(actorUid, callerRole, courseId);

  return db.runTransaction(async transaction => {
    const snap = await transaction.get(syndicateRef);
    if (!snap.exists) {
      throw new AppError('not-found', 'No se encontró el Team');
    }
    const data = snap.data() ?? {};
    const memberCount = Number(data.member_count ?? 0);
    if (input.maxMembers !== undefined && input.maxMembers < memberCount) {
      throw new AppError(
        'failed-precondition',
        `El cupo máximo (${input.maxMembers}) no puede ser menor al número actual de miembros (${memberCount}).`
      );
    }

    const updates: Record<string, unknown> = { updated_at: Timestamp.now() };
    if (input.name !== undefined) updates.name = input.name;
    if (input.maxMembers !== undefined) updates.max_members = input.maxMembers;
    if (input.isActive !== undefined) updates.is_active = input.isActive;

    transaction.update(syndicateRef, updates);
    return { success: true, syndicateId: input.syndicateId };
  });
}

async function handleRequestJoin(
  input: z.infer<typeof requestJoinSchema>,
  requesterUid: string
) {
  const proposedMemberIds = input.proposedMemberIds ?? [requesterUid];
  assertUniqueProposedStudents(proposedMemberIds, requesterUid);

  const reqDoc = requestRef(requesterUid, input.courseId);
  const teamDoc = db.collection('syndicates').doc(input.syndicateId);
  const memberDocs = proposedMemberIds.map(id => membershipRef(id, input.courseId));
  const enrollmentDocs = proposedMemberIds.map(id =>
    db.collection('course_memberships').doc(id).collection('courses').doc(input.courseId)
  );
  const profileDocs = proposedMemberIds.map(id => db.collection('users').doc(id));

  return db.runTransaction(async transaction => {
    const [existingReq, teamSnap, memberSnaps, enrollmentSnaps, profileSnaps] = await Promise.all([
      transaction.get(reqDoc),
      transaction.get(teamDoc),
      Promise.all(memberDocs.map(ref => transaction.get(ref))),
      Promise.all(enrollmentDocs.map(ref => transaction.get(ref))),
      Promise.all(profileDocs.map(ref => transaction.get(ref)))
    ]);

    if (existingReq.exists && existingReq.data()?.status === 'pending') {
      throw new AppError('failed-precondition', 'Ya tienes una solicitud pendiente para este curso.');
    }
    const teamData = teamSnap.data();
    if (!teamSnap.exists || teamData?.course_id !== input.courseId || teamData?.is_active === false) {
      throw new AppError('failed-precondition', 'El Team no está disponible en este curso.');
    }
    if (
      typeof teamData.max_members !== 'number' ||
      !Number.isInteger(teamData.max_members) ||
      teamData.max_members < 1 ||
      proposedMemberIds.length > teamData.max_members
    ) {
      throw new AppError('failed-precondition', 'La propuesta excede el cupo máximo del Team.');
    }

    const currentTeamIds = await resolveCurrentTeamIdsInTx(
      transaction,
      proposedMemberIds,
      input.courseId,
      memberSnaps,
      profileSnaps
    );

    for (let i = 0; i < proposedMemberIds.length; i += 1) {
      const studentId = proposedMemberIds[i];
      const profile = profileSnaps[i].data();
      if (
        !profile ||
        profile.role !== 'estudiante' ||
        profile.is_active !== true ||
        !enrollmentSnaps[i].exists ||
        enrollmentSnaps[i].data()?.is_active !== true
      ) {
        throw new AppError(
          'failed-precondition',
          `El estudiante ${studentId} no tiene matrícula activa en este curso.`
        );
      }
      const currentTeamId = currentTeamIds.get(studentId) ?? null;
      if (currentTeamId && (studentId !== requesterUid || proposedMemberIds.length > 1)) {
        throw new AppError(
          'failed-precondition',
          `El estudiante ${studentId} ya pertenece a un Team de este curso.`
        );
      }
      if (currentTeamId === input.syndicateId) {
        throw new AppError('failed-precondition', 'Ya perteneces a este Team.');
      }
    }

    const requesterHasTeam = (currentTeamIds.get(requesterUid) ?? null) !== null;
    const reqAction = requesterHasTeam ? 'change' : 'join';
    if (reqAction === 'change' && proposedMemberIds.length > 1) {
      throw new AppError(
        'invalid-argument',
        'Para cambiar de Team, solicita el cambio solo para tu usuario.'
      );
    }

    const now = Timestamp.now();
    const historyRef = requestHistoryRef(requesterUid, input.courseId);

    transaction.set(reqDoc, {
      user_id: requesterUid,
      course_id: input.courseId,
      action: reqAction,
      syndicate_id: input.syndicateId,
      proposed_member_ids: proposedMemberIds,
      status: 'pending',
      created_at: now,
      updated_at: now,
      last_event_id: historyRef.id
    });
    transaction.set(historyRef, {
      id: historyRef.id,
      user_id: requesterUid,
      course_id: input.courseId,
      request_action: reqAction,
      request_status: 'pending',
      syndicate_id: input.syndicateId,
      actor_id: requesterUid,
      created_at: now
    });

    return { success: true, requestAction: reqAction };
  });
}

async function handleRequestLeave(
  input: z.infer<typeof requestLeaveSchema>,
  requesterUid: string
) {
  const reqDoc = requestRef(requesterUid, input.courseId);
  const memberDoc = membershipRef(requesterUid, input.courseId);
  const profileDoc = db.collection('users').doc(requesterUid);

  return db.runTransaction(async transaction => {
    const [existingReq, memberSnap, profileSnap] = await Promise.all([
      transaction.get(reqDoc),
      transaction.get(memberDoc),
      transaction.get(profileDoc)
    ]);

    if (existingReq.exists && existingReq.data()?.status === 'pending') {
      throw new AppError('failed-precondition', 'Ya tienes una solicitud pendiente para este curso.');
    }

    let syndicateId: string | null = null;
    if (memberSnap.exists) {
      if (memberSnap.data()?.is_active === true && typeof memberSnap.data()?.syndicate_id === 'string') {
        syndicateId = memberSnap.data()?.syndicate_id as string;
      }
    } else {
      const legacyId = profileSnap.data()?.syndicate_id;
      if (typeof legacyId === 'string' && legacyId) {
        const legacyTeam = await transaction.get(db.collection('syndicates').doc(legacyId));
        if (legacyTeam.exists && legacyTeam.data()?.course_id === input.courseId) {
          syndicateId = legacyId;
        }
      }
    }

    if (!syndicateId) {
      throw new AppError('failed-precondition', 'No tienes un Team activo en este curso.');
    }

    const now = Timestamp.now();
    const historyRef = requestHistoryRef(requesterUid, input.courseId);

    transaction.set(reqDoc, {
      user_id: requesterUid,
      course_id: input.courseId,
      action: 'leave',
      syndicate_id: syndicateId,
      proposed_member_ids: [requesterUid],
      status: 'pending',
      created_at: now,
      updated_at: now,
      last_event_id: historyRef.id
    });
    transaction.set(historyRef, {
      id: historyRef.id,
      user_id: requesterUid,
      course_id: input.courseId,
      request_action: 'leave',
      request_status: 'pending',
      syndicate_id: syndicateId,
      actor_id: requesterUid,
      created_at: now
    });

    return { success: true, syndicateId };
  });
}

async function handleCancelRequest(
  input: z.infer<typeof cancelRequestSchema>,
  requesterUid: string
) {
  const reqDoc = requestRef(requesterUid, input.courseId);

  return db.runTransaction(async transaction => {
    const reqSnap = await transaction.get(reqDoc);
    if (!reqSnap.exists || reqSnap.data()?.status !== 'pending') {
      throw new AppError('failed-precondition', 'No hay una solicitud pendiente para cancelar.');
    }
    const reqData = reqSnap.data() ?? {};
    const now = Timestamp.now();
    const historyRef = requestHistoryRef(requesterUid, input.courseId);

    transaction.update(reqDoc, {
      status: 'cancelled',
      updated_at: now,
      last_event_id: historyRef.id
    });
    transaction.set(historyRef, {
      id: historyRef.id,
      user_id: requesterUid,
      course_id: input.courseId,
      request_action: reqData.action,
      request_status: 'cancelled',
      syndicate_id: reqData.syndicate_id,
      actor_id: requesterUid,
      created_at: now
    });

    return { success: true };
  });
}

async function handleApproveRequest(
  input: z.infer<typeof approveRequestSchema>,
  reviewerUid: string,
  callerRole: string
) {
  await assertCourseManagementPermission(reviewerUid, callerRole, input.courseId);
  const reqDoc = requestRef(input.studentId, input.courseId);

  return db.runTransaction(async transaction => {
    const reqSnap = await transaction.get(reqDoc);
    if (!reqSnap.exists || reqSnap.data()?.status !== 'pending') {
      throw new AppError('failed-precondition', 'La solicitud ya fue atendida o no existe.');
    }

    const reqData = reqSnap.data() ?? {};
    const studentIds: string[] = reqData.action === 'leave'
      ? [input.studentId]
      : (reqData.proposed_member_ids as string[]);
    assertUniqueProposedStudents(studentIds, input.studentId);

    const memberDocs = studentIds.map(id => membershipRef(id, input.courseId));
    const profileDocs = studentIds.map(id => db.collection('users').doc(id));
    const enrollmentDocs = studentIds.map(id =>
      db.collection('course_memberships').doc(id).collection('courses').doc(input.courseId)
    );

    const [memberSnaps, profileSnaps, enrollmentSnaps] = await Promise.all([
      Promise.all(memberDocs.map(ref => transaction.get(ref))),
      Promise.all(profileDocs.map(ref => transaction.get(ref))),
      Promise.all(enrollmentDocs.map(ref => transaction.get(ref)))
    ]);

    const currentTeamIds = await resolveCurrentTeamIdsInTx(
      transaction,
      studentIds,
      input.courseId,
      memberSnaps,
      profileSnaps
    );

    const targetTeamId = String(reqData.syndicate_id ?? '');
    const teamIds = new Set<string>([
      targetTeamId,
      ...[...currentTeamIds.values()].filter((id): id is string => id !== null)
    ]);

    const teamSnaps = await Promise.all(
      [...teamIds].map(id => transaction.get(db.collection('syndicates').doc(id)))
    );
    const teamsById = new Map(
      [...teamIds].map((id, index) => [id, teamSnaps[index].data()])
    );

    const targetTeam = teamsById.get(targetTeamId);
    if (
      !targetTeam ||
      targetTeam.course_id !== input.courseId ||
      (reqData.action !== 'leave' && targetTeam.is_active === false)
    ) {
      throw new AppError('failed-precondition', 'El Team ya no está disponible en este curso.');
    }

    const changes: Array<{
      userId: string;
      fromTeamId: string | null;
      toTeamId: string | null;
      action: 'joined' | 'changed' | 'left';
    }> = [];

    for (let i = 0; i < studentIds.length; i += 1) {
      const studentId = studentIds[i];
      const profile = profileSnaps[i].data();
      if (
        !profile ||
        profile.role !== 'estudiante' ||
        (reqData.action !== 'leave' &&
          (profile.is_active !== true ||
            !enrollmentSnaps[i].exists ||
            enrollmentSnaps[i].data()?.is_active !== true))
      ) {
        throw new AppError(
          'failed-precondition',
          `El estudiante ${studentId} no tiene matrícula activa en este curso.`
        );
      }

      const currentTeamId = currentTeamIds.get(studentId) ?? null;
      if (reqData.action === 'leave') {
        if (studentId !== input.studentId || currentTeamId !== targetTeamId) {
          throw new AppError('failed-precondition', 'La pertenencia cambió antes de aprobar la salida.');
        }
        changes.push({ userId: studentId, fromTeamId: targetTeamId, toTeamId: null, action: 'left' });
        continue;
      }

      if (currentTeamId) {
        if (reqData.action !== 'change' || studentId !== input.studentId) {
          throw new AppError('failed-precondition', `El estudiante ${studentId} ya pertenece a otro Team.`);
        }
        if (currentTeamId === targetTeamId) {
          throw new AppError('failed-precondition', 'El estudiante ya pertenece a este Team.');
        }
      }
      changes.push({
        userId: studentId,
        fromTeamId: currentTeamId,
        toTeamId: targetTeamId,
        action: currentTeamId ? 'changed' : 'joined'
      });
    }

    const countChanges = new Map<string, number>();
    changes.forEach(change => {
      if (change.fromTeamId) {
        countChanges.set(change.fromTeamId, (countChanges.get(change.fromTeamId) ?? 0) - 1);
      }
      if (change.toTeamId) {
        countChanges.set(change.toTeamId, (countChanges.get(change.toTeamId) ?? 0) + 1);
      }
    });

    const nextCounts = new Map<string, number>();
    for (const [teamId, delta] of countChanges) {
      const team = teamsById.get(teamId);
      if (!team || team.course_id !== input.courseId) {
        throw new AppError('failed-precondition', `El Team ${teamId} no pertenece a este curso.`);
      }
      const nextCount = assertTeamCapacity({
        currentCount: Number(team.member_count ?? 0),
        maxMembers: Number(team.max_members ?? 0),
        delta
      });
      nextCounts.set(teamId, nextCount);
    }

    const now = Timestamp.now();
    changes.forEach((change, index) => {
      const eventRef = membershipHistoryRef(change.userId, input.courseId);
      const prevMember = memberSnaps[index];
      const prevJoinedAt = prevMember.data()?.joined_at;
      const joinedAt = change.toTeamId ? prevJoinedAt ?? now : prevJoinedAt;

      transaction.set(membershipRef(change.userId, input.courseId), {
        user_id: change.userId,
        course_id: input.courseId,
        syndicate_id: change.toTeamId ?? change.fromTeamId,
        is_active: change.toTeamId !== null,
        created_at: prevMember.exists ? prevMember.data()?.created_at ?? now : now,
        ...(joinedAt !== undefined ? { joined_at: joinedAt } : {}),
        updated_at: now,
        updated_by: reviewerUid,
        last_event_id: eventRef.id
      });
      transaction.set(eventRef, {
        id: eventRef.id,
        user_id: change.userId,
        course_id: input.courseId,
        action: change.action,
        from_syndicate_id: change.fromTeamId,
        to_syndicate_id: change.toTeamId,
        actor_id: reviewerUid,
        created_at: now
      });
    });

    for (const [teamId, nextCount] of nextCounts) {
      transaction.update(db.collection('syndicates').doc(teamId), {
        member_count: nextCount,
        updated_at: now
      });
    }

    const reqHistory = requestHistoryRef(input.studentId, input.courseId);
    transaction.update(reqDoc, {
      status: 'approved',
      reviewed_by: reviewerUid,
      reviewed_at: now,
      updated_at: now,
      last_event_id: reqHistory.id
    });
    transaction.set(reqHistory, {
      id: reqHistory.id,
      user_id: input.studentId,
      course_id: input.courseId,
      request_action: reqData.action,
      request_status: 'approved',
      syndicate_id: targetTeamId,
      actor_id: reviewerUid,
      created_at: now
    });

    return { success: true, changesCount: changes.length };
  });
}

async function handleRejectRequest(
  input: z.infer<typeof rejectRequestSchema>,
  reviewerUid: string,
  callerRole: string
) {
  await assertCourseManagementPermission(reviewerUid, callerRole, input.courseId);
  const reqDoc = requestRef(input.studentId, input.courseId);

  return db.runTransaction(async transaction => {
    const reqSnap = await transaction.get(reqDoc);
    if (!reqSnap.exists || reqSnap.data()?.status !== 'pending') {
      throw new AppError('failed-precondition', 'La solicitud ya fue atendida o no existe.');
    }

    const reqData = reqSnap.data() ?? {};
    const now = Timestamp.now();
    const reqHistory = requestHistoryRef(input.studentId, input.courseId);
    const reason = input.reason?.trim();

    transaction.update(reqDoc, {
      status: 'rejected',
      reviewed_by: reviewerUid,
      reviewed_at: now,
      ...(reason ? { rejection_reason: reason } : {}),
      updated_at: now,
      last_event_id: reqHistory.id
    });
    transaction.set(reqHistory, {
      id: reqHistory.id,
      user_id: input.studentId,
      course_id: input.courseId,
      request_action: reqData.action,
      request_status: 'rejected',
      syndicate_id: reqData.syndicate_id,
      actor_id: reviewerUid,
      ...(reason ? { reason } : {}),
      created_at: now
    });

    return { success: true };
  });
}

async function handleTeacherMembershipChange(params: {
  studentId: string;
  courseId: string;
  targetTeamId: string | null;
  expectedCurrentTeamId: string | null;
  actorUid: string;
  callerRole: string;
}) {
  const { studentId, courseId, targetTeamId, expectedCurrentTeamId, actorUid, callerRole } = params;
  await assertCourseManagementPermission(actorUid, callerRole, courseId);

  const memberDoc = membershipRef(studentId, courseId);
  const profileDoc = db.collection('users').doc(studentId);
  const enrollmentDoc = db
    .collection('course_memberships')
    .doc(studentId)
    .collection('courses')
    .doc(courseId);

  return db.runTransaction(async transaction => {
    const [membershipSnap, profileSnap, enrollmentSnap, targetTeamSnap] = await Promise.all([
      transaction.get(memberDoc),
      transaction.get(profileDoc),
      transaction.get(enrollmentDoc),
      targetTeamId ? transaction.get(db.collection('syndicates').doc(targetTeamId)) : Promise.resolve(null)
    ]);

    const currentTeamId =
      (
        await resolveCurrentTeamIdsInTx(
          transaction,
          [studentId],
          courseId,
          [membershipSnap],
          [profileSnap]
        )
      ).get(studentId) ?? null;

    if (currentTeamId !== expectedCurrentTeamId) {
      throw new AppError(
        'failed-precondition',
        'La pertenencia del estudiante cambió. Actualiza e inténtalo de nuevo.'
      );
    }

    const profileData = profileSnap.data();
    if (!profileData || profileData.role !== 'estudiante') {
      throw new AppError('failed-precondition', 'El perfil no corresponde a un estudiante.');
    }
    if (
      targetTeamId &&
      (profileData.is_active !== true ||
        !enrollmentSnap.exists ||
        enrollmentSnap.data()?.is_active !== true)
    ) {
      throw new AppError(
        'failed-precondition',
        'Solo puedes asignar estudiantes activos y matriculados en este curso.'
      );
    }

    const currentTeamSnap = currentTeamId
      ? currentTeamId === targetTeamId
        ? targetTeamSnap
        : await transaction.get(db.collection('syndicates').doc(currentTeamId))
      : null;

    let nextTargetCount = 0;
    if (targetTeamId) {
      const targetTeam = targetTeamSnap?.data();
      if (!targetTeam || targetTeam.course_id !== courseId || targetTeam.is_active !== true) {
        throw new AppError('failed-precondition', 'El Team no está activo en este curso.');
      }
      if (currentTeamId) {
        throw new AppError(
          'failed-precondition',
          'El estudiante ya pertenece a un Team de este curso. Retíralo primero.'
        );
      }
      nextTargetCount = validateTeamCapacity({
        currentCount: Number(targetTeam.member_count ?? 0),
        maxMembers: Number(targetTeam.max_members ?? 0),
        delta: 1
      });
    } else if (!currentTeamId) {
      throw new AppError('failed-precondition', 'El estudiante no pertenece a un Team activo de este curso.');
    }

    let nextCurrentCount = 0;
    if (currentTeamId) {
      const currentTeam = currentTeamSnap?.data();
      if (!currentTeam || currentTeam.course_id !== courseId) {
        throw new AppError('failed-precondition', 'No se pudo reconciliar el cupo del Team actual.');
      }
      nextCurrentCount = validateTeamCapacity({
        currentCount: Number(currentTeam.member_count ?? 0),
        maxMembers: Number(currentTeam.max_members ?? 1),
        delta: -1
      });
    }

    const now = Timestamp.now();
    const eventRef = membershipHistoryRef(studentId, courseId);
    const prevData = membershipSnap.data();

    transaction.set(memberDoc, {
      user_id: studentId,
      course_id: courseId,
      syndicate_id: targetTeamId ?? currentTeamId,
      is_active: targetTeamId !== null,
      created_at: prevData?.created_at ?? now,
      ...(targetTeamId
        ? { joined_at: now }
        : prevData?.joined_at !== undefined
          ? { joined_at: prevData.joined_at }
          : {}),
      updated_at: now,
      updated_by: actorUid,
      last_event_id: eventRef.id
    });
    transaction.set(eventRef, {
      id: eventRef.id,
      user_id: studentId,
      course_id: courseId,
      action: targetTeamId ? 'joined' : 'removed',
      from_syndicate_id: currentTeamId,
      to_syndicate_id: targetTeamId,
      actor_id: actorUid,
      created_at: now
    });

    if (currentTeamId) {
      transaction.update(db.collection('syndicates').doc(currentTeamId), {
        member_count: nextCurrentCount,
        updated_at: now
      });
    }
    if (targetTeamId) {
      transaction.update(db.collection('syndicates').doc(targetTeamId), {
        member_count: nextTargetCount,
        updated_at: now
      });
    }

    return { success: true };
  });
}

export const manageSyndicates = onCall(async request => {
  const parsed = manageSyndicatesSchema.safeParse(request.data);
  if (!parsed.success) {
    throw zodErrorToHttpsError(parsed.error);
  }

  try {
    const data = parsed.data;
    switch (data.action) {
      case 'createSyndicate': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleCreateSyndicate(data, caller.uid, caller.role);
      }
      case 'updateSyndicate': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleUpdateSyndicate(data, caller.uid, caller.role);
      }
      case 'requestJoin': {
        const studentUid = requireAuth(request);
        return await handleRequestJoin(data, studentUid);
      }
      case 'requestLeave': {
        const studentUid = requireAuth(request);
        return await handleRequestLeave(data, studentUid);
      }
      case 'cancelRequest': {
        const studentUid = requireAuth(request);
        return await handleCancelRequest(data, studentUid);
      }
      case 'approveRequest': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleApproveRequest(data, caller.uid, caller.role);
      }
      case 'rejectRequest': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleRejectRequest(data, caller.uid, caller.role);
      }
      case 'assignStudent': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleTeacherMembershipChange({
          studentId: data.studentId,
          courseId: data.courseId,
          targetTeamId: data.syndicateId,
          expectedCurrentTeamId: null,
          actorUid: caller.uid,
          callerRole: caller.role
        });
      }
      case 'removeStudent': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleTeacherMembershipChange({
          studentId: data.studentId,
          courseId: data.courseId,
          targetTeamId: null,
          expectedCurrentTeamId: data.syndicateId,
          actorUid: caller.uid,
          callerRole: caller.role
        });
      }
    }
  } catch (error) {
    throw toHttpsError(error);
  }
});

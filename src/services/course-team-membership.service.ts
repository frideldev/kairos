import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  where
} from 'firebase/firestore';
import type { DocumentData, DocumentSnapshot, Transaction } from 'firebase/firestore';
import { FEATURE_FLAGS } from '../config/features';
import { db } from '../config/firebase';
import { syndicatesCfService } from './syndicates-cf.service';
import type {
  CourseTeamMembership,
  ResolvedCourseTeamMembership,
  TeamMembershipEvent,
  TeamMembershipRequest,
  TeamMembershipRequestAction,
  TeamMembershipRequestEvent
} from '../types/team.types';
import type { Syndicate } from '../types/syndicate.types';
import { syndicateService } from './syndicate.service';
import { userService } from './user.service';

const membershipsCollection = (userId: string) =>
  collection(db, 'course_team_memberships', userId, 'course_teams');

const membershipRef = (userId: string, courseId: string) =>
  doc(membershipsCollection(userId), courseId);

const requestRef = (userId: string, courseId: string) =>
  doc(db, 'team_membership_requests', userId, 'course_requests', courseId);

const requestHistoryCollection = (userId: string, courseId: string) =>
  collection(db, 'team_membership_requests', userId, 'course_requests', courseId, 'history');

const membershipHistoryCollection = (userId: string, courseId: string) =>
  collection(db, 'course_team_memberships', userId, 'course_teams', courseId, 'history');

async function resolveCurrentTeamIds(
  transaction: Transaction,
  userIds: string[],
  courseId: string,
  memberships: DocumentSnapshot<DocumentData>[],
  profiles: DocumentSnapshot<DocumentData>[]
): Promise<Map<string, string | null>> {
  const legacyIds = new Set<string>();
  const legacyIdsByUser = new Map<string, string>();

  userIds.forEach((userId, index) => {
    if (memberships[index].exists()) {
      return;
    }

    const legacyId = profiles[index].data()?.syndicate_id;
    if (typeof legacyId === 'string' && legacyId) {
      legacyIds.add(legacyId);
      legacyIdsByUser.set(userId, legacyId);
    }
  });

  const legacyTeamSnapshots = await Promise.all(
    [...legacyIds].map(teamId => transaction.get(doc(db, 'syndicates', teamId)))
  );
  const legacyTeamsById = new Map(
    [...legacyIds].map((teamId, index) => [teamId, legacyTeamSnapshots[index].data()])
  );

  return new Map(userIds.map((userId, index) => {
    const currentMembership = memberships[index];
    if (currentMembership.exists()) {
      const membership = currentMembership.data();
      return [
        userId,
        membership.is_active === true && typeof membership.syndicate_id === 'string'
          ? membership.syndicate_id
          : null
      ];
    }

    const legacyId = legacyIdsByUser.get(userId);
    return [
      userId,
      legacyId && legacyTeamsById.get(legacyId)?.course_id === courseId
        ? legacyId
        : null
    ];
  }));
}

function assertUniqueStudentIds(studentIds: string[], requesterId: string): void {
  if (
    studentIds.length === 0 ||
    studentIds.length > 10 ||
    !studentIds.includes(requesterId) ||
    studentIds.some(studentId => !studentId) ||
    new Set(studentIds).size !== studentIds.length
  ) {
    throw new Error('La solicitud debe incluir estudiantes únicos y al solicitante, con un máximo de 10.');
  }
}

async function applyTeacherMembershipChange(
  userId: string,
  courseId: string,
  targetTeamId: string | null,
  expectedCurrentTeamId: string | null,
  actorId: string
): Promise<void> {
  await courseTeamMembershipService.ensureMemberCounters(courseId);

  const memberDocument = membershipRef(userId, courseId);
  const profileDocument = doc(db, 'users', userId);
  const enrollmentDocument = doc(db, 'course_memberships', userId, 'courses', courseId);

  await runTransaction(db, async transaction => {
    const [membership, profile, enrollment, targetTeamSnapshot] = await Promise.all([
      transaction.get(memberDocument),
      transaction.get(profileDocument),
      transaction.get(enrollmentDocument),
      targetTeamId
        ? transaction.get(doc(db, 'syndicates', targetTeamId))
        : Promise.resolve(null)
    ]);

    const currentTeamId = (await resolveCurrentTeamIds(
      transaction,
      [userId],
      courseId,
      [membership],
      [profile]
    )).get(userId) ?? null;

    if (currentTeamId !== expectedCurrentTeamId) {
      throw new Error('La pertenencia del estudiante cambió. Actualiza la página e inténtalo de nuevo.');
    }

    const profileData = profile.data();
    if (!profileData || profileData.role !== 'estudiante') {
      throw new Error('El perfil no corresponde a un estudiante.');
    }
    if (
      targetTeamId &&
      (
        profileData.is_active !== true ||
        !enrollment.exists() ||
        enrollment.data()?.is_active !== true
      )
    ) {
      throw new Error('Solo puedes asignar estudiantes activos y matriculados en este curso.');
    }

    const targetTeam = targetTeamSnapshot?.data();
    if (targetTeamId) {
      if (
        !targetTeam ||
        targetTeam.course_id !== courseId ||
        targetTeam.is_active !== true
      ) {
        throw new Error('El Team no está activo en este curso.');
      }
      if (currentTeamId) {
        throw new Error('El estudiante ya pertenece a un Team de este curso. Retíralo primero.');
      }
      if (
        !Number.isInteger(targetTeam.max_members) ||
        targetTeam.max_members < 1 ||
        !Number.isInteger(targetTeam.member_count) ||
        targetTeam.member_count < 0 ||
        targetTeam.member_count >= targetTeam.max_members
      ) {
        throw new Error('El Team no tiene cupos disponibles o su contador requiere reconciliación.');
      }
    } else if (!currentTeamId) {
      throw new Error('El estudiante no pertenece a un Team activo de este curso.');
    }

    const currentTeamSnapshot = currentTeamId
      ? currentTeamId === targetTeamId
        ? targetTeamSnapshot
        : await transaction.get(doc(db, 'syndicates', currentTeamId))
      : null;
    const currentTeam = currentTeamSnapshot?.data();
    if (
      currentTeamId &&
      (
        !currentTeam ||
        currentTeam.course_id !== courseId ||
        !Number.isInteger(currentTeam.member_count) ||
        currentTeam.member_count < 1
      )
    ) {
      throw new Error('No se pudo reconciliar el cupo del Team actual.');
    }

    const eventReference = doc(membershipHistoryCollection(userId, courseId));
    const now = serverTimestamp();
    const previousMembershipData = membership.data();
    const event: TeamMembershipEvent = {
      id: eventReference.id,
      user_id: userId,
      course_id: courseId,
      action: targetTeamId ? 'joined' : 'removed',
      from_syndicate_id: currentTeamId,
      to_syndicate_id: targetTeamId,
      actor_id: actorId,
      created_at: now as TeamMembershipEvent['created_at']
    };

    transaction.set(memberDocument, {
      user_id: userId,
      course_id: courseId,
      syndicate_id: targetTeamId || currentTeamId,
      is_active: targetTeamId !== null,
      created_at: previousMembershipData?.created_at || now,
      ...(targetTeamId
        ? { joined_at: now }
        : previousMembershipData?.joined_at !== undefined
          ? { joined_at: previousMembershipData.joined_at }
          : {}),
      updated_at: now,
      updated_by: actorId,
      last_event_id: eventReference.id
    });
    transaction.set(eventReference, event);

    if (currentTeamId && currentTeam) {
      transaction.update(doc(db, 'syndicates', currentTeamId), {
        member_count: currentTeam.member_count - 1,
        updated_at: now
      });
    }
    if (targetTeamId && targetTeam) {
      transaction.update(doc(db, 'syndicates', targetTeamId), {
        member_count: targetTeam.member_count + 1,
        updated_at: now
      });
    }
  });
}

export const courseTeamMembershipService = {
  async get(userId: string, courseId: string): Promise<CourseTeamMembership | null> {
    const membershipRef = doc(membershipsCollection(userId), courseId);
    const snapshot = await getDoc(membershipRef);
    return snapshot.exists()
      ? { ...snapshot.data(), id: snapshot.id } as CourseTeamMembership
      : null;
  },

  async getForCourse(courseId: string): Promise<CourseTeamMembership[]> {
    const snapshot = await getDocs(query(
      collectionGroup(db, 'course_teams'),
      where('course_id', '==', courseId)
    ));
    return snapshot.docs.map(membership => ({
      ...membership.data(),
      id: membership.id
    } as CourseTeamMembership));
  },

  async getRequestForStudent(
    userId: string,
    courseId: string
  ): Promise<TeamMembershipRequest | null> {
    const snapshot = await getDoc(requestRef(userId, courseId));
    return snapshot.exists()
      ? { ...snapshot.data(), id: snapshot.id } as TeamMembershipRequest
      : null;
  },

  async getPendingRequestsForCourse(courseId: string): Promise<TeamMembershipRequest[]> {
    const snapshot = await getDocs(query(
      collectionGroup(db, 'course_requests'),
      where('course_id', '==', courseId)
    ));
    return snapshot.docs
      .map(request => ({ ...request.data(), id: request.id } as TeamMembershipRequest))
      .filter(request => request.status === 'pending');
  },

  async requestJoin(
    userId: string,
    courseId: string,
    syndicateId: string,
    proposedMemberIds: string[] = [userId]
  ): Promise<void> {
    if (FEATURE_FLAGS.USE_CF_SYNDICATE) {
      await syndicatesCfService.requestJoin(courseId, syndicateId, proposedMemberIds);
      return;
    }

    assertUniqueStudentIds(proposedMemberIds, userId);

    const requestDocument = requestRef(userId, courseId);
    const teamDocument = doc(db, 'syndicates', syndicateId);
    const memberDocuments = proposedMemberIds.map(studentId =>
      membershipRef(studentId, courseId)
    );
    const enrollmentDocuments = proposedMemberIds.map(studentId =>
      doc(db, 'course_memberships', studentId, 'courses', courseId)
    );
    const profileDocuments = proposedMemberIds.map(studentId =>
      doc(db, 'users', studentId)
    );

    await runTransaction(db, async transaction => {
      const [existingRequest, team, memberSnapshots, enrollmentSnapshots, profileSnapshots] =
        await Promise.all([
          transaction.get(requestDocument),
          transaction.get(teamDocument),
          Promise.all(memberDocuments.map(reference => transaction.get(reference))),
          Promise.all(enrollmentDocuments.map(reference => transaction.get(reference))),
          Promise.all(profileDocuments.map(reference => transaction.get(reference)))
        ]);

      if (existingRequest.exists() && existingRequest.data().status === 'pending') {
        throw new Error('Ya tienes una solicitud pendiente para este curso.');
      }
      if (!team.exists() || team.data().course_id !== courseId || team.data().is_active === false) {
        throw new Error('El Team no está disponible en este curso.');
      }
      if (
        !Number.isInteger(team.data().max_members) ||
        team.data().max_members < 1 ||
        proposedMemberIds.length > team.data().max_members
      ) {
        throw new Error('La propuesta excede el cupo máximo del Team.');
      }

      const currentTeamIds = await resolveCurrentTeamIds(
        transaction,
        proposedMemberIds,
        courseId,
        memberSnapshots,
        profileSnapshots
      );
      for (let index = 0; index < proposedMemberIds.length; index += 1) {
        const studentId = proposedMemberIds[index];
        const profile = profileSnapshots[index].data();
        if (
          !profile ||
          profile.role !== 'estudiante' ||
          profile.is_active !== true ||
          !enrollmentSnapshots[index].exists() ||
          enrollmentSnapshots[index].data()?.is_active !== true
        ) {
          throw new Error(`El estudiante ${studentId} no tiene matrícula activa en este curso.`);
        }

        const currentTeamId = currentTeamIds.get(studentId);
        if (currentTeamId && (studentId !== userId || proposedMemberIds.length > 1)) {
          throw new Error(`El estudiante ${studentId} ya pertenece a un Team de este curso.`);
        }
        if (currentTeamId === syndicateId) {
          throw new Error('Ya perteneces a este Team.');
        }
      }

      const requesterHasTeam = currentTeamIds.get(userId) !== null;
      const action: TeamMembershipRequestAction = requesterHasTeam ? 'change' : 'join';
      if (action === 'change' && proposedMemberIds.length > 1) {
        throw new Error('Para cambiar de Team, solicita el cambio solo para tu usuario.');
      }

      const eventReference = doc(requestHistoryCollection(userId, courseId));
      const event: TeamMembershipRequestEvent = {
        id: eventReference.id,
        user_id: userId,
        course_id: courseId,
        request_action: action,
        request_status: 'pending',
        syndicate_id: syndicateId,
        actor_id: userId,
        created_at: serverTimestamp() as TeamMembershipRequestEvent['created_at']
      };

      transaction.set(requestDocument, {
        user_id: userId,
        course_id: courseId,
        action,
        syndicate_id: syndicateId,
        proposed_member_ids: proposedMemberIds,
        status: 'pending',
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
        last_event_id: eventReference.id
      });
      transaction.set(eventReference, event);
    });
  },

  async requestLeave(userId: string, courseId: string): Promise<void> {
    if (FEATURE_FLAGS.USE_CF_SYNDICATE) {
      await syndicatesCfService.requestLeave(courseId);
      return;
    }

    const requestDocument = requestRef(userId, courseId);
    const memberDocument = membershipRef(userId, courseId);
    const profileDocument = doc(db, 'users', userId);

    await runTransaction(db, async transaction => {
      const [existingRequest, membership, profile] = await Promise.all([
        transaction.get(requestDocument),
        transaction.get(memberDocument),
        transaction.get(profileDocument)
      ]);
      if (existingRequest.exists() && existingRequest.data().status === 'pending') {
        throw new Error('Ya tienes una solicitud pendiente para este curso.');
      }

      let syndicateId: string | null = null;
      if (membership.exists()) {
        if (membership.data().is_active === true) {
          syndicateId = membership.data().syndicate_id;
        }
      } else {
        const legacyId = profile.data()?.syndicate_id;
        if (typeof legacyId === 'string' && legacyId) {
          const legacyTeam = await transaction.get(doc(db, 'syndicates', legacyId));
          if (legacyTeam.exists() && legacyTeam.data().course_id === courseId) {
            syndicateId = legacyId;
          }
        }
      }
      if (!syndicateId) {
        throw new Error('No tienes un Team activo en este curso.');
      }

      const eventReference = doc(requestHistoryCollection(userId, courseId));
      const event: TeamMembershipRequestEvent = {
        id: eventReference.id,
        user_id: userId,
        course_id: courseId,
        request_action: 'leave',
        request_status: 'pending',
        syndicate_id: syndicateId,
        actor_id: userId,
        created_at: serverTimestamp() as TeamMembershipRequestEvent['created_at']
      };
      transaction.set(requestDocument, {
        user_id: userId,
        course_id: courseId,
        action: 'leave',
        syndicate_id: syndicateId,
        proposed_member_ids: [userId],
        status: 'pending',
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
        last_event_id: eventReference.id
      });
      transaction.set(eventReference, event);
    });
  },

  async cancelRequest(userId: string, courseId: string): Promise<void> {
    if (FEATURE_FLAGS.USE_CF_SYNDICATE) {
      await syndicatesCfService.cancelRequest(courseId);
      return;
    }

    const requestDocument = requestRef(userId, courseId);
    await runTransaction(db, async transaction => {
      const request = await transaction.get(requestDocument);
      if (!request.exists() || request.data().status !== 'pending') {
        throw new Error('No hay una solicitud pendiente para cancelar.');
      }

      const requestData = request.data();
      const eventReference = doc(requestHistoryCollection(userId, courseId));
      const event: TeamMembershipRequestEvent = {
        id: eventReference.id,
        user_id: userId,
        course_id: courseId,
        request_action: requestData.action,
        request_status: 'cancelled',
        syndicate_id: requestData.syndicate_id,
        actor_id: userId,
        created_at: serverTimestamp() as TeamMembershipRequestEvent['created_at']
      };
      transaction.update(requestDocument, {
        status: 'cancelled',
        updated_at: serverTimestamp(),
        last_event_id: eventReference.id
      });
      transaction.set(eventReference, event);
    });
  },

  async ensureMemberCounters(courseId: string): Promise<void> {
    const [teams, memberships] = await Promise.all([
      syndicateService.getByCourseId(courseId),
      this.getForCourse(courseId)
    ]);

    await Promise.all(teams.map(async team => {
      if (
        typeof team.member_count === 'number' &&
        Number.isInteger(team.member_count) &&
        team.member_count >= 0
      ) return;

      const legacyMembers = await userService.getAll([
        where('syndicate_id', '==', team.id)
      ]);
      const canonicalUserIds = new Set(memberships.map(membership => membership.user_id));
      const activeCanonicalCount = memberships.filter(
        membership => membership.is_active && membership.syndicate_id === team.id
      ).length;
      const activeLegacyCount = legacyMembers.filter(
        member => member.role === 'estudiante' &&
          member.is_active &&
          !canonicalUserIds.has(member.id)
      ).length;
      const memberCount = activeCanonicalCount + activeLegacyCount;
      const teamDocument = doc(db, 'syndicates', team.id);

      await runTransaction(db, async transaction => {
        const currentTeam = await transaction.get(teamDocument);
        if (!currentTeam.exists()) {
          throw new Error(`No se encontró el Team ${team.id}.`);
        }
        if (
          typeof currentTeam.data().member_count === 'number' &&
          Number.isInteger(currentTeam.data().member_count) &&
          currentTeam.data().member_count >= 0
        ) return;
        transaction.update(teamDocument, {
          member_count: memberCount,
          updated_at: serverTimestamp()
        });
      });
    }));
  },

  async assignStudent(
    userId: string,
    courseId: string,
    syndicateId: string,
    actorId: string
  ): Promise<void> {
    if (FEATURE_FLAGS.USE_CF_SYNDICATE) {
      await syndicatesCfService.assignStudent(userId, courseId, syndicateId);
      return;
    }

    await applyTeacherMembershipChange(userId, courseId, syndicateId, null, actorId);
  },

  async removeStudent(
    userId: string,
    courseId: string,
    syndicateId: string,
    actorId: string
  ): Promise<void> {
    if (FEATURE_FLAGS.USE_CF_SYNDICATE) {
      await syndicatesCfService.removeStudent(userId, courseId, syndicateId);
      return;
    }

    await applyTeacherMembershipChange(userId, courseId, null, syndicateId, actorId);
  },

  async approveRequest(
    userId: string,
    courseId: string,
    reviewerId: string
  ): Promise<void> {
    if (FEATURE_FLAGS.USE_CF_SYNDICATE) {
      await syndicatesCfService.approveRequest(userId, courseId);
      return;
    }

    await this.ensureMemberCounters(courseId);

    const requestDocument = requestRef(userId, courseId);
    await runTransaction(db, async transaction => {
      const request = await transaction.get(requestDocument);
      if (!request.exists() || request.data().status !== 'pending') {
        throw new Error('La solicitud ya fue atendida o no existe.');
      }
      const requestData = request.data();
      const studentIds: string[] = requestData.action === 'leave'
        ? [userId]
        : requestData.proposed_member_ids;
      assertUniqueStudentIds(studentIds, userId);

      const memberDocuments = studentIds.map(studentId => membershipRef(studentId, courseId));
      const profileDocuments = studentIds.map(studentId => doc(db, 'users', studentId));
      const enrollmentDocuments = studentIds.map(studentId =>
        doc(db, 'course_memberships', studentId, 'courses', courseId)
      );
      const [memberSnapshots, profileSnapshots, enrollmentSnapshots] = await Promise.all([
        Promise.all(memberDocuments.map(reference => transaction.get(reference))),
        Promise.all(profileDocuments.map(reference => transaction.get(reference))),
        Promise.all(enrollmentDocuments.map(reference => transaction.get(reference)))
      ]);
      const currentTeamIds = await resolveCurrentTeamIds(
        transaction,
        studentIds,
        courseId,
        memberSnapshots,
        profileSnapshots
      );

      const targetTeamId = requestData.syndicate_id as string;
      const teamIds = new Set([
        targetTeamId,
        ...[...currentTeamIds.values()].filter(
          (teamId): teamId is string => teamId !== null
        )
      ]);
      const teamSnapshots = await Promise.all(
        [...teamIds].map(teamId => transaction.get(doc(db, 'syndicates', teamId)))
      );
      const teamsById = new Map(
        [...teamIds].map((teamId, index) => [teamId, teamSnapshots[index].data()])
      );

      const targetTeam = teamsById.get(targetTeamId);
      if (
        !targetTeam ||
        targetTeam.course_id !== courseId ||
        (requestData.action !== 'leave' && targetTeam.is_active === false)
      ) {
        throw new Error('El Team ya no está disponible en este curso.');
      }
      if (
        requestData.action !== 'leave' &&
        (!Number.isInteger(targetTeam.max_members) || targetTeam.max_members < 1)
      ) {
        throw new Error('El Team no tiene un cupo máximo válido configurado.');
      }
      for (const [teamId, team] of teamsById) {
        if (!team || team.course_id !== courseId) {
          throw new Error(`El Team de origen ${teamId} ya no pertenece a este curso.`);
        }
      }

      const changes: {
        userId: string;
        fromTeamId: string | null;
        toTeamId: string | null;
        action: TeamMembershipEvent['action'];
      }[] = [];

      for (let index = 0; index < studentIds.length; index += 1) {
        const studentId = studentIds[index];
        const profile = profileSnapshots[index].data();
        if (
          !profile ||
          profile.role !== 'estudiante' ||
          (
            requestData.action !== 'leave' &&
            (
              profile.is_active !== true ||
              !enrollmentSnapshots[index].exists() ||
              enrollmentSnapshots[index].data()?.is_active !== true
            )
          )
        ) {
          throw new Error(
            requestData.action === 'leave'
              ? `El perfil del estudiante ${studentId} no es válido para salir del Team.`
              : `El estudiante ${studentId} ya no tiene matrícula activa en este curso.`
          );
        }

        const currentTeamId = currentTeamIds.get(studentId) ?? null;
        if (requestData.action === 'leave') {
          if (studentId !== userId || currentTeamId !== targetTeamId) {
            throw new Error('La pertenencia cambió antes de aprobar la salida.');
          }
          changes.push({
            userId: studentId,
            fromTeamId: targetTeamId,
            toTeamId: null,
            action: 'left'
          });
          continue;
        }

        if (currentTeamId) {
          if (requestData.action !== 'change' || studentId !== userId) {
            throw new Error(`El estudiante ${studentId} ya pertenece a otro Team.`);
          }
          if (currentTeamId === targetTeamId) {
            throw new Error('El estudiante ya pertenece a este Team.');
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
          countChanges.set(
            change.fromTeamId,
            (countChanges.get(change.fromTeamId) || 0) - 1
          );
        }
        if (change.toTeamId) {
          countChanges.set(
            change.toTeamId,
            (countChanges.get(change.toTeamId) || 0) + 1
          );
        }
      });

      for (const [teamId, delta] of countChanges) {
        const team = teamsById.get(teamId);
        if (
          !team ||
          typeof team.member_count !== 'number' ||
          !Number.isInteger(team.member_count) ||
          team.member_count < 0
        ) {
          throw new Error(`No se pudo reconciliar el cupo del Team ${teamId}.`);
        }
        const nextCount = team.member_count + delta;
        if (nextCount < 0) {
          throw new Error(`El contador de miembros del Team ${teamId} es inconsistente.`);
        }
        if (teamId === targetTeamId && nextCount > targetTeam.max_members) {
          throw new Error('No hay cupos suficientes para aprobar esta solicitud.');
        }
      }

      changes.forEach(change => {
        const eventReference = doc(membershipHistoryCollection(change.userId, courseId));
        const previousMembership = memberSnapshots[
          studentIds.indexOf(change.userId)
        ];
        const previousJoinedAt = previousMembership.data()?.joined_at;
        const joinedAt = change.toTeamId
          ? previousJoinedAt ?? serverTimestamp()
          : previousJoinedAt;
        transaction.set(membershipRef(change.userId, courseId), {
          user_id: change.userId,
          course_id: courseId,
          syndicate_id: change.toTeamId || change.fromTeamId,
          is_active: change.toTeamId !== null,
          created_at: previousMembership.exists()
            ? previousMembership.data().created_at
            : serverTimestamp(),
          ...(joinedAt !== undefined ? { joined_at: joinedAt } : {}),
          updated_at: serverTimestamp(),
          updated_by: reviewerId,
          last_event_id: eventReference.id
        }, { merge: true });

        const event: TeamMembershipEvent = {
          id: eventReference.id,
          user_id: change.userId,
          course_id: courseId,
          action: change.action,
          from_syndicate_id: change.fromTeamId,
          to_syndicate_id: change.toTeamId,
          actor_id: reviewerId,
          created_at: serverTimestamp() as TeamMembershipEvent['created_at']
        };
        transaction.set(eventReference, event);
      });

      for (const [teamId, delta] of countChanges) {
        const teamDocument = doc(db, 'syndicates', teamId);
        const currentCount = teamsById.get(teamId)?.member_count as number;
        transaction.update(teamDocument, {
          member_count: currentCount + delta,
          updated_at: serverTimestamp()
        });
      }

      const requestEventReference = doc(requestHistoryCollection(userId, courseId));
      const requestEvent: TeamMembershipRequestEvent = {
        id: requestEventReference.id,
        user_id: userId,
        course_id: courseId,
        request_action: requestData.action,
        request_status: 'approved',
        syndicate_id: targetTeamId,
        actor_id: reviewerId,
        created_at: serverTimestamp() as TeamMembershipRequestEvent['created_at']
      };
      transaction.update(requestDocument, {
        status: 'approved',
        reviewed_by: reviewerId,
        reviewed_at: serverTimestamp(),
        updated_at: serverTimestamp(),
        last_event_id: requestEventReference.id
      });
      transaction.set(requestEventReference, requestEvent);
    });
  },

  async rejectRequest(
    userId: string,
    courseId: string,
    reviewerId: string,
    rejectionReason?: string
  ): Promise<void> {
    if (FEATURE_FLAGS.USE_CF_SYNDICATE) {
      await syndicatesCfService.rejectRequest(userId, courseId, rejectionReason);
      return;
    }

    const requestDocument = requestRef(userId, courseId);
    await runTransaction(db, async transaction => {
      const request = await transaction.get(requestDocument);
      if (!request.exists() || request.data().status !== 'pending') {
        throw new Error('La solicitud ya fue atendida o no existe.');
      }

      const requestData = request.data();
      const eventReference = doc(requestHistoryCollection(userId, courseId));
      const requestEvent: TeamMembershipRequestEvent = {
        id: eventReference.id,
        user_id: userId,
        course_id: courseId,
        request_action: requestData.action,
        request_status: 'rejected',
        syndicate_id: requestData.syndicate_id,
        actor_id: reviewerId,
        created_at: serverTimestamp() as TeamMembershipRequestEvent['created_at']
      };
      transaction.update(requestDocument, {
        status: 'rejected',
        reviewed_by: reviewerId,
        reviewed_at: serverTimestamp(),
        updated_at: serverTimestamp(),
        rejection_reason: rejectionReason?.trim() || null,
        last_event_id: eventReference.id
      });
      transaction.set(eventReference, requestEvent);
    });
  },

  async getForStudent(
    userId: string,
    courseId: string
  ): Promise<ResolvedCourseTeamMembership | null> {
    const membership = await this.get(userId, courseId);
    if (membership) {
      return membership.is_active
        ? { ...membership, source: 'course' }
        : null;
    }

    const profileSnapshot = await getDoc(doc(db, 'users', userId));
    const legacyTeamId = profileSnapshot.data()?.syndicate_id;
    if (typeof legacyTeamId !== 'string' || !legacyTeamId) {
      return null;
    }

    const teamSnapshot = await getDoc(doc(db, 'syndicates', legacyTeamId));
    if (!teamSnapshot.exists()) {
      return null;
    }

    const team = { ...teamSnapshot.data(), id: teamSnapshot.id } as Syndicate;
    if (team.course_id !== courseId) {
      return null;
    }

    return {
      id: courseId,
      user_id: userId,
      course_id: courseId,
      syndicate_id: team.id,
      is_active: true,
      created_at: team.created_at,
      updated_at: team.updated_at,
      source: 'legacy'
    };
  }
};

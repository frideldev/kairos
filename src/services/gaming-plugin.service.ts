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
import type {
  GamingPluginCatalogState,
  CourseGamingPlugin,
  GamingAuditAction,
  GamingAuditEvent,
  GamingAuditParticipant,
  GamingPluginInstance,
  GamingPluginInstanceDraft,
  GamingPluginInstanceEvent,
  GamingRewardEvent,
  GamingPluginStatus
} from '../types/gaming-plugin.types';
import { GAMING_PLUGIN_CATALOG, getGamingPluginDefinition } from '../constants/gamingPlugins';
import { FEATURE_FLAGS } from '../config/features';
import { db } from '../config/firebase';
import { gamingPluginsCfService } from './gaming-plugins-cf.service';
import { courseTeamMembershipService } from './course-team-membership.service';
import { courseXPEntry, courseXPEntryRef } from './course-xp.service';
import { syndicateService } from './syndicate.service';

const catalogRef = (pluginId: string) => doc(db, 'gaming_plugin_catalog', pluginId);
const coursePluginRef = (courseId: string, pluginId: string) =>
  doc(db, 'courses', courseId, 'gaming_plugins', pluginId);
const instanceRef = (instanceId: string) =>
  doc(db, 'gaming_plugin_instances', instanceId);
const historyCollection = (instanceId: string) =>
  collection(db, 'gaming_plugin_instances', instanceId, 'history');
const participantsCollection = (instanceId: string) =>
  collection(db, 'gaming_plugin_instances', instanceId, 'participants');
const participantRef = (instanceId: string, teamId: string) =>
  doc(participantsCollection(instanceId), teamId);
const participantHistory = (instanceId: string, teamId: string) =>
  collection(participantRef(instanceId, teamId), 'history');
const rewardRef = (instanceId: string, teamId: string) =>
  doc(participantRef(instanceId, teamId), 'rewards', 'final');

function validateDraft(
  pluginId: string,
  draft: GamingPluginInstanceDraft
): void {
  const definition = getGamingPluginDefinition(pluginId);
  if (!definition || !definition.validateParameters(draft.parameters)) {
    throw new Error('La configuración no coincide con el esquema aprobado del plugin.');
  }
  if (
    draft.team_assignments.length > 20 ||
    draft.team_assignments.some(assignment =>
      !assignment.audited_team_id ||
      !assignment.auditor_team_id ||
      assignment.audited_team_id === assignment.auditor_team_id
    ) ||
    new Set(draft.team_assignments.map(assignment => assignment.audited_team_id)).size !==
      draft.team_assignments.length ||
    draft.display_name.trim().length < 2 ||
    draft.display_name.trim().length > 80 ||
    draft.mission.trim().length < 2 ||
    draft.mission.trim().length > 1000 ||
    draft.instructions.trim().length > 5000 ||
    draft.acceptance_criteria.trim().length > 3000
  ) {
    throw new Error('Revisa el nombre, la misión, las instrucciones y los criterios.');
  }
}

function eventSnapshot(
  instance: Pick<
    GamingPluginInstance,
    | 'id'
    | 'course_id'
    | 'plugin_id'
    | 'schema_version'
    | 'display_name'
    | 'mission'
    | 'instructions'
    | 'acceptance_criteria'
    | 'parameters'
    | 'team_assignments'
  >,
  action: GamingPluginInstanceEvent['action'],
  fromStatus: GamingPluginStatus | null,
  toStatus: GamingPluginStatus,
  actorId: string,
  eventId: string
) {
  return {
    id: eventId,
    instance_id: instance.id,
    course_id: instance.course_id,
    plugin_id: instance.plugin_id,
    action,
    from_status: fromStatus,
    to_status: toStatus,
    display_name: instance.display_name,
    mission: instance.mission,
    instructions: instance.instructions,
    acceptance_criteria: instance.acceptance_criteria,
    parameters: instance.parameters,
    team_assignments: instance.team_assignments,
    schema_version: instance.schema_version,
    actor_id: actorId,
    created_at: serverTimestamp()
  };
}

async function updateDraft(
  instanceId: string,
  draft: GamingPluginInstanceDraft,
  actorId: string
): Promise<void> {
  if (FEATURE_FLAGS.USE_CF_GAMING_PLUGINS) {
    await gamingPluginsCfService.updateDraft(instanceId, draft);
    return;
  }

  const reference = instanceRef(instanceId);
  await runTransaction(db, async transaction => {
    const snapshot = await transaction.get(reference);
    if (!snapshot.exists()) throw new Error('No se encontró la instancia.');
    const current = { ...snapshot.data(), id: snapshot.id } as GamingPluginInstance;
    if (current.status !== 'draft') {
      throw new Error('La configuración queda bloqueada al abrir la instancia.');
    }
    validateDraft(current.plugin_id, draft);

    const eventReference = doc(historyCollection(instanceId));
    const now = serverTimestamp();
    transaction.update(reference, {
      ...draft,
      updated_by: actorId,
      updated_at: now,
      last_event_id: eventReference.id
    });
    transaction.set(eventReference, eventSnapshot(
      { ...current, ...draft },
      'configuration_updated',
      'draft',
      'draft',
      actorId,
      eventReference.id
    ));
  });
}

async function transitionInstance(
  instanceId: string,
  nextStatus: GamingPluginStatus,
  actorId: string
): Promise<void> {
  if (FEATURE_FLAGS.USE_CF_GAMING_PLUGINS) {
    await gamingPluginsCfService.transitionInstance(instanceId, nextStatus);
    return;
  }

  const reference = instanceRef(instanceId);
  if (nextStatus === 'open' || nextStatus === 'closed') {
    const snapshot = await getDoc(reference);
    if (!snapshot.exists()) throw new Error('No se encontró la instancia.');
    if (snapshot.data().plugin_id === 'competitive-audit') {
      if (nextStatus === 'open') {
        await openCompetitiveAudit(instanceId, actorId);
      } else {
        await closeCompetitiveAudit(instanceId, actorId);
      }
      return;
    }
  }
  await runTransaction(db, async transaction => {
    const snapshot = await transaction.get(reference);
    if (!snapshot.exists()) throw new Error('No se encontró la instancia.');
    const current = { ...snapshot.data(), id: snapshot.id } as GamingPluginInstance;
    const definition = getGamingPluginDefinition(current.plugin_id);
    if (!definition?.transitions[current.status].includes(nextStatus)) {
      throw new Error(`No se permite pasar de ${current.status} a ${nextStatus}.`);
    }

    const actionByStatus: Record<GamingPluginStatus, GamingPluginInstanceEvent['action']> = {
      draft: 'created',
      open: 'opened',
      in_review: 'review_started',
      objected: 'objected',
      resolved: 'resolved',
      closed: 'closed',
      cancelled: 'cancelled'
    };
    const eventReference = doc(historyCollection(instanceId));
    const now = serverTimestamp();
    transaction.update(reference, {
      status: nextStatus,
      updated_by: actorId,
      updated_at: now,
      last_event_id: eventReference.id
    });
    transaction.set(eventReference, eventSnapshot(
      current,
      actionByStatus[nextStatus],
      current.status,
      nextStatus,
      actorId,
      eventReference.id
    ));
  });
}

    function participantEvent(
      participant: GamingAuditParticipant,
      action: GamingAuditAction,
      fromStatus: GamingAuditParticipant['status'],
      toStatus: GamingAuditParticipant['status'],
      actorId: string,
      details: string,
      evidence: string,
      xpDelta = 0
    ): Omit<GamingAuditEvent, 'created_at'> & { created_at: ReturnType<typeof serverTimestamp> } {
      const eventId = doc(participantHistory(participant.instance_id, participant.id)).id;
      return {
        id: eventId,
        instance_id: participant.instance_id,
        course_id: participant.course_id,
        audited_team_id: participant.audited_team_id,
        auditor_team_id: participant.auditor_team_id,
        action,
        from_status: fromStatus,
        to_status: toStatus,
        actor_id: actorId,
        details,
        evidence,
        xp_delta: xpDelta,
        created_at: serverTimestamp()
      };
    }

    async function openCompetitiveAudit(instanceId: string, actorId: string): Promise<void> {
      const reference = instanceRef(instanceId);
      const initialSnapshot = await getDoc(reference);
      if (!initialSnapshot.exists()) throw new Error('No se encontró la instancia.');
      const initial = { ...initialSnapshot.data(), id: initialSnapshot.id } as GamingPluginInstance;
      if (initial.plugin_id !== 'competitive-audit' || initial.status !== 'draft') {
        throw new Error('Solo se puede abrir un borrador de Auditoría Competitiva.');
      }
      const assignments = initial.team_assignments;
      if (assignments.length === 0) {
        throw new Error('Asigna al menos un Team auditado y un Team auditor antes de abrir.');
      }

      const [teams, memberships] = await Promise.all([
        syndicateService.getByCourseId(initial.course_id),
        courseTeamMembershipService.getForCourse(initial.course_id)
      ]);
      const teamById = new Map(teams.map(team => [team.id, team]));
      const membersByTeam = new Map<string, string[]>();
      for (const membership of memberships) {
        if (!membership.is_active) continue;
        const members = membersByTeam.get(membership.syndicate_id) ?? [];
        members.push(membership.user_id);
        membersByTeam.set(membership.syndicate_id, members);
      }
      const participantSeeds = assignments.map(assignment => {
        const auditedTeam = teamById.get(assignment.audited_team_id);
        const auditorTeam = teamById.get(assignment.auditor_team_id);
        const auditedMembers = membersByTeam.get(assignment.audited_team_id) ?? [];
        const auditorMembers = membersByTeam.get(assignment.auditor_team_id) ?? [];
        if (!auditedTeam?.is_active || !auditorTeam?.is_active || auditedTeam.id === auditorTeam.id) {
          throw new Error('Cada asignación debe usar dos Teams distintos del curso.');
        }
        if (
          auditedMembers.length === 0 || auditorMembers.length === 0 ||
          auditedMembers.length > 20 || auditorMembers.length > 20
        ) {
          throw new Error('Cada Team participante debe tener al menos un integrante activo del curso.');
        }
        return {
          id: auditedTeam.id,
          instance_id: instanceId,
          course_id: initial.course_id,
          audited_team_id: auditedTeam.id,
          auditor_team_id: auditorTeam.id,
          frozen_audited_member_ids: [...new Set(auditedMembers)],
          frozen_auditor_member_ids: [...new Set(auditorMembers)],
          status: 'awaiting_submission' as const,
          submission_text: '',
          submission_evidence: '',
          submission_by: null,
          submission_at: null,
          audit_decision: null,
          objection_reason: '',
          objection_evidence: '',
          audit_by: null,
          audit_at: null,
          audited_response: null,
          response_text: '',
          response_evidence: '',
          response_by: null,
          response_at: null,
          resolution: null,
          resolution_note: '',
          resolved_by: null,
          resolved_at: null,
          score_xp: null,
          reward_event_id: null,
          last_event_id: '',
          updated_by: actorId
        };
      });

      await runTransaction(db, async transaction => {
        const currentSnapshot = await transaction.get(reference);
        if (!currentSnapshot.exists()) throw new Error('No se encontró la instancia.');
        const current = { ...currentSnapshot.data(), id: currentSnapshot.id } as GamingPluginInstance;
        if (
          current.status !== 'draft' ||
          JSON.stringify(current.team_assignments) !== JSON.stringify(assignments)
        ) {
          throw new Error('El borrador cambió durante la apertura. Actualiza la página e inténtalo otra vez.');
        }
        const participantSnapshots = await Promise.all(
          participantSeeds.map(seed => transaction.get(participantRef(instanceId, seed.id)))
        );
        if (participantSnapshots.some(snapshot => snapshot.exists())) {
          throw new Error('Ya existen participantes para esta instancia.');
        }

        const eventReference = doc(historyCollection(instanceId));
        const now = serverTimestamp();
        transaction.update(reference, {
          status: 'open',
          participant_count: participantSeeds.length,
          scored_count: 0,
          updated_by: actorId,
          updated_at: now,
          last_event_id: eventReference.id
        });
        transaction.set(eventReference, eventSnapshot(
          current,
          'opened',
          'draft',
          'open',
          actorId,
          eventReference.id
        ));
        participantSeeds.forEach(seed => {
          transaction.set(participantRef(instanceId, seed.id), {
            ...seed,
            updated_at: now
          });
        });
      });
    }

    async function closeCompetitiveAudit(instanceId: string, actorId: string): Promise<void> {
      if (FEATURE_FLAGS.USE_CF_GAMING_PLUGINS) {
        await gamingPluginsCfService.transitionInstance(instanceId, 'closed');
        return;
      }

      const reference = instanceRef(instanceId);
      const participants = await gamingPluginService.getParticipants(instanceId);
      if (participants.length === 0 || participants.some(participant => participant.status !== 'scored')) {
        throw new Error('Solo se puede cerrar la instancia cuando todos los Teams tienen puntuación.');
      }
      await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(reference);
        if (!snapshot.exists()) throw new Error('No se encontró la instancia.');
        const current = { ...snapshot.data(), id: snapshot.id } as GamingPluginInstance;
        if (
          current.plugin_id !== 'competitive-audit' ||
          current.status !== 'open' ||
          current.participant_count !== current.scored_count
        ) {
          throw new Error('La auditoría aún tiene resultados pendientes.');
        }
        const eventReference = doc(historyCollection(instanceId));
        const now = serverTimestamp();
        transaction.update(reference, {
          status: 'closed',
          updated_by: actorId,
          updated_at: now,
          last_event_id: eventReference.id
        });
        transaction.set(eventReference, eventSnapshot(
          current,
          'closed',
          'open',
          'closed',
          actorId,
          eventReference.id
        ));
      });
    }

    async function updateAuditParticipant(
      instanceId: string,
      teamId: string,
      actorId: string,
      action: GamingAuditAction,
      allowedStatuses: GamingAuditParticipant['status'][],
      nextStatus: GamingAuditParticipant['status'],
      changes: Record<string, unknown>,
      details: string,
      evidence: string
    ): Promise<void> {
      const reference = participantRef(instanceId, teamId);
      await runTransaction(db, async transaction => {
        const [instanceSnapshot, participantSnapshot] = await Promise.all([
          transaction.get(instanceRef(instanceId)),
          transaction.get(reference)
        ]);
        if (!instanceSnapshot.exists() || !participantSnapshot.exists()) {
          throw new Error('No se encontró el Team asignado a la auditoría.');
        }
        const instance = { ...instanceSnapshot.data(), id: instanceSnapshot.id } as GamingPluginInstance;
        const current = { ...participantSnapshot.data(), id: participantSnapshot.id } as GamingAuditParticipant;
        if (instance.status !== 'open' || !allowedStatuses.includes(current.status)) {
          throw new Error('La instancia ya no admite esta acción.');
        }
        if (
          action !== 'resolved_founded' &&
          action !== 'resolved_unfounded' &&
          !current.frozen_audited_member_ids.includes(actorId) &&
          !current.frozen_auditor_member_ids.includes(actorId)
        ) {
          throw new Error('El usuario no pertenece a un Team participante al inicio de la instancia.');
        }
        if (
          ['submitted', 'objection_accepted', 'disputed'].includes(action) &&
          !current.frozen_audited_member_ids.includes(actorId)
        ) {
          throw new Error('Solo el Team auditado puede enviar o responder esta entrega.');
        }
        if (
          ['accepted', 'objected'].includes(action) &&
          !current.frozen_auditor_member_ids.includes(actorId)
        ) {
          throw new Error('Solo el Team auditor asignado puede revisar esta entrega.');
        }

        const eventReference = doc(participantHistory(instanceId, teamId));
        const now = serverTimestamp();
        const next = { ...current, ...changes, status: nextStatus } as GamingAuditParticipant;
        const event = participantEvent(
          next,
          action,
          current.status,
          nextStatus,
          actorId,
          details,
          evidence
        );
        transaction.update(reference, {
          ...changes,
          status: nextStatus,
          updated_by: actorId,
          updated_at: now,
          last_event_id: eventReference.id
        });
        transaction.set(eventReference, { ...event, id: eventReference.id });
      });
    }

    async function recordReward(
      instanceId: string,
      auditedTeamId: string,
      actorId: string
    ): Promise<void> {
      if (FEATURE_FLAGS.USE_CF_GAMING_PLUGINS) {
        await gamingPluginsCfService.recordReward(instanceId, auditedTeamId);
        return;
      }

      const participantDocument = participantRef(instanceId, auditedTeamId);
      const eventDocument = rewardRef(instanceId, auditedTeamId);
      const instanceDocument = instanceRef(instanceId);
      const teamDocument = doc(db, 'syndicates', auditedTeamId);
      const rewardHistoryRef = doc(participantHistory(instanceId, auditedTeamId), 'reward-recorded');
      const getReward = (participant: GamingAuditParticipant) => {
        if (participant.status === 'accepted') {
          return { xpDelta: 300, result: 'accepted' as const };
        }
        if (participant.status === 'objection_accepted') {
          return { xpDelta: 150, result: 'objection_accepted' as const };
        }
        if (
          participant.status === 'scored' &&
          participant.audit_decision === 'accepted'
        ) {
          return { xpDelta: 300, result: 'accepted' as const };
        }
        if (
          participant.status === 'scored' &&
          participant.audited_response === 'accepted'
        ) {
          return { xpDelta: 150, result: 'objection_accepted' as const };
        }
        if (
          ['resolved', 'scored'].includes(participant.status) &&
          participant.resolution === 'founded'
        ) {
          return { xpDelta: 150, result: 'objection_founded' as const };
        }
        if (
          ['resolved', 'scored'].includes(participant.status) &&
          participant.resolution === 'unfounded'
        ) {
          return { xpDelta: 300, result: 'objection_unfounded' as const };
        }
        throw new Error('El resultado aún no está listo para puntuar.');
      };

      const alreadyRewarded = await runTransaction(db, async transaction => {
        const [instanceSnapshot, participantSnapshot, rewardSnapshot, historySnapshot] = await Promise.all([
          transaction.get(instanceDocument),
          transaction.get(participantDocument),
          transaction.get(eventDocument),
          transaction.get(rewardHistoryRef)
        ]);
        if (!instanceSnapshot.exists() || !participantSnapshot.exists()) {
          throw new Error('No se encontró el resultado de auditoría.');
        }
        const instance = { ...instanceSnapshot.data(), id: instanceSnapshot.id } as GamingPluginInstance;
        const participant = { ...participantSnapshot.data(), id: participantSnapshot.id } as GamingAuditParticipant;
        if (rewardSnapshot.exists()) {
          if (participant.status !== 'scored') {
            throw new Error('La recompensa existe sin un participante puntuado.');
          }
          const expected = getReward(participant);
          const reward = rewardSnapshot.data();
          if (
            reward.xp_delta !== expected.xpDelta ||
            reward.result !== expected.result ||
            reward.course_id !== instance.course_id ||
            reward.audited_team_id !== auditedTeamId ||
            reward.eligible_user_ids?.length !== participant.frozen_audited_member_ids.length ||
            !reward.eligible_user_ids?.every(
              (userId: string, index: number) =>
                userId === participant.frozen_audited_member_ids[index]
            )
          ) {
            throw new Error('La recompensa existente no coincide con el resultado puntuado.');
          }
          return true;
        }
        if (instance.status !== 'open') {
          throw new Error('La instancia ya no admite puntuaciones.');
        }
        if (participant.status === 'scored') {
          if (
            participant.reward_event_id !== 'final' ||
            participant.score_xp !== getReward(participant).xpDelta ||
            !historySnapshot.exists() ||
            participant.last_event_id !== rewardHistoryRef.id
          ) {
            throw new Error('El estado puntuado no tiene un resultado consistente.');
          }
          return false;
        }
        const { xpDelta, result } = getReward(participant);
        const auditEvent = participantEvent(
          { ...participant, status: 'scored' },
          'reward_recorded',
          participant.status,
          'scored',
          actorId,
          result,
          '',
          xpDelta
        );
        if (historySnapshot.exists()) {
          const history = historySnapshot.data();
          if (
            history.actor_id !== actorId ||
            history.from_status !== participant.status ||
            history.to_status !== 'scored' ||
            history.xp_delta !== xpDelta ||
            history.details !== result
          ) {
            throw new Error('Existe un historial incompatible para esta puntuación.');
          }
        } else {
          transaction.set(rewardHistoryRef, { ...auditEvent, id: rewardHistoryRef.id });
        }
        return false;
      });
      if (alreadyRewarded) return;

      await runTransaction(db, async transaction => {
        const [instanceSnapshot, participantSnapshot, historySnapshot] = await Promise.all([
          transaction.get(instanceDocument),
          transaction.get(participantDocument),
          transaction.get(rewardHistoryRef)
        ]);
        if (!instanceSnapshot.exists() || !participantSnapshot.exists() || !historySnapshot.exists()) {
          throw new Error('No se encontró el historial de la puntuación.');
        }
        const instance = { ...instanceSnapshot.data(), id: instanceSnapshot.id } as GamingPluginInstance;
        const participant = { ...participantSnapshot.data(), id: participantSnapshot.id } as GamingAuditParticipant;
        if (instance.status !== 'open') {
          throw new Error('La instancia ya no admite puntuaciones.');
        }
        if (participant.status === 'scored') {
          if (participant.last_event_id === rewardHistoryRef.id) return;
          throw new Error('El resultado ya fue puntuado con otro evento.');
        }
        const { xpDelta } = getReward(participant);
        const history = historySnapshot.data();
        if (
          history.actor_id !== actorId ||
          history.from_status !== participant.status ||
          history.to_status !== 'scored' ||
          history.xp_delta !== xpDelta
        ) {
          throw new Error('El resultado cambió antes de registrar la puntuación.');
        }
        transaction.update(participantDocument, {
          status: 'scored',
          score_xp: xpDelta,
          reward_event_id: 'final',
          updated_by: actorId,
          updated_at: serverTimestamp(),
          last_event_id: rewardHistoryRef.id
        });
      });

      await runTransaction(db, async transaction => {
        const [instanceSnapshot, participantSnapshot, rewardSnapshot, teamSnapshot] =
          await Promise.all([
            transaction.get(instanceDocument),
            transaction.get(participantDocument),
            transaction.get(eventDocument),
            transaction.get(teamDocument)
          ]);
        if (!instanceSnapshot.exists() || !participantSnapshot.exists()) {
          throw new Error('No se encontró el resultado de auditoría.');
        }
        if (!teamSnapshot.exists()) throw new Error('No se encontró el Team auditado.');

        const instance = { ...instanceSnapshot.data(), id: instanceSnapshot.id } as GamingPluginInstance;
        const participant = { ...participantSnapshot.data(), id: participantSnapshot.id } as GamingAuditParticipant;
        const { xpDelta, result } = getReward(participant);
        if (rewardSnapshot.exists()) {
          const reward = rewardSnapshot.data();
          if (
            reward.xp_delta !== xpDelta ||
            reward.result !== result ||
            reward.course_id !== instance.course_id ||
            reward.audited_team_id !== auditedTeamId
          ) {
            throw new Error('La recompensa existente no coincide con el resultado puntuado.');
          }
          return;
        }
        if (
          instance.status !== 'open' ||
          participant.status !== 'scored' ||
          participant.reward_event_id !== 'final' ||
          participant.score_xp !== xpDelta
        ) {
          throw new Error('El resultado cambió antes de registrar la recompensa.');
        }

        const currentTeamXP = teamSnapshot.data().total_xp;
        if (typeof currentTeamXP !== 'number' || !Number.isFinite(currentTeamXP)) {
          throw new Error('El saldo de XP del Team no es válido.');
        }
        transaction.set(eventDocument, {
          id: 'final',
          instance_id: instanceId,
          course_id: instance.course_id,
          audited_team_id: participant.audited_team_id,
          auditor_team_id: participant.auditor_team_id,
          eligible_user_ids: participant.frozen_audited_member_ids,
          xp_delta: xpDelta,
          result,
          actor_id: actorId,
          created_at: serverTimestamp()
        });
        transaction.update(instanceDocument, {
          scored_count: instance.scored_count + 1,
          last_scored_team_id: auditedTeamId
        });
        transaction.update(teamDocument, {
          total_xp: currentTeamXP + xpDelta,
          last_gaming_reward_instance_id: instanceId,
          last_gaming_reward_participant_id: auditedTeamId,
          updated_at: serverTimestamp()
        });
      });

      const [scoredInstance, scoredParticipant] = await Promise.all([
        getDoc(instanceDocument),
        getDoc(participantDocument)
      ]);
      if (!scoredInstance.exists() || !scoredParticipant.exists()) {
        throw new Error('No se pudo recuperar el resultado puntuado.');
      }
      const instanceData = scoredInstance.data();
      const participantData = scoredParticipant.data() as GamingAuditParticipant;
      const { xpDelta } = getReward(participantData);
      const ledgerEntries = participantData.frozen_audited_member_ids.map(studentId => ({
        studentId,
        ref: courseXPEntryRef(`gaming_${instanceId}_${auditedTeamId}_${studentId}`)
      }));
      await runTransaction(db, async transaction => {
        const existingEntries = await Promise.all(
          ledgerEntries.map(entry => transaction.get(entry.ref))
        );
        ledgerEntries.forEach((entry, index) => {
          if (existingEntries[index].exists()) return;
          transaction.set(
            entry.ref,
            courseXPEntry(
              entry.studentId,
              instanceData.course_id,
              xpDelta,
              'gaming_audit',
              `${instanceId}/${auditedTeamId}`,
              actorId,
              { instance_id: instanceId, participant_id: auditedTeamId }
            )
          );
        });
      });
    }

export const gamingPluginService = {
  async getCatalogStates(): Promise<GamingPluginCatalogState[]> {
    return Promise.all(GAMING_PLUGIN_CATALOG.map(async plugin => {
      const snapshot = await getDoc(catalogRef(plugin.id));
      return snapshot.exists()
        ? { ...snapshot.data(), plugin_id: snapshot.id } as GamingPluginCatalogState
        : null;
    })).then(states => states.filter(
      (state): state is GamingPluginCatalogState => state !== null
    ));
  },

  async getParticipants(instanceId: string): Promise<GamingAuditParticipant[]> {
    const snapshot = await getDocs(participantsCollection(instanceId));
    return snapshot.docs.map(participant => ({
      ...participant.data(),
      id: participant.id
    } as GamingAuditParticipant));
  },

  async getParticipantHistory(
    instanceId: string,
    auditedTeamId: string
  ): Promise<GamingAuditEvent[]> {
    const snapshot = await getDocs(participantHistory(instanceId, auditedTeamId));
    return snapshot.docs
      .map(event => ({ ...event.data(), id: event.id } as GamingAuditEvent))
      .sort((left, right) => left.created_at.toMillis() - right.created_at.toMillis());
  },

  async getStudentParticipants(
    instanceId: string,
    courseId: string,
    teamId: string
  ): Promise<GamingAuditParticipant[]> {
    const participants = participantsCollection(instanceId);
    const [audited, auditing] = await Promise.all([
      getDocs(query(
        participants,
        where('course_id', '==', courseId),
        where('audited_team_id', '==', teamId)
      )),
      getDocs(query(
        participants,
        where('course_id', '==', courseId),
        where('auditor_team_id', '==', teamId)
      ))
    ]);
    const unique = new Map<string, GamingAuditParticipant>();
    [...audited.docs, ...auditing.docs].forEach(participant => {
      unique.set(participant.id, {
        ...participant.data(),
        id: participant.id
      } as GamingAuditParticipant);
    });
    return [...unique.values()];
  },

  async getRewardEvents(courseId: string): Promise<GamingRewardEvent[]> {
    const snapshot = await getDocs(query(
      collectionGroup(db, 'rewards'),
      where('course_id', '==', courseId)
    ));
    return snapshot.docs.map(reward => ({
      ...reward.data(),
      id: reward.id
    } as GamingRewardEvent));
  },

  async setCatalogEnabled(pluginId: string, isEnabled: boolean, actorId: string): Promise<void> {
    if (FEATURE_FLAGS.USE_CF_GAMING_PLUGINS) {
      await gamingPluginsCfService.setCatalogEnabled(pluginId, isEnabled);
      return;
    }

    if (!getGamingPluginDefinition(pluginId)) throw new Error('Plugin desconocido.');
    const reference = catalogRef(pluginId);
    await runTransaction(db, async transaction => {
      const current = await transaction.get(reference);
      const now = serverTimestamp();
      if (current.exists()) {
        transaction.update(reference, {
          is_enabled: isEnabled,
          updated_by: actorId,
          updated_at: now
        });
      } else {
        transaction.set(reference, {
          plugin_id: pluginId,
          is_enabled: isEnabled,
          created_by: actorId,
          created_at: now,
          updated_by: actorId,
          updated_at: now
        });
      }
    });
  },

  async getCoursePlugins(courseId: string): Promise<CourseGamingPlugin[]> {
    const snapshot = await getDocs(collection(db, 'courses', courseId, 'gaming_plugins'));
    return snapshot.docs.map(plugin => ({
      ...plugin.data(),
      plugin_id: plugin.id
    } as CourseGamingPlugin));
  },

  async setCoursePluginEnabled(
    courseId: string,
    pluginId: string,
    isEnabled: boolean,
    actorId: string
  ): Promise<void> {
    if (FEATURE_FLAGS.USE_CF_GAMING_PLUGINS) {
      await gamingPluginsCfService.setCoursePluginEnabled(courseId, pluginId, isEnabled);
      return;
    }

    if (!getGamingPluginDefinition(pluginId)) throw new Error('Plugin desconocido.');
    const reference = coursePluginRef(courseId, pluginId);
    await runTransaction(db, async transaction => {
      const [current, global] = await Promise.all([
        transaction.get(reference),
        transaction.get(catalogRef(pluginId))
      ]);
      if (isEnabled && (!global.exists() || global.data().is_enabled !== true)) {
        throw new Error('El plugin no está habilitado por Administración.');
      }
      const now = serverTimestamp();
      if (current.exists()) {
        transaction.update(reference, {
          is_enabled: isEnabled,
          updated_by: actorId,
          updated_at: now
        });
      } else {
        transaction.set(reference, {
          plugin_id: pluginId,
          is_enabled: isEnabled,
          created_by: actorId,
          created_at: now,
          updated_by: actorId,
          updated_at: now
        });
      }
    });
  },

  async getInstances(courseId: string): Promise<GamingPluginInstance[]> {
    const snapshot = await getDocs(query(
      collection(db, 'gaming_plugin_instances'),
      where('course_id', '==', courseId)
    ));
    return snapshot.docs
      .map(instance => ({ ...instance.data(), id: instance.id } as GamingPluginInstance))
      .sort((left, right) => right.created_at.toMillis() - left.created_at.toMillis());
  },

  async getHistory(instanceId: string): Promise<GamingPluginInstanceEvent[]> {
    const snapshot = await getDocs(historyCollection(instanceId));
    return snapshot.docs
      .map(event => ({ ...event.data(), id: event.id } as GamingPluginInstanceEvent))
      .sort((left, right) => left.created_at.toMillis() - right.created_at.toMillis());
  },

  async createInstance(
    courseId: string,
    pluginId: string,
    draft: GamingPluginInstanceDraft,
    actorId: string
  ): Promise<string> {
    if (FEATURE_FLAGS.USE_CF_GAMING_PLUGINS) {
      return gamingPluginsCfService.createInstance(courseId, pluginId, draft);
    }

    validateDraft(pluginId, draft);
    const definition = getGamingPluginDefinition(pluginId);
    if (!definition) throw new Error('Plugin desconocido.');
    const reference = doc(collection(db, 'gaming_plugin_instances'));
    await runTransaction(db, async transaction => {
      const [global, coursePlugin] = await Promise.all([
        transaction.get(catalogRef(pluginId)),
        transaction.get(coursePluginRef(courseId, pluginId))
      ]);
      if (
        !global.exists() || global.data().is_enabled !== true ||
        !coursePlugin.exists() || coursePlugin.data().is_enabled !== true
      ) {
        throw new Error('El plugin debe estar habilitado por Admin y en este curso.');
      }

      const eventReference = doc(historyCollection(reference.id));
      const now = serverTimestamp();
      const instance = {
        id: reference.id,
        course_id: courseId,
        plugin_id: pluginId,
        schema_version: definition.schemaVersion,
        plugin_snapshot: {
          id: definition.id,
          name: definition.name,
          version: definition.version,
          schema_version: definition.schemaVersion,
          capabilities: definition.capabilities
        },
        ...draft,
        participant_count: 0,
        scored_count: 0,
        last_scored_team_id: '',
        status: 'draft' as const,
        created_by: actorId,
        created_at: now,
        updated_by: actorId,
        updated_at: now,
        last_event_id: eventReference.id
      };
      transaction.set(reference, instance);
      transaction.set(eventReference, eventSnapshot(
        instance,
        'created',
        null,
        'draft',
        actorId,
        eventReference.id
      ));
    });
    return reference.id;
  },

  updateDraft,
  transitionInstance,
  submitWork(instanceId: string, teamId: string, actorId: string, text: string, evidence: string) {
    if (FEATURE_FLAGS.USE_CF_GAMING_PLUGINS) {
      return gamingPluginsCfService.submitWork(instanceId, teamId, text, evidence);
    }

    const normalizedText = text.trim();
    const normalizedEvidence = evidence.trim();
    if (normalizedText.length < 3 || normalizedText.length > 3000 ||
      normalizedEvidence.length < 3 || normalizedEvidence.length > 3000) {
      throw new Error('Describe el resultado y agrega evidencia concreta (3 a 3000 caracteres).');
    }
    return updateAuditParticipant(
      instanceId, teamId, actorId, 'submitted', ['awaiting_submission'], 'submitted',
      {
        submission_text: normalizedText,
        submission_evidence: normalizedEvidence,
        submission_by: actorId,
        submission_at: serverTimestamp()
      },
      normalizedText,
      normalizedEvidence
    );
  },
  acceptSubmission(instanceId: string, teamId: string, actorId: string) {
    if (FEATURE_FLAGS.USE_CF_GAMING_PLUGINS) {
      return gamingPluginsCfService.acceptSubmission(instanceId, teamId);
    }

    return updateAuditParticipant(
      instanceId, teamId, actorId, 'accepted', ['submitted'], 'accepted',
      { audit_decision: 'accepted', audit_by: actorId, audit_at: serverTimestamp() },
      'El Team auditor acepta la entrega.',
      ''
    );
  },
  objectSubmission(
    instanceId: string,
    teamId: string,
    actorId: string,
    reason: string,
    evidence: string
  ) {
    if (FEATURE_FLAGS.USE_CF_GAMING_PLUGINS) {
      return gamingPluginsCfService.objectSubmission(instanceId, teamId, reason, evidence);
    }

    const normalizedReason = reason.trim();
    const normalizedEvidence = evidence.trim();
    if (normalizedReason.length < 3 || normalizedReason.length > 2000 ||
      normalizedEvidence.length < 3 || normalizedEvidence.length > 3000) {
      throw new Error('La objeción requiere un motivo y evidencia concreta (3 a 3000 caracteres).');
    }
    return updateAuditParticipant(
      instanceId, teamId, actorId, 'objected', ['submitted'], 'objected',
      {
        audit_decision: 'objected',
        objection_reason: normalizedReason,
        objection_evidence: normalizedEvidence,
        audit_by: actorId,
        audit_at: serverTimestamp()
      },
      normalizedReason,
      normalizedEvidence
    );
  },
  respondToObjection(
    instanceId: string,
    teamId: string,
    actorId: string,
    decision: 'accepted' | 'disputed',
    response: string,
    evidence: string
  ) {
    if (FEATURE_FLAGS.USE_CF_GAMING_PLUGINS) {
      return gamingPluginsCfService.respondToObjection(
        instanceId,
        teamId,
        decision,
        response,
        evidence
      );
    }

    const normalizedResponse = response.trim();
    const normalizedEvidence = evidence.trim();
    if (decision === 'disputed' &&
      (normalizedResponse.length < 3 || normalizedEvidence.length < 3)) {
      throw new Error('Para disputar, explica el desacuerdo y adjunta evidencia concreta.');
    }
    if (normalizedResponse.length > 2000 || normalizedEvidence.length > 3000) {
      throw new Error('La respuesta o la evidencia supera el límite permitido.');
    }
    const nextStatus = decision === 'accepted' ? 'objection_accepted' : 'disputed';
    const action = decision === 'accepted' ? 'objection_accepted' : 'disputed';
    return updateAuditParticipant(
      instanceId, teamId, actorId, action, ['objected'], nextStatus,
      {
        audited_response: decision,
        response_text: normalizedResponse,
        response_evidence: normalizedEvidence,
        response_by: actorId,
        response_at: serverTimestamp()
      },
      normalizedResponse || 'El Team auditado acepta la objeción.',
      normalizedEvidence
    );
  },
  resolveObjection(
    instanceId: string,
    teamId: string,
    actorId: string,
    resolution: 'founded' | 'unfounded',
    note: string
  ) {
    if (FEATURE_FLAGS.USE_CF_GAMING_PLUGINS) {
      return gamingPluginsCfService.resolveObjection(instanceId, teamId, resolution, note);
    }

    const normalizedNote = note.trim();
    if (normalizedNote.length < 3 || normalizedNote.length > 2000) {
      throw new Error('La resolución docente requiere un motivo de 3 a 2000 caracteres.');
    }
    return updateAuditParticipant(
      instanceId,
      teamId,
      actorId,
      resolution === 'founded' ? 'resolved_founded' : 'resolved_unfounded',
      ['disputed'],
      'resolved',
      {
        resolution,
        resolution_note: normalizedNote,
        resolved_by: actorId,
        resolved_at: serverTimestamp()
      },
      normalizedNote,
      ''
    );
  },
  recordReward,
  closeAuditInstance: closeCompetitiveAudit
};

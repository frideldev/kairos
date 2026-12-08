import { onCall } from 'firebase-functions/v2/https';
import { z } from 'zod';
import {
  COMPETITIVE_AUDIT_TRANSITIONS,
  resolveCompetitiveAuditReward,
  validateCompetitiveAuditDraft,
  type GamingPluginDraftInput,
  type GamingPluginStatus
} from '../../../shared/domain';
import { requireAuth, requireRole } from '../lib/auth';
import { assertCourseManagementPermission } from '../lib/course-helpers';
import { AppError, toHttpsError, zodErrorToHttpsError } from '../lib/errors';
import { db, FieldValue, Timestamp } from '../lib/firebase-admin';

const COMPETITIVE_AUDIT_PLUGIN_ID = 'competitive-audit';

const draftSchema = z.object({
  display_name: z.string().trim().min(2).max(80),
  mission: z.string().trim().min(2).max(1000),
  instructions: z.string().trim().max(5000),
  acceptance_criteria: z.string().trim().max(3000),
  parameters: z.record(z.string(), z.unknown()),
  team_assignments: z
    .array(
      z.object({
        audited_team_id: z.string().trim().min(1),
        auditor_team_id: z.string().trim().min(1)
      })
    )
    .max(20)
});

const statusSchema = z.enum([
  'draft',
  'open',
  'in_review',
  'objected',
  'resolved',
  'closed',
  'cancelled'
]);

const manageGamingPluginsSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('setCatalogEnabled'),
    pluginId: z.string().trim().min(1),
    isEnabled: z.boolean()
  }),
  z.object({
    action: z.literal('setCoursePluginEnabled'),
    courseId: z.string().trim().min(1),
    pluginId: z.string().trim().min(1),
    isEnabled: z.boolean()
  }),
  z.object({
    action: z.literal('createInstance'),
    courseId: z.string().trim().min(1),
    pluginId: z.string().trim().min(1),
    draft: draftSchema
  }),
  z.object({
    action: z.literal('updateDraft'),
    instanceId: z.string().trim().min(1),
    draft: draftSchema
  }),
  z.object({
    action: z.literal('transitionInstance'),
    instanceId: z.string().trim().min(1),
    nextStatus: statusSchema
  }),
  z.object({
    action: z.literal('submitWork'),
    instanceId: z.string().trim().min(1),
    teamId: z.string().trim().min(1),
    text: z.string().trim().min(3).max(3000),
    evidence: z.string().trim().min(3).max(3000)
  }),
  z.object({
    action: z.literal('acceptSubmission'),
    instanceId: z.string().trim().min(1),
    teamId: z.string().trim().min(1)
  }),
  z.object({
    action: z.literal('objectSubmission'),
    instanceId: z.string().trim().min(1),
    teamId: z.string().trim().min(1),
    reason: z.string().trim().min(3).max(2000),
    evidence: z.string().trim().min(3).max(3000)
  }),
  z.object({
    action: z.literal('respondToObjection'),
    instanceId: z.string().trim().min(1),
    teamId: z.string().trim().min(1),
    decision: z.enum(['accepted', 'disputed']),
    response: z.string().trim().max(2000),
    evidence: z.string().trim().max(3000)
  }),
  z.object({
    action: z.literal('resolveObjection'),
    instanceId: z.string().trim().min(1),
    teamId: z.string().trim().min(1),
    resolution: z.enum(['founded', 'unfounded']),
    note: z.string().trim().min(3).max(2000)
  }),
  z.object({
    action: z.literal('recordReward'),
    instanceId: z.string().trim().min(1),
    auditedTeamId: z.string().trim().min(1)
  })
]);

function catalogRef(pluginId: string) {
  return db.collection('gaming_plugin_catalog').doc(pluginId);
}

function coursePluginRef(courseId: string, pluginId: string) {
  return db.collection('courses').doc(courseId).collection('gaming_plugins').doc(pluginId);
}

function instanceRef(instanceId: string) {
  return db.collection('gaming_plugin_instances').doc(instanceId);
}

function participantRef(instanceId: string, teamId: string) {
  return instanceRef(instanceId).collection('participants').doc(teamId);
}

function assertSupportedPlugin(pluginId: string): void {
  if (pluginId !== COMPETITIVE_AUDIT_PLUGIN_ID) {
    throw new AppError('invalid-argument', 'Plugin desconocido.');
  }
}

function assertDraftValid(draft: GamingPluginDraftInput): void {
  try {
    validateCompetitiveAuditDraft(draft);
  } catch (error) {
    throw new AppError(
      'invalid-argument',
      error instanceof Error ? error.message : 'Borrador inválido.'
    );
  }
}

function buildInstanceEventSnapshot(
  instance: Record<string, unknown>,
  action: string,
  fromStatus: GamingPluginStatus | null,
  toStatus: GamingPluginStatus,
  actorId: string,
  eventId: string,
  now: Timestamp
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
    created_at: now
  };
}

async function handleSetCatalogEnabled(pluginId: string, isEnabled: boolean, actorUid: string) {
  assertSupportedPlugin(pluginId);
  const ref = catalogRef(pluginId);

  await db.runTransaction(async transaction => {
    const snap = await transaction.get(ref);
    const now = Timestamp.now();
    if (snap.exists) {
      transaction.update(ref, {
        is_enabled: isEnabled,
        updated_by: actorUid,
        updated_at: now
      });
    } else {
      transaction.set(ref, {
        plugin_id: pluginId,
        is_enabled: isEnabled,
        created_by: actorUid,
        created_at: now,
        updated_by: actorUid,
        updated_at: now
      });
    }
  });

  return { success: true, pluginId, isEnabled };
}

async function handleSetCoursePluginEnabled(
  courseId: string,
  pluginId: string,
  isEnabled: boolean,
  actorUid: string,
  callerRole: string
) {
  assertSupportedPlugin(pluginId);
  await assertCourseManagementPermission(actorUid, callerRole, courseId);

  const ref = coursePluginRef(courseId, pluginId);
  await db.runTransaction(async transaction => {
    const [currentSnap, globalSnap] = await Promise.all([
      transaction.get(ref),
      transaction.get(catalogRef(pluginId))
    ]);

    if (isEnabled && (!globalSnap.exists || globalSnap.data()?.is_enabled !== true)) {
      throw new AppError('failed-precondition', 'El plugin no está habilitado por Administración.');
    }

    const now = Timestamp.now();
    if (currentSnap.exists) {
      transaction.update(ref, {
        is_enabled: isEnabled,
        updated_by: actorUid,
        updated_at: now
      });
    } else {
      transaction.set(ref, {
        plugin_id: pluginId,
        is_enabled: isEnabled,
        created_by: actorUid,
        created_at: now,
        updated_by: actorUid,
        updated_at: now
      });
    }
  });

  return { success: true, courseId, pluginId, isEnabled };
}

async function handleCreateInstance(
  courseId: string,
  pluginId: string,
  draft: GamingPluginDraftInput,
  actorUid: string,
  callerRole: string
) {
  assertSupportedPlugin(pluginId);
  assertDraftValid(draft);
  await assertCourseManagementPermission(actorUid, callerRole, courseId);

  const ref = db.collection('gaming_plugin_instances').doc();
  await db.runTransaction(async transaction => {
    const [globalSnap, courseSnap] = await Promise.all([
      transaction.get(catalogRef(pluginId)),
      transaction.get(coursePluginRef(courseId, pluginId))
    ]);

    if (
      !globalSnap.exists ||
      globalSnap.data()?.is_enabled !== true ||
      !courseSnap.exists ||
      courseSnap.data()?.is_enabled !== true
    ) {
      throw new AppError(
        'failed-precondition',
        'El plugin debe estar habilitado por Admin y en este curso.'
      );
    }

    const now = Timestamp.now();
    const eventRef = ref.collection('history').doc();
    const instance = {
      id: ref.id,
      course_id: courseId,
      plugin_id: pluginId,
      schema_version: 1,
      plugin_snapshot: {
        id: COMPETITIVE_AUDIT_PLUGIN_ID,
        name: 'Auditoría Competitiva',
        version: '1.0.0',
        schema_version: 1,
        capabilities: ['team_review', 'teacher_resolution']
      },
      ...draft,
      participant_count: 0,
      scored_count: 0,
      last_scored_team_id: '',
      status: 'draft' as const,
      created_by: actorUid,
      created_at: now,
      updated_by: actorUid,
      updated_at: now,
      last_event_id: eventRef.id
    };

    transaction.set(ref, instance);
    transaction.set(
      eventRef,
      buildInstanceEventSnapshot(instance, 'created', null, 'draft', actorUid, eventRef.id, now)
    );
  });

  return { instanceId: ref.id };
}

async function handleUpdateDraft(
  instanceId: string,
  draft: GamingPluginDraftInput,
  actorUid: string,
  callerRole: string
) {
  const ref = instanceRef(instanceId);
  const preSnap = await ref.get();
  if (!preSnap.exists) {
    throw new AppError('not-found', 'No se encontró la instancia.');
  }
  const preData = preSnap.data() ?? {};
  await assertCourseManagementPermission(actorUid, callerRole, String(preData.course_id ?? ''));
  assertDraftValid(draft);

  await db.runTransaction(async transaction => {
    const snap = await transaction.get(ref);
    if (!snap.exists) {
      throw new AppError('not-found', 'No se encontró la instancia.');
    }
    const current = { ...snap.data(), id: snap.id } as Record<string, unknown>;
    if (current.status !== 'draft') {
      throw new AppError('failed-precondition', 'La configuración queda bloqueada al abrir la instancia.');
    }

    const now = Timestamp.now();
    const eventRef = ref.collection('history').doc();
    transaction.update(ref, {
      ...draft,
      updated_by: actorUid,
      updated_at: now,
      last_event_id: eventRef.id
    });
    transaction.set(
      eventRef,
      buildInstanceEventSnapshot(
        { ...current, ...draft },
        'configuration_updated',
        'draft',
        'draft',
        actorUid,
        eventRef.id,
        now
      )
    );
  });

  return { success: true, instanceId };
}

async function handleOpenCompetitiveAudit(instanceId: string, actorUid: string) {
  const ref = instanceRef(instanceId);
  const initialSnap = await ref.get();
  if (!initialSnap.exists) {
    throw new AppError('not-found', 'No se encontró la instancia.');
  }
  const initial = initialSnap.data() ?? {};
  if (initial.plugin_id !== COMPETITIVE_AUDIT_PLUGIN_ID || initial.status !== 'draft') {
    throw new AppError('failed-precondition', 'Solo se puede abrir un borrador de Auditoría Competitiva.');
  }

  const courseId = String(initial.course_id ?? '');
  const assignments = (initial.team_assignments ?? []) as Array<{
    audited_team_id: string;
    auditor_team_id: string;
  }>;
  if (assignments.length === 0) {
    throw new AppError(
      'failed-precondition',
      'Asigna al menos un Team auditado y un Team auditor antes de abrir.'
    );
  }

  const [teamsSnap, membershipsSnap] = await Promise.all([
    db.collection('syndicates').where('course_id', '==', courseId).get(),
    db.collectionGroup('course_teams').where('course_id', '==', courseId).get()
  ]);

  const teamById = new Map(teamsSnap.docs.map(d => [d.id, d.data()]));
  const membersByTeam = new Map<string, string[]>();
  membershipsSnap.docs.forEach(d => {
    const data = d.data();
    if (data.is_active !== true || typeof data.syndicate_id !== 'string') return;
    const list = membersByTeam.get(data.syndicate_id) ?? [];
    list.push(String(data.user_id ?? ''));
    membersByTeam.set(data.syndicate_id, list);
  });

  const participantSeeds = assignments.map(assignment => {
    const auditedTeam = teamById.get(assignment.audited_team_id);
    const auditorTeam = teamById.get(assignment.auditor_team_id);
    const auditedMembers = membersByTeam.get(assignment.audited_team_id) ?? [];
    const auditorMembers = membersByTeam.get(assignment.auditor_team_id) ?? [];

    if (
      auditedTeam?.is_active !== true ||
      auditorTeam?.is_active !== true ||
      assignment.audited_team_id === assignment.auditor_team_id
    ) {
      throw new AppError(
        'failed-precondition',
        'Cada asignación debe usar dos Teams distintos activos del curso.'
      );
    }
    if (
      auditedMembers.length === 0 ||
      auditorMembers.length === 0 ||
      auditedMembers.length > 20 ||
      auditorMembers.length > 20
    ) {
      throw new AppError(
        'failed-precondition',
        'Cada Team participante debe tener al menos un integrante activo del curso.'
      );
    }

    return {
      id: assignment.audited_team_id,
      instance_id: instanceId,
      course_id: courseId,
      audited_team_id: assignment.audited_team_id,
      auditor_team_id: assignment.auditor_team_id,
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
      updated_by: actorUid
    };
  });

  await db.runTransaction(async transaction => {
    const currentSnap = await transaction.get(ref);
    if (!currentSnap.exists) {
      throw new AppError('not-found', 'No se encontró la instancia.');
    }
    const current = { ...currentSnap.data(), id: currentSnap.id } as Record<string, unknown>;
    if (
      current.status !== 'draft' ||
      JSON.stringify(current.team_assignments) !== JSON.stringify(assignments)
    ) {
      throw new AppError(
        'aborted',
        'El borrador cambió durante la apertura. Actualiza la página e inténtalo otra vez.'
      );
    }

    const participantSnaps = await Promise.all(
      participantSeeds.map(seed => transaction.get(participantRef(instanceId, seed.id)))
    );
    if (participantSnaps.some(snap => snap.exists)) {
      throw new AppError('already-exists', 'Ya existen participantes para esta instancia.');
    }

    const now = Timestamp.now();
    const eventRef = ref.collection('history').doc();

    transaction.update(ref, {
      status: 'open',
      participant_count: participantSeeds.length,
      scored_count: 0,
      updated_by: actorUid,
      updated_at: now,
      last_event_id: eventRef.id
    });
    transaction.set(
      eventRef,
      buildInstanceEventSnapshot(current, 'opened', 'draft', 'open', actorUid, eventRef.id, now)
    );
    participantSeeds.forEach(seed => {
      transaction.set(participantRef(instanceId, seed.id), {
        ...seed,
        updated_at: now
      });
    });
  });
}

async function handleCloseCompetitiveAudit(instanceId: string, actorUid: string) {
  const ref = instanceRef(instanceId);
  const participantsSnap = await ref.collection('participants').get();
  if (
    participantsSnap.empty ||
    participantsSnap.docs.some(docSnap => docSnap.data().status !== 'scored')
  ) {
    throw new AppError(
      'failed-precondition',
      'Solo se puede cerrar la instancia cuando todos los Teams tienen puntuación.'
    );
  }

  await db.runTransaction(async transaction => {
    const snap = await transaction.get(ref);
    if (!snap.exists) {
      throw new AppError('not-found', 'No se encontró la instancia.');
    }
    const current = { ...snap.data(), id: snap.id } as Record<string, unknown>;
    if (
      current.plugin_id !== COMPETITIVE_AUDIT_PLUGIN_ID ||
      current.status !== 'open' ||
      current.participant_count !== current.scored_count
    ) {
      throw new AppError('failed-precondition', 'La auditoría aún tiene resultados pendientes.');
    }

    const now = Timestamp.now();
    const eventRef = ref.collection('history').doc();
    transaction.update(ref, {
      status: 'closed',
      updated_by: actorUid,
      updated_at: now,
      last_event_id: eventRef.id
    });
    transaction.set(
      eventRef,
      buildInstanceEventSnapshot(current, 'closed', 'open', 'closed', actorUid, eventRef.id, now)
    );
  });
}

async function handleTransitionInstance(
  instanceId: string,
  nextStatus: GamingPluginStatus,
  actorUid: string,
  callerRole: string
) {
  const ref = instanceRef(instanceId);
  const preSnap = await ref.get();
  if (!preSnap.exists) {
    throw new AppError('not-found', 'No se encontró la instancia.');
  }
  const preData = preSnap.data() ?? {};
  await assertCourseManagementPermission(actorUid, callerRole, String(preData.course_id ?? ''));

  if (preData.plugin_id === COMPETITIVE_AUDIT_PLUGIN_ID) {
    if (nextStatus === 'open') {
      await handleOpenCompetitiveAudit(instanceId, actorUid);
      return { success: true, instanceId, status: 'open' };
    }
    if (nextStatus === 'closed') {
      await handleCloseCompetitiveAudit(instanceId, actorUid);
      return { success: true, instanceId, status: 'closed' };
    }
  }

  await db.runTransaction(async transaction => {
    const snap = await transaction.get(ref);
    if (!snap.exists) {
      throw new AppError('not-found', 'No se encontró la instancia.');
    }
    const current = { ...snap.data(), id: snap.id } as Record<string, unknown>;
    const currentStatus = current.status as GamingPluginStatus;
    if (!COMPETITIVE_AUDIT_TRANSITIONS[currentStatus]?.includes(nextStatus)) {
      throw new AppError(
        'failed-precondition',
        `No se permite pasar de ${currentStatus} a ${nextStatus}.`
      );
    }

    const actionByStatus: Record<GamingPluginStatus, string> = {
      draft: 'created',
      open: 'opened',
      in_review: 'review_started',
      objected: 'objected',
      resolved: 'resolved',
      closed: 'closed',
      cancelled: 'cancelled'
    };

    const now = Timestamp.now();
    const eventRef = ref.collection('history').doc();
    transaction.update(ref, {
      status: nextStatus,
      updated_by: actorUid,
      updated_at: now,
      last_event_id: eventRef.id
    });
    transaction.set(
      eventRef,
      buildInstanceEventSnapshot(
        current,
        actionByStatus[nextStatus],
        currentStatus,
        nextStatus,
        actorUid,
        eventRef.id,
        now
      )
    );
  });

  return { success: true, instanceId, status: nextStatus };
}

async function handleParticipantTransition(params: {
  instanceId: string;
  teamId: string;
  actorUid: string;
  roleConstraint: 'audited' | 'auditor' | 'teacher';
  callerRole?: string;
  actionName: string;
  allowedStatuses: string[];
  nextStatus: string;
  changes: Record<string, unknown>;
  details: string;
  evidence: string;
}) {
  const {
    instanceId,
    teamId,
    actorUid,
    roleConstraint,
    callerRole,
    actionName,
    allowedStatuses,
    nextStatus,
    changes,
    details,
    evidence
  } = params;

  const instRef = instanceRef(instanceId);
  const partRef = participantRef(instanceId, teamId);

  if (roleConstraint === 'teacher') {
    const preInst = await instRef.get();
    if (!preInst.exists) {
      throw new AppError('not-found', 'No se encontró la instancia.');
    }
    await assertCourseManagementPermission(
      actorUid,
      callerRole ?? 'docente',
      String(preInst.data()?.course_id ?? '')
    );
  }

  await db.runTransaction(async transaction => {
    const [instSnap, partSnap] = await Promise.all([
      transaction.get(instRef),
      transaction.get(partRef)
    ]);
    if (!instSnap.exists || !partSnap.exists) {
      throw new AppError('not-found', 'No se encontró el Team asignado a la auditoría.');
    }

    const inst = instSnap.data() ?? {};
    const current = partSnap.data() ?? {};

    if (inst.status !== 'open' || !allowedStatuses.includes(String(current.status ?? ''))) {
      throw new AppError('failed-precondition', 'La instancia ya no admite esta acción.');
    }

    const auditedMembers = Array.isArray(current.frozen_audited_member_ids)
      ? (current.frozen_audited_member_ids as string[])
      : [];
    const auditorMembers = Array.isArray(current.frozen_auditor_member_ids)
      ? (current.frozen_auditor_member_ids as string[])
      : [];

    if (roleConstraint === 'audited' && !auditedMembers.includes(actorUid)) {
      throw new AppError('permission-denied', 'Solo el Team auditado puede realizar esta acción.');
    }
    if (roleConstraint === 'auditor' && !auditorMembers.includes(actorUid)) {
      throw new AppError('permission-denied', 'Solo el Team auditor puede realizar esta acción.');
    }

    const now = Timestamp.now();
    const resolvedChanges: Record<string, unknown> = { ...changes };
    if (actionName === 'submitted') resolvedChanges.submission_at = now;
    if (actionName === 'accepted' || actionName === 'objected') resolvedChanges.audit_at = now;
    if (actionName === 'objection_accepted' || actionName === 'disputed') {
      resolvedChanges.response_at = now;
    }
    if (actionName === 'resolved_founded' || actionName === 'resolved_unfounded') {
      resolvedChanges.resolved_at = now;
    }

    const eventRef = partRef.collection('history').doc();
    transaction.update(partRef, {
      ...resolvedChanges,
      status: nextStatus,
      updated_by: actorUid,
      updated_at: now,
      last_event_id: eventRef.id
    });
    transaction.set(eventRef, {
      id: eventRef.id,
      instance_id: instanceId,
      course_id: current.course_id,
      audited_team_id: current.audited_team_id,
      auditor_team_id: current.auditor_team_id,
      action: actionName,
      from_status: current.status,
      to_status: nextStatus,
      actor_id: actorUid,
      details,
      evidence,
      xp_delta: 0,
      created_at: now
    });
  });

  return { success: true, instanceId, teamId, status: nextStatus };
}

async function handleRecordReward(
  instanceId: string,
  auditedTeamId: string,
  actorUid: string
) {
  const instRef = instanceRef(instanceId);
  const partRef = participantRef(instanceId, auditedTeamId);
  const rewardRef = partRef.collection('rewards').doc('final');
  const teamRef = db.collection('syndicates').doc(auditedTeamId);
  const rewardHistoryRef = partRef.collection('history').doc('reward-recorded');

  // Leer participantes primero para conocer frozen_audited_member_ids y calcular refs del ledger
  const prePartSnap = await partRef.get();
  if (!prePartSnap.exists) {
    throw new AppError('not-found', 'No se encontró el resultado de auditoría.');
  }
  const prePart = prePartSnap.data() ?? {};
  const frozenMembers = Array.isArray(prePart.frozen_audited_member_ids)
    ? (prePart.frozen_audited_member_ids as string[])
    : [];

  const ledgerItems = frozenMembers.map(studentId => ({
    studentId,
    ledgerId: `gaming_${instanceId}_${auditedTeamId}_${studentId}`,
    ledgerRef: db
      .collection('course_xp_ledger')
      .doc(`gaming_${instanceId}_${auditedTeamId}_${studentId}`),
    userRef: db.collection('users').doc(studentId)
  }));

  // Transacción única atómica e idempotente
  return db.runTransaction(async transaction => {
    const [instSnap, partSnap, rewardSnap, teamSnap, historySnap, ...extraSnaps] =
      await Promise.all([
        transaction.get(instRef),
        transaction.get(partRef),
        transaction.get(rewardRef),
        transaction.get(teamRef),
        transaction.get(rewardHistoryRef),
        ...ledgerItems.flatMap(item => [
          transaction.get(item.ledgerRef),
          transaction.get(item.userRef)
        ])
      ]);

    if (!instSnap.exists || !partSnap.exists) {
      throw new AppError('not-found', 'No se encontró el resultado de auditoría.');
    }
    if (!teamSnap.exists) {
      throw new AppError('not-found', 'No se encontró el Team auditado.');
    }

    const inst = instSnap.data() ?? {};
    const part = partSnap.data() ?? {};

    if (rewardSnap.exists && part.status === 'scored') {
      return {
        success: true,
        alreadyRewarded: true,
        xpDelta: 0
      };
    }

    if (inst.status !== 'open') {
      throw new AppError('failed-precondition', 'La instancia ya no admite puntuaciones.');
    }

    let rewardCalc;
    try {
      rewardCalc = resolveCompetitiveAuditReward({
        status: String(part.status ?? ''),
        audit_decision: part.audit_decision as string | null | undefined,
        audited_response: part.audited_response as string | null | undefined,
        resolution: part.resolution as string | null | undefined
      });
    } catch (error) {
      throw new AppError(
        'failed-precondition',
        error instanceof Error ? error.message : 'El resultado aún no está listo para puntuar.'
      );
    }

    const now = Timestamp.now();
    const { xpDelta, result } = rewardCalc;

    if (!historySnap.exists) {
      transaction.set(rewardHistoryRef, {
        id: rewardHistoryRef.id,
        instance_id: instanceId,
        course_id: part.course_id,
        audited_team_id: part.audited_team_id,
        auditor_team_id: part.auditor_team_id,
        action: 'reward_recorded',
        from_status: part.status,
        to_status: 'scored',
        actor_id: actorUid,
        details: result,
        evidence: '',
        xp_delta: xpDelta,
        created_at: now
      });
    }

    if (part.status !== 'scored') {
      transaction.update(partRef, {
        status: 'scored',
        score_xp: xpDelta,
        reward_event_id: 'final',
        updated_by: actorUid,
        updated_at: now,
        last_event_id: rewardHistoryRef.id
      });
    }

    if (!rewardSnap.exists) {
      const currentTeamXp = Number(teamSnap.data()?.total_xp ?? 0);
      transaction.set(rewardRef, {
        id: 'final',
        instance_id: instanceId,
        course_id: inst.course_id,
        audited_team_id: part.audited_team_id,
        auditor_team_id: part.auditor_team_id,
        eligible_user_ids: frozenMembers,
        xp_delta: xpDelta,
        result,
        actor_id: actorUid,
        created_at: now
      });
      transaction.update(instRef, {
        scored_count: Number(inst.scored_count ?? 0) + 1,
        last_scored_team_id: auditedTeamId,
        updated_at: now
      });
      transaction.update(teamRef, {
        total_xp: currentTeamXp + xpDelta,
        last_gaming_reward_instance_id: instanceId,
        last_gaming_reward_participant_id: auditedTeamId,
        updated_at: now
      });
    }

    ledgerItems.forEach((item, index) => {
      const ledgerSnap = extraSnaps[index * 2];
      const userSnap = extraSnaps[index * 2 + 1];
      if (!ledgerSnap.exists) {
        transaction.set(item.ledgerRef, {
          student_id: item.studentId,
          course_id: inst.course_id,
          delta: xpDelta,
          source_type: 'gaming_audit',
          source_id: `${instanceId}/${auditedTeamId}`,
          actor_id: actorUid,
          instance_id: instanceId,
          participant_id: auditedTeamId,
          created_at: now
        });
        if (userSnap.exists) {
          transaction.update(item.userRef, {
            xp_total: FieldValue.increment(xpDelta),
            last_course_xp_event_id: item.ledgerId,
            updated_at: now
          });
        }
      }
    });

    return {
      success: true,
      alreadyRewarded: false,
      xpDelta,
      result,
      rewardedMembersCount: ledgerItems.length
    };
  });
}

export const manageGamingPlugins = onCall(async request => {
  const parsed = manageGamingPluginsSchema.safeParse(request.data);
  if (!parsed.success) {
    throw zodErrorToHttpsError(parsed.error);
  }

  try {
    const data = parsed.data;
    switch (data.action) {
      case 'setCatalogEnabled': {
        const caller = await requireRole(request, ['admin']);
        return await handleSetCatalogEnabled(data.pluginId, data.isEnabled, caller.uid);
      }
      case 'setCoursePluginEnabled': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleSetCoursePluginEnabled(
          data.courseId,
          data.pluginId,
          data.isEnabled,
          caller.uid,
          caller.role
        );
      }
      case 'createInstance': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleCreateInstance(
          data.courseId,
          data.pluginId,
          data.draft,
          caller.uid,
          caller.role
        );
      }
      case 'updateDraft': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleUpdateDraft(data.instanceId, data.draft, caller.uid, caller.role);
      }
      case 'transitionInstance': {
        const caller = await requireRole(request, ['admin', 'docente']);
        return await handleTransitionInstance(
          data.instanceId,
          data.nextStatus,
          caller.uid,
          caller.role
        );
      }
      case 'submitWork': {
        const actorUid = requireAuth(request);
        return await handleParticipantTransition({
          instanceId: data.instanceId,
          teamId: data.teamId,
          actorUid,
          roleConstraint: 'audited',
          actionName: 'submitted',
          allowedStatuses: ['awaiting_submission'],
          nextStatus: 'submitted',
          changes: {
            submission_text: data.text,
            submission_evidence: data.evidence,
            submission_by: actorUid
          },
          details: data.text,
          evidence: data.evidence
        });
      }
      case 'acceptSubmission': {
        const actorUid = requireAuth(request);
        return await handleParticipantTransition({
          instanceId: data.instanceId,
          teamId: data.teamId,
          actorUid,
          roleConstraint: 'auditor',
          actionName: 'accepted',
          allowedStatuses: ['submitted'],
          nextStatus: 'accepted',
          changes: {
            audit_decision: 'accepted',
            audit_by: actorUid
          },
          details: 'El Team auditor acepta la entrega.',
          evidence: ''
        });
      }
      case 'objectSubmission': {
        const actorUid = requireAuth(request);
        return await handleParticipantTransition({
          instanceId: data.instanceId,
          teamId: data.teamId,
          actorUid,
          roleConstraint: 'auditor',
          actionName: 'objected',
          allowedStatuses: ['submitted'],
          nextStatus: 'objected',
          changes: {
            audit_decision: 'objected',
            objection_reason: data.reason,
            objection_evidence: data.evidence,
            audit_by: actorUid
          },
          details: data.reason,
          evidence: data.evidence
        });
      }
      case 'respondToObjection': {
        const actorUid = requireAuth(request);
        if (
          data.decision === 'disputed' &&
          (data.response.length < 3 || data.evidence.length < 3)
        ) {
          throw new AppError(
            'invalid-argument',
            'Para disputar, explica el desacuerdo y adjunta evidencia concreta.'
          );
        }
        const nextStatus = data.decision === 'accepted' ? 'objection_accepted' : 'disputed';
        return await handleParticipantTransition({
          instanceId: data.instanceId,
          teamId: data.teamId,
          actorUid,
          roleConstraint: 'audited',
          actionName: nextStatus,
          allowedStatuses: ['objected'],
          nextStatus,
          changes: {
            audited_response: data.decision,
            response_text: data.response,
            response_evidence: data.evidence,
            response_by: actorUid
          },
          details: data.response || 'El Team auditado acepta la objeción.',
          evidence: data.evidence
        });
      }
      case 'resolveObjection': {
        const caller = await requireRole(request, ['admin', 'docente']);
        const actionName = data.resolution === 'founded' ? 'resolved_founded' : 'resolved_unfounded';
        return await handleParticipantTransition({
          instanceId: data.instanceId,
          teamId: data.teamId,
          actorUid: caller.uid,
          roleConstraint: 'teacher',
          callerRole: caller.role,
          actionName,
          allowedStatuses: ['disputed'],
          nextStatus: 'resolved',
          changes: {
            resolution: data.resolution,
            resolution_note: data.note,
            resolved_by: caller.uid
          },
          details: data.note,
          evidence: ''
        });
      }
      case 'recordReward': {
        const actorUid = requireAuth(request);
        return await handleRecordReward(data.instanceId, data.auditedTeamId, actorUid);
      }
    }
  } catch (error) {
    throw toHttpsError(error);
  }
});

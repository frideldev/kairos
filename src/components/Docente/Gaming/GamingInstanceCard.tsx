import { Gamepad2, Rocket, Scale, ShieldCheck } from 'lucide-react';
import type {
  GamingAuditEvent,
  GamingAuditParticipant,
  GamingPluginInstance,
  GamingPluginInstanceEvent,
} from '../../../types/gaming-plugin.types';
import type { Syndicate } from '../../../types/syndicate.types';

const EVENT_LABELS: Record<GamingPluginInstanceEvent['action'], string> = {
  created: 'Instancia creada',
  configuration_updated: 'Configuración actualizada',
  opened: 'Instancia abierta',
  review_started: 'Revisión iniciada',
  objected: 'Resultado objetado',
  resolved: 'Decisión resuelta',
  closed: 'Instancia cerrada',
  cancelled: 'Instancia cancelada',
};

const PARTICIPANT_STATUS_LABELS: Record<GamingAuditParticipant['status'], string> = {
  awaiting_submission: 'Pendiente de entrega',
  submitted: 'Entregada · pendiente de auditoría',
  accepted: 'Aceptada · pendiente de puntuación',
  objected: 'Objetada · pendiente de respuesta',
  objection_accepted: 'Objeción aceptada · pendiente de puntuación',
  disputed: 'Disputada · requiere resolución docente',
  resolved: 'Resuelta · pendiente de puntuación',
  scored: 'Puntuada',
};

const AUDIT_EVENT_LABELS: Record<GamingAuditEvent['action'], string> = {
  submitted: 'Entrega registrada',
  accepted: 'Auditoría aceptada',
  objected: 'Se presentó una objeción',
  objection_accepted: 'Objeción aceptada',
  disputed: 'Objeción disputada',
  resolved_founded: 'Objeción fundada por el docente',
  resolved_unfounded: 'Objeción no fundada por el docente',
  reward_recorded: 'Recompensa registrada',
};

const STATUS_LABELS: Record<GamingPluginInstance['status'], string> = {
  draft: 'Borrador',
  open: 'Abierta',
  in_review: 'En revisión',
  objected: 'Objetada',
  resolved: 'Resuelta',
  closed: 'Cerrada',
  cancelled: 'Cancelada',
};

interface GamingInstanceCardProps {
  instance: GamingPluginInstance;
  teams: Syndicate[];
  participants: GamingAuditParticipant[];
  history: GamingPluginInstanceEvent[];
  participantHistoryByKey: Record<string, GamingAuditEvent[]>;
  resolutionNotes: Record<string, string>;
  setResolutionNotes: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  processingId: string | null;
  onStartEditing: (instance: GamingPluginInstance) => void;
  onChangeStatus: (
    instance: GamingPluginInstance,
    nextStatus: GamingPluginInstance['status']
  ) => void;
  onResolveObjection: (
    instanceId: string,
    participant: GamingAuditParticipant,
    resolution: 'founded' | 'unfounded'
  ) => void;
  onRecordReward: (instanceId: string, participantId: string) => void;
}

export function GamingInstanceCard({
  instance,
  teams,
  participants,
  history,
  participantHistoryByKey,
  resolutionNotes,
  setResolutionNotes,
  processingId,
  onStartEditing,
  onChangeStatus,
  onResolveObjection,
  onRecordReward,
}: GamingInstanceCardProps) {
  return (
    <article className="rounded-lg border border-gray-200 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <Gamepad2 className="mt-1 h-5 w-5 text-indigo-600" />
          <div>
            <h3 className="font-semibold text-gray-900">{instance.display_name}</h3>
            <p className="text-sm text-gray-600">
              {instance.plugin_snapshot.name} · v{instance.plugin_snapshot.version} · esquema{' '}
              {instance.schema_version}
            </p>
            <p className="mt-2 whitespace-pre-wrap text-sm text-gray-800">{instance.mission}</p>
            {instance.instructions && (
              <p className="mt-2 whitespace-pre-wrap text-sm text-gray-600">
                {instance.instructions}
              </p>
            )}
            {instance.acceptance_criteria && (
              <p className="mt-2 text-sm text-gray-600">
                <strong>Criterios:</strong> {instance.acceptance_criteria}
              </p>
            )}
          </div>
        </div>
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-700">
          {STATUS_LABELS[instance.status]}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {instance.status === 'draft' && (
          <>
            <button
              type="button"
              onClick={() => onStartEditing(instance)}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
            >
              Editar borrador
            </button>
            <button
              type="button"
              disabled={
                processingId === instance.id ||
                (instance.plugin_id === 'competitive-audit' &&
                  instance.team_assignments.length === 0)
              }
              onClick={() => onChangeStatus(instance, 'open')}
              className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-3 py-1.5 text-sm text-white hover:bg-green-700 disabled:opacity-50"
            >
              <Rocket className="h-4 w-4" />{' '}
              {instance.plugin_id === 'competitive-audit' ? 'Abrir auditoría' : 'Abrir instancia'}
            </button>
            <button
              type="button"
              disabled={processingId === instance.id}
              onClick={() => onChangeStatus(instance, 'cancelled')}
              className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              Cancelar
            </button>
          </>
        )}
        {instance.status === 'open' && instance.plugin_id !== 'competitive-audit' && (
          <>
            <button
              type="button"
              disabled={processingId === instance.id}
              onClick={() => onChangeStatus(instance, 'in_review')}
              className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
            >
              Iniciar revisión
            </button>
            <button
              type="button"
              disabled={processingId === instance.id}
              onClick={() => onChangeStatus(instance, 'cancelled')}
              className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              Cancelar instancia
            </button>
          </>
        )}
        {instance.status === 'in_review' && (
          <>
            <button
              type="button"
              disabled={processingId === instance.id}
              onClick={() => onChangeStatus(instance, 'objected')}
              className="rounded-lg border border-amber-300 px-3 py-1.5 text-sm text-amber-800 hover:bg-amber-50 disabled:opacity-50"
            >
              Marcar objetada
            </button>
            <button
              type="button"
              disabled={processingId === instance.id}
              onClick={() => onChangeStatus(instance, 'resolved')}
              className="rounded-lg bg-green-600 px-3 py-1.5 text-sm text-white hover:bg-green-700 disabled:opacity-50"
            >
              Resolver
            </button>
            <button
              type="button"
              disabled={processingId === instance.id}
              onClick={() => onChangeStatus(instance, 'cancelled')}
              className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              Cancelar instancia
            </button>
          </>
        )}
        {instance.status === 'objected' && (
          <>
            <button
              type="button"
              disabled={processingId === instance.id}
              onClick={() => onChangeStatus(instance, 'resolved')}
              className="rounded-lg bg-green-600 px-3 py-1.5 text-sm text-white hover:bg-green-700 disabled:opacity-50"
            >
              Resolver
            </button>
            <button
              type="button"
              disabled={processingId === instance.id}
              onClick={() => onChangeStatus(instance, 'cancelled')}
              className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              Cancelar instancia
            </button>
          </>
        )}
        {instance.status === 'resolved' && (
          <button
            type="button"
            disabled={processingId === instance.id}
            onClick={() => onChangeStatus(instance, 'closed')}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            Cerrar instancia
          </button>
        )}
      </div>

      {instance.plugin_id === 'competitive-audit' && instance.status === 'open' && (
        <section className="mt-5 space-y-3 border-t border-gray-100 pt-4">
          <h4 className="font-semibold text-gray-900">Seguimiento de auditorías</h4>
          {participants.map((participant) => {
            const auditedTeam = teams.find((t) => t.id === participant.audited_team_id);
            const auditorTeam = teams.find((t) => t.id === participant.auditor_team_id);
            const canScore = ['accepted', 'objection_accepted', 'resolved'].includes(
              participant.status
            );
            return (
              <article
                key={participant.id}
                className="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-gray-900">
                    {auditedTeam?.name ?? participant.audited_team_id}
                    <span className="mx-2 text-gray-400">→</span>
                    <span className="text-sm text-gray-600">
                      Audita {auditorTeam?.name ?? participant.auditor_team_id}
                    </span>
                  </p>
                  <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-indigo-700">
                    {PARTICIPANT_STATUS_LABELS[participant.status]}
                  </span>
                </div>
                {participant.submission_text && (
                  <div className="rounded bg-white p-3 text-sm">
                    <p>
                      <strong>Entrega:</strong> {participant.submission_text}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-gray-600">
                      <strong>Evidencia:</strong> {participant.submission_evidence}
                    </p>
                  </div>
                )}
                {participant.objection_reason && (
                  <div className="rounded border border-amber-200 bg-amber-50 p-3 text-sm">
                    <p>
                      <strong>Objeción:</strong> {participant.objection_reason}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-amber-900">
                      <strong>Evidencia:</strong> {participant.objection_evidence}
                    </p>
                  </div>
                )}
                {participant.response_text && (
                  <div className="rounded bg-white p-3 text-sm">
                    <p>
                      <strong>Respuesta del auditado:</strong> {participant.response_text}
                    </p>
                    {participant.response_evidence && (
                      <p className="mt-1 whitespace-pre-wrap text-gray-600">
                        <strong>Evidencia:</strong> {participant.response_evidence}
                      </p>
                    )}
                  </div>
                )}
                {participant.status === 'disputed' && (
                  <div className="space-y-2 rounded border border-indigo-200 bg-white p-3">
                    <label className="block text-sm font-medium text-gray-700">
                      Motivo de resolución docente
                      <textarea
                        minLength={3}
                        maxLength={2000}
                        value={resolutionNotes[participant.id] ?? ''}
                        onChange={(event) =>
                          setResolutionNotes((current) => ({
                            ...current,
                            [participant.id]: event.target.value,
                          }))
                        }
                        rows={2}
                        className="mt-1 block w-full rounded border border-gray-300 px-3 py-2"
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={processingId === participant.id}
                        onClick={() => onResolveObjection(instance.id, participant, 'founded')}
                        className="rounded bg-amber-600 px-3 py-1.5 text-sm text-white disabled:opacity-50"
                      >
                        Objeción fundada · +150 XP
                      </button>
                      <button
                        type="button"
                        disabled={processingId === participant.id}
                        onClick={() => onResolveObjection(instance.id, participant, 'unfounded')}
                        className="rounded bg-green-600 px-3 py-1.5 text-sm text-white disabled:opacity-50"
                      >
                        Objeción no fundada · +300 XP
                      </button>
                    </div>
                  </div>
                )}
                {canScore && (
                  <button
                    type="button"
                    disabled={processingId === participant.id}
                    onClick={() => onRecordReward(instance.id, participant.id)}
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <Scale className="h-4 w-4" />
                    Registrar +
                    {participant.status === 'accepted' ||
                    (participant.status === 'resolved' && participant.resolution === 'unfounded')
                      ? 300
                      : 150}{' '}
                    XP
                  </button>
                )}
                {participant.status === 'scored' && (
                  <p className="inline-flex items-center gap-2 text-sm font-medium text-green-700">
                    <ShieldCheck className="h-4 w-4" />
                    +{participant.score_xp} XP para el Team y{' '}
                    {participant.frozen_audited_member_ids.length} integrantes elegibles.
                  </p>
                )}
                <details className="border-t border-gray-200 pt-3">
                  <summary className="cursor-pointer text-sm font-medium text-gray-700">
                    Historial ({participantHistoryByKey[`${instance.id}:${participant.id}`]?.length ?? 0})
                  </summary>
                  <ol className="mt-3 space-y-2">
                    {(participantHistoryByKey[`${instance.id}:${participant.id}`] ?? []).map(
                      (event) => (
                        <li key={event.id} className="border-l-2 border-indigo-200 pl-3 text-sm">
                          <p className="font-medium text-gray-800">
                            {AUDIT_EVENT_LABELS[event.action]}
                          </p>
                          {event.details && (
                            <p className="whitespace-pre-wrap text-gray-600">{event.details}</p>
                          )}
                          {event.evidence && (
                            <p className="whitespace-pre-wrap text-xs text-gray-500">
                              Evidencia: {event.evidence}
                            </p>
                          )}
                          <p className="text-xs text-gray-500">
                            {event.actor_id} · {event.created_at.toDate().toLocaleString()}
                          </p>
                        </li>
                      )
                    )}
                  </ol>
                </details>
              </article>
            );
          })}
          {instance.participant_count > 0 && instance.scored_count === instance.participant_count && (
            <button
              type="button"
              disabled={processingId === instance.id}
              onClick={() => onChangeStatus(instance, 'closed')}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-white disabled:opacity-50"
            >
              Cerrar instancia y fijar resultados
            </button>
          )}
        </section>
      )}

      <details className="mt-4 border-t border-gray-100 pt-3">
        <summary className="cursor-pointer text-sm font-medium text-gray-700">
          Historial de actividad ({history.length})
        </summary>
        <ol className="mt-3 space-y-2">
          {history.map((event) => (
            <li key={event.id} className="border-l-2 border-indigo-200 pl-3 text-sm">
              <p className="font-medium text-gray-800">{EVENT_LABELS[event.action]}</p>
              <p className="text-xs text-gray-500">
                {event.actor_id} · {event.created_at.toDate().toLocaleString()}
              </p>
              {event.action === 'configuration_updated' && (
                <p className="mt-1 text-xs text-gray-600">
                  Nombre: {event.display_name} · Estado: {STATUS_LABELS[event.to_status]}
                </p>
              )}
            </li>
          ))}
        </ol>
      </details>
    </article>
  );
}

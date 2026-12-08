import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Gamepad2, Plus, Rocket, Save, X, Scale, ShieldCheck } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { GAMING_PLUGIN_CATALOG } from '../../constants/gamingPlugins';
import { courseService } from '../../services/course.service';
import { gamingPluginService } from '../../services/gaming-plugin.service';
import { syndicateService } from '../../services/syndicate.service';
import { useAuth } from '../../hooks/useAuth';
import type { Course } from '../../types/course.types';
import type {
  CourseGamingPlugin,
  GamingPluginCatalogState,
  GamingAuditEvent,
  GamingAuditParticipant,
  GamingPluginInstance,
  GamingPluginInstanceDraft,
  GamingPluginInstanceEvent
} from '../../types/gaming-plugin.types';
import type { Syndicate } from '../../types/syndicate.types';

const EMPTY_DRAFT: GamingPluginInstanceDraft = {
  display_name: '',
  mission: '',
  instructions: '',
  acceptance_criteria: '',
  parameters: {},
  team_assignments: []
};

const EVENT_LABELS: Record<GamingPluginInstanceEvent['action'], string> = {
  created: 'Instancia creada',
  configuration_updated: 'Configuración actualizada',
  opened: 'Instancia abierta',
  review_started: 'Revisión iniciada',
  objected: 'Resultado objetado',
  resolved: 'Decisión resuelta',
  closed: 'Instancia cerrada',
  cancelled: 'Instancia cancelada'
};

const PARTICIPANT_STATUS_LABELS: Record<GamingAuditParticipant['status'], string> = {
  awaiting_submission: 'Pendiente de entrega',
  submitted: 'Entregada · pendiente de auditoría',
  accepted: 'Aceptada · pendiente de puntuación',
  objected: 'Objetada · pendiente de respuesta',
  objection_accepted: 'Objeción aceptada · pendiente de puntuación',
  disputed: 'Disputada · requiere resolución docente',
  resolved: 'Resuelta · pendiente de puntuación',
  scored: 'Puntuada'
};

const AUDIT_EVENT_LABELS: Record<GamingAuditEvent['action'], string> = {
  submitted: 'Entrega registrada',
  accepted: 'Auditoría aceptada',
  objected: 'Se presentó una objeción',
  objection_accepted: 'Objeción aceptada',
  disputed: 'Objeción disputada',
  resolved_founded: 'Objeción fundada por el docente',
  resolved_unfounded: 'Objeción no fundada por el docente',
  reward_recorded: 'Recompensa registrada'
};

const STATUS_LABELS: Record<GamingPluginInstance['status'], string> = {
  draft: 'Borrador',
  open: 'Abierta',
  in_review: 'En revisión',
  objected: 'Objetada',
  resolved: 'Resuelta',
  closed: 'Cerrada',
  cancelled: 'Cancelada'
};

export default function GamingCourse() {
  const { courseId } = useParams();
  const { userProfile } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [catalogStates, setCatalogStates] = useState<GamingPluginCatalogState[]>([]);
  const [coursePlugins, setCoursePlugins] = useState<CourseGamingPlugin[]>([]);
  const [instances, setInstances] = useState<GamingPluginInstance[]>([]);
  const [teams, setTeams] = useState<Syndicate[]>([]);
  const [participantsByInstance, setParticipantsByInstance] =
    useState<Record<string, GamingAuditParticipant[]>>({});
  const [participantHistoryByKey, setParticipantHistoryByKey] =
    useState<Record<string, GamingAuditEvent[]>>({});
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});
  const [historyByInstance, setHistoryByInstance] =
    useState<Record<string, GamingPluginInstanceEvent[]>>({});
  const [selectedPluginId, setSelectedPluginId] = useState('');
  const [draft, setDraft] = useState<GamingPluginInstanceDraft>(EMPTY_DRAFT);
  const [editingInstanceId, setEditingInstanceId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [processingId, setProcessingId] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!courseId) return;
    try {
      setLoading(true);
      setError('');
      const [courseData, globalPlugins, enabledCoursePlugins, courseInstances, courseTeams] =
        await Promise.all([
          courseService.getById(courseId),
          gamingPluginService.getCatalogStates(),
          gamingPluginService.getCoursePlugins(courseId),
          gamingPluginService.getInstances(courseId),
          syndicateService.getByCourseId(courseId)
        ]);
      const [eventEntries, participantEntries] = await Promise.all([
        Promise.all(courseInstances.map(async instance => [
          instance.id,
          await gamingPluginService.getHistory(instance.id)
        ] as const)),
        Promise.all(courseInstances.map(async instance => [
          instance.id,
          await gamingPluginService.getParticipants(instance.id)
        ] as const))
      ]);
      const auditEventEntries = await Promise.all(participantEntries.flatMap(([instanceId, rows]) =>
        rows.map(async participant => [
          `${instanceId}:${participant.id}`,
          await gamingPluginService.getParticipantHistory(instanceId, participant.id)
        ] as const)
      ));
      setCourse(courseData);
      setCatalogStates(globalPlugins);
      setCoursePlugins(enabledCoursePlugins);
      setInstances(courseInstances);
      setTeams(courseTeams);
      setHistoryByInstance(Object.fromEntries(eventEntries));
      setParticipantsByInstance(Object.fromEntries(participantEntries));
      setParticipantHistoryByKey(Object.fromEntries(auditEventEntries));
    } catch (loadError) {
      console.error('Error loading course Kairos Gaming:', loadError);
      setError('No se pudo cargar Kairos Gaming para este curso.');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const globallyAvailablePlugins = GAMING_PLUGIN_CATALOG.filter(plugin =>
    catalogStates.some(state => state.plugin_id === plugin.id && state.is_enabled)
  );
  const selectedCoursePluginIds = new Set(
    coursePlugins.filter(plugin => plugin.is_enabled).map(plugin => plugin.plugin_id)
  );
  const allowedPlugins = globallyAvailablePlugins.filter(plugin =>
    selectedCoursePluginIds.has(plugin.id)
  );
  const formPlugins = GAMING_PLUGIN_CATALOG.filter(plugin =>
    plugin.id === selectedPluginId || allowedPlugins.some(allowed => allowed.id === plugin.id)
  );

  const resetForm = () => {
    setDraft(EMPTY_DRAFT);
    setEditingInstanceId('');
    setError('');
  };

  const updateTeamAssignment = (
    index: number,
    field: 'audited_team_id' | 'auditor_team_id',
    value: string
  ) => {
    setDraft(current => ({
      ...current,
      team_assignments: current.team_assignments.map((assignment, assignmentIndex) =>
        assignmentIndex === index
          ? { ...assignment, [field]: value }
          : assignment
      )
    }));
  };

  const resolveObjection = async (
    instanceId: string,
    participant: GamingAuditParticipant,
    resolution: 'founded' | 'unfounded'
  ) => {
    if (!userProfile?.id) return;
    try {
      setProcessingId(participant.id);
      setError('');
      await gamingPluginService.resolveObjection(
        instanceId,
        participant.id,
        userProfile.id,
        resolution,
        resolutionNotes[participant.id] ?? ''
      );
      setResolutionNotes(current => ({ ...current, [participant.id]: '' }));
      await loadData();
    } catch (resolveError) {
      console.error('Error resolving competitive audit objection:', resolveError);
      setError(resolveError instanceof Error ? resolveError.message : 'No se pudo guardar la resolución.');
    } finally {
      setProcessingId('');
    }
  };

  const recordParticipantReward = async (instanceId: string, teamId: string) => {
    if (!userProfile?.id) return;
    try {
      setProcessingId(teamId);
      setError('');
      await gamingPluginService.recordReward(instanceId, teamId, userProfile.id);
      await loadData();
    } catch (rewardError) {
      console.error('Error recording competitive audit reward:', rewardError);
      setError(rewardError instanceof Error ? rewardError.message : 'No se pudo registrar la puntuación.');
    } finally {
      setProcessingId('');
    }
  };

  const toggleCoursePlugin = async (pluginId: string, enabled: boolean) => {
    if (!courseId || !userProfile?.id) return;
    try {
      setProcessingId(pluginId);
      setError('');
      await gamingPluginService.setCoursePluginEnabled(courseId, pluginId, enabled, userProfile.id);
      await loadData();
    } catch (toggleError) {
      console.error('Error changing course plugin availability:', toggleError);
      setError(toggleError instanceof Error ? toggleError.message : 'No se pudo guardar el plugin.');
    } finally {
      setProcessingId('');
    }
  };

  const saveDraft = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!courseId || !userProfile?.id || !selectedPluginId) {
      setError('Selecciona un plugin disponible y verifica tu sesión.');
      return;
    }
    try {
      setSaving(true);
      setError('');
      if (editingInstanceId) {
        await gamingPluginService.updateDraft(editingInstanceId, draft, userProfile.id);
      } else {
        await gamingPluginService.createInstance(courseId, selectedPluginId, draft, userProfile.id);
      }
      resetForm();
      await loadData();
    } catch (saveError) {
      console.error('Error saving Gaming plugin instance:', saveError);
      setError(saveError instanceof Error ? saveError.message : 'No se pudo guardar la instancia.');
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (
    instance: GamingPluginInstance,
    nextStatus: GamingPluginInstance['status']
  ) => {
    if (!userProfile?.id) {
      setError('No se pudo identificar al docente autenticado.');
      return;
    }
    try {
      setProcessingId(instance.id);
      setError('');
      await gamingPluginService.transitionInstance(instance.id, nextStatus, userProfile.id);
      await loadData();
    } catch (transitionError) {
      console.error('Error changing Gaming instance state:', transitionError);
      setError(transitionError instanceof Error ? transitionError.message : 'No se pudo cambiar el estado.');
    } finally {
      setProcessingId('');
    }
  };

  const startEditing = (instance: GamingPluginInstance) => {
    setEditingInstanceId(instance.id);
    setSelectedPluginId(instance.plugin_id);
    setDraft({
      display_name: instance.display_name,
      mission: instance.mission,
      instructions: instance.instructions,
      acceptance_criteria: instance.acceptance_criteria,
      parameters: instance.parameters,
      team_assignments: instance.team_assignments
    });
    setError('');
  };

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-primary-500" />
      </div>
    );
  }

  if (!course) {
    return <p className="py-12 text-center text-gray-600">No se encontró el curso.</p>;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold text-gray-900">Kairos Gaming</h1>
        <p className="mt-2 text-gray-600">Plugins e instancias de {course.name}.</p>
      </header>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}

      <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Plugins permitidos en el curso</h2>
          <p className="mt-1 text-sm text-gray-600">
            Solo aparecen plugins habilitados por Administración. Las instancias existentes conservan su esquema y configuración.
          </p>
        </div>
        {globallyAvailablePlugins.length === 0 ? (
          <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-600">
            Administración aún no habilitó plugins para docentes.
          </p>
        ) : (
          <div className="divide-y divide-gray-100">
            {globallyAvailablePlugins.map(plugin => {
              const isEnabled = selectedCoursePluginIds.has(plugin.id);
              const savingPlugin = processingId === plugin.id;
              return (
                <label key={plugin.id} className="flex cursor-pointer items-start gap-3 py-4">
                  <input
                    type="checkbox"
                    checked={isEnabled}
                    disabled={savingPlugin}
                    onChange={event => void toggleCoursePlugin(plugin.id, event.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-gray-300 text-primary-600"
                  />
                  <span className="flex-1">
                    <span className="block font-medium text-gray-900">{plugin.name}</span>
                    <span className="mt-1 block text-sm text-gray-600">{plugin.description}</span>
                    {savingPlugin && <span className="mt-1 block text-xs text-gray-500">Guardando…</span>}
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Instancias</h2>
            <p className="mt-1 text-sm text-gray-600">
              Cada instancia guarda una copia versionada de su plugin y un historial inmutable de cambios.
            </p>
          </div>
          <button
            type="button"
            disabled={allowedPlugins.length === 0}
            onClick={() => {
              resetForm();
              setSelectedPluginId(allowedPlugins[0]?.id ?? '');
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-white hover:bg-primary-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Nueva instancia
          </button>
        </div>

        {allowedPlugins.length === 0 && (
          <p className="mb-5 rounded-lg bg-gray-50 p-4 text-sm text-gray-600">
            Habilita al menos un plugin en este curso para crear instancias.
          </p>
        )}

        {(allowedPlugins.length > 0 || editingInstanceId) && selectedPluginId && (
          <form onSubmit={event => void saveDraft(event)} className="mb-6 space-y-4 rounded-lg border border-primary-200 bg-primary-50/50 p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-gray-900">
                  {editingInstanceId ? 'Editar borrador' : 'Crear borrador de plugin'}
                </h3>
                <p className="text-sm text-gray-600">
                  El esquema del catálogo valida toda configuración antes de guardarla.
                </p>
              </div>
              <button type="button" onClick={resetForm} aria-label="Cerrar formulario" className="rounded p-1 text-gray-500 hover:bg-gray-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <label className="block text-sm font-medium text-gray-700">
              Plugin
              <select
                required
                disabled={Boolean(editingInstanceId)}
                value={selectedPluginId}
                onChange={event => setSelectedPluginId(event.target.value)}
                className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
              >
                {formPlugins.map(plugin => (
                  <option key={plugin.id} value={plugin.id}>{plugin.name}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium text-gray-700">
              Nombre visible
              <input required minLength={2} maxLength={80} value={draft.display_name} onChange={event => setDraft(value => ({ ...value, display_name: event.target.value }))} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2" />
            </label>
            <label className="block text-sm font-medium text-gray-700">
              Misión
              <textarea required minLength={2} maxLength={1000} value={draft.mission} onChange={event => setDraft(value => ({ ...value, mission: event.target.value }))} rows={3} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2" />
            </label>
            <label className="block text-sm font-medium text-gray-700">
              Instrucciones
              <textarea maxLength={5000} value={draft.instructions} onChange={event => setDraft(value => ({ ...value, instructions: event.target.value }))} rows={3} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2" />
            </label>
            <label className="block text-sm font-medium text-gray-700">
              Criterios de aceptación
              <textarea maxLength={3000} value={draft.acceptance_criteria} onChange={event => setDraft(value => ({ ...value, acceptance_criteria: event.target.value }))} rows={3} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2" />
            </label>
            {selectedPluginId === 'competitive-audit' && (
              <fieldset className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <legend className="font-semibold text-gray-900">Asignación de Teams</legend>
                    <p className="mt-1 text-xs text-gray-600">
                      Cada Team auditado recibe exactamente un Team auditor. Los integrantes se congelan al abrir.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={teams.length < 2}
                    onClick={() => setDraft(current => ({
                      ...current,
                      team_assignments: [
                        ...current.team_assignments,
                        { audited_team_id: '', auditor_team_id: '' }
                      ]
                    }))}
                    className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 disabled:opacity-50"
                  >
                    Añadir asignación
                  </button>
                </div>
                {teams.length < 2 && (
                  <p className="text-sm text-amber-700">Se necesitan al menos dos Teams activos en el curso.</p>
                )}
                {draft.team_assignments.map((assignment, index) => (
                  <div key={`${index}-${assignment.audited_team_id}`} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                    <label className="text-sm font-medium text-gray-700">
                      Team auditado
                      <select
                        required
                        value={assignment.audited_team_id}
                        onChange={event => updateTeamAssignment(index, 'audited_team_id', event.target.value)}
                        className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
                      >
                        <option value="">Selecciona un Team</option>
                        {teams.map(team => (
                          <option key={team.id} value={team.id}>{team.name}</option>
                        ))}
                      </select>
                    </label>
                    <label className="text-sm font-medium text-gray-700">
                      Team auditor
                      <select
                        required
                        value={assignment.auditor_team_id}
                        onChange={event => updateTeamAssignment(index, 'auditor_team_id', event.target.value)}
                        className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
                      >
                        <option value="">Selecciona un Team</option>
                        {teams.filter(team => team.id !== assignment.audited_team_id).map(team => (
                          <option key={team.id} value={team.id}>{team.name}</option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={() => setDraft(current => ({
                        ...current,
                        team_assignments: current.team_assignments.filter((_, itemIndex) => itemIndex !== index)
                      }))}
                      aria-label="Eliminar asignación"
                      className="self-end rounded-lg border border-red-200 p-2 text-red-700 hover:bg-red-50"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </fieldset>
            )}
            <p className="text-xs text-gray-500">
              Parámetros de esquema: {GAMING_PLUGIN_CATALOG.find(plugin => plugin.id === selectedPluginId)?.parameterFields.length ?? 0}. Este plugin no admite parámetros adicionales todavía.
            </p>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 font-medium text-white hover:bg-primary-700 disabled:opacity-50">
              <Save className="h-4 w-4" />
              {saving ? 'Guardando…' : 'Guardar borrador'}
            </button>
          </form>
        )}

        <div className="space-y-4">
          {instances.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-500">Aún no hay instancias de Gaming en este curso.</p>
          ) : instances.map(instance => (
            <article key={instance.id} className="rounded-lg border border-gray-200 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Gamepad2 className="mt-1 h-5 w-5 text-indigo-600" />
                  <div>
                    <h3 className="font-semibold text-gray-900">{instance.display_name}</h3>
                    <p className="text-sm text-gray-600">{instance.plugin_snapshot.name} · v{instance.plugin_snapshot.version} · esquema {instance.schema_version}</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-gray-800">{instance.mission}</p>
                    {instance.instructions && <p className="mt-2 whitespace-pre-wrap text-sm text-gray-600">{instance.instructions}</p>}
                    {instance.acceptance_criteria && (
                      <p className="mt-2 text-sm text-gray-600"><strong>Criterios:</strong> {instance.acceptance_criteria}</p>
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
                    <button type="button" onClick={() => startEditing(instance)} className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">Editar borrador</button>
                    <button type="button" disabled={processingId === instance.id || (instance.plugin_id === 'competitive-audit' && instance.team_assignments.length === 0)} onClick={() => void changeStatus(instance, 'open')} className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-3 py-1.5 text-sm text-white hover:bg-green-700 disabled:opacity-50">
                      <Rocket className="h-4 w-4" /> {instance.plugin_id === 'competitive-audit' ? 'Abrir auditoría' : 'Abrir instancia'}
                    </button>
                    <button type="button" disabled={processingId === instance.id} onClick={() => void changeStatus(instance, 'cancelled')} className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50">Cancelar</button>
                  </>
                )}
                {instance.status === 'open' && instance.plugin_id !== 'competitive-audit' && (
                  <>
                    <button type="button" disabled={processingId === instance.id} onClick={() => void changeStatus(instance, 'in_review')} className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700 disabled:opacity-50">Iniciar revisión</button>
                    <button type="button" disabled={processingId === instance.id} onClick={() => void changeStatus(instance, 'cancelled')} className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50">Cancelar instancia</button>
                  </>
                )}
                {instance.status === 'in_review' && (
                  <>
                    <button type="button" disabled={processingId === instance.id} onClick={() => void changeStatus(instance, 'objected')} className="rounded-lg border border-amber-300 px-3 py-1.5 text-sm text-amber-800 hover:bg-amber-50 disabled:opacity-50">Marcar objetada</button>
                    <button type="button" disabled={processingId === instance.id} onClick={() => void changeStatus(instance, 'resolved')} className="rounded-lg bg-green-600 px-3 py-1.5 text-sm text-white hover:bg-green-700 disabled:opacity-50">Resolver</button>
                    <button type="button" disabled={processingId === instance.id} onClick={() => void changeStatus(instance, 'cancelled')} className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50">Cancelar instancia</button>
                  </>
                )}
                {instance.status === 'objected' && (
                  <>
                    <button type="button" disabled={processingId === instance.id} onClick={() => void changeStatus(instance, 'resolved')} className="rounded-lg bg-green-600 px-3 py-1.5 text-sm text-white hover:bg-green-700 disabled:opacity-50">Resolver</button>
                    <button type="button" disabled={processingId === instance.id} onClick={() => void changeStatus(instance, 'cancelled')} className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50">Cancelar instancia</button>
                  </>
                )}
                {instance.status === 'resolved' && (
                  <button type="button" disabled={processingId === instance.id} onClick={() => void changeStatus(instance, 'closed')} className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50">Cerrar instancia</button>
                )}
              </div>
              {instance.plugin_id === 'competitive-audit' && instance.status === 'open' && (
                <section className="mt-5 space-y-3 border-t border-gray-100 pt-4">
                  <h4 className="font-semibold text-gray-900">Seguimiento de auditorías</h4>
                  {(participantsByInstance[instance.id] ?? []).map(participant => {
                    const auditedTeam = teams.find(team => team.id === participant.audited_team_id);
                    const auditorTeam = teams.find(team => team.id === participant.auditor_team_id);
                    const canScore = ['accepted', 'objection_accepted', 'resolved'].includes(participant.status);
                    return (
                      <article key={participant.id} className="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-medium text-gray-900">
                            {auditedTeam?.name ?? participant.audited_team_id}
                            <span className="mx-2 text-gray-400">→</span>
                            <span className="text-sm text-gray-600">Audita {auditorTeam?.name ?? participant.auditor_team_id}</span>
                          </p>
                          <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-indigo-700">
                            {PARTICIPANT_STATUS_LABELS[participant.status]}
                          </span>
                        </div>
                        {participant.submission_text && (
                          <div className="rounded bg-white p-3 text-sm">
                            <p><strong>Entrega:</strong> {participant.submission_text}</p>
                            <p className="mt-1 whitespace-pre-wrap text-gray-600"><strong>Evidencia:</strong> {participant.submission_evidence}</p>
                          </div>
                        )}
                        {participant.objection_reason && (
                          <div className="rounded border border-amber-200 bg-amber-50 p-3 text-sm">
                            <p><strong>Objeción:</strong> {participant.objection_reason}</p>
                            <p className="mt-1 whitespace-pre-wrap text-amber-900"><strong>Evidencia:</strong> {participant.objection_evidence}</p>
                          </div>
                        )}
                        {participant.response_text && (
                          <div className="rounded bg-white p-3 text-sm">
                            <p><strong>Respuesta del auditado:</strong> {participant.response_text}</p>
                            {participant.response_evidence && <p className="mt-1 whitespace-pre-wrap text-gray-600"><strong>Evidencia:</strong> {participant.response_evidence}</p>}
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
                                onChange={event => setResolutionNotes(current => ({
                                  ...current,
                                  [participant.id]: event.target.value
                                }))}
                                rows={2}
                                className="mt-1 block w-full rounded border border-gray-300 px-3 py-2"
                              />
                            </label>
                            <div className="flex flex-wrap gap-2">
                              <button type="button" disabled={processingId === participant.id} onClick={() => void resolveObjection(instance.id, participant, 'founded')} className="rounded bg-amber-600 px-3 py-1.5 text-sm text-white disabled:opacity-50">Objeción fundada · +150 XP</button>
                              <button type="button" disabled={processingId === participant.id} onClick={() => void resolveObjection(instance.id, participant, 'unfounded')} className="rounded bg-green-600 px-3 py-1.5 text-sm text-white disabled:opacity-50">Objeción no fundada · +300 XP</button>
                            </div>
                          </div>
                        )}
                        {canScore && (
                          <button
                            type="button"
                            disabled={processingId === participant.id}
                            onClick={() => void recordParticipantReward(instance.id, participant.id)}
                            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                          >
                            <Scale className="h-4 w-4" />
                            Registrar +{participant.status === 'accepted' ||
                              (participant.status === 'resolved' && participant.resolution === 'unfounded')
                              ? 300
                              : 150} XP
                          </button>
                        )}
                        {participant.status === 'scored' && (
                          <p className="inline-flex items-center gap-2 text-sm font-medium text-green-700">
                            <ShieldCheck className="h-4 w-4" />
                            +{participant.score_xp} XP para el Team y {participant.frozen_audited_member_ids.length} integrantes elegibles.
                          </p>
                        )}
                        <details className="border-t border-gray-200 pt-3">
                          <summary className="cursor-pointer text-sm font-medium text-gray-700">
                            Historial ({participantHistoryByKey[`${instance.id}:${participant.id}`]?.length ?? 0})
                          </summary>
                          <ol className="mt-3 space-y-2">
                            {(participantHistoryByKey[`${instance.id}:${participant.id}`] ?? []).map(event => (
                              <li key={event.id} className="border-l-2 border-indigo-200 pl-3 text-sm">
                                <p className="font-medium text-gray-800">{AUDIT_EVENT_LABELS[event.action]}</p>
                                {event.details && <p className="whitespace-pre-wrap text-gray-600">{event.details}</p>}
                                {event.evidence && <p className="whitespace-pre-wrap text-xs text-gray-500">Evidencia: {event.evidence}</p>}
                                <p className="text-xs text-gray-500">{event.actor_id} · {event.created_at.toDate().toLocaleString()}</p>
                              </li>
                            ))}
                          </ol>
                        </details>
                      </article>
                    );
                  })}
                  {instance.participant_count > 0 && instance.scored_count === instance.participant_count && (
                    <button
                      type="button"
                      disabled={processingId === instance.id}
                      onClick={() => void changeStatus(instance, 'closed')}
                      className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-white disabled:opacity-50"
                    >
                      Cerrar instancia y fijar resultados
                    </button>
                  )}
                </section>
              )}
              <details className="mt-4 border-t border-gray-100 pt-3">
                <summary className="cursor-pointer text-sm font-medium text-gray-700">Historial de actividad ({historyByInstance[instance.id]?.length ?? 0})</summary>
                <ol className="mt-3 space-y-2">
                  {(historyByInstance[instance.id] ?? []).map(event => (
                    <li key={event.id} className="border-l-2 border-indigo-200 pl-3 text-sm">
                      <p className="font-medium text-gray-800">{EVENT_LABELS[event.action]}</p>
                      <p className="text-xs text-gray-500">{event.actor_id} · {event.created_at.toDate().toLocaleString()}</p>
                      {event.action === 'configuration_updated' && (
                        <p className="mt-1 text-xs text-gray-600">Nombre: {event.display_name} · Estado: {STATUS_LABELS[event.to_status]}</p>
                      )}
                    </li>
                  ))}
                </ol>
              </details>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

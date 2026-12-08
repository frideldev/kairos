import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Plus } from 'lucide-react';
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
import { GamingDraftForm } from '../../components/Docente/Gaming/GamingDraftForm';
import { GamingInstanceCard } from '../../components/Docente/Gaming/GamingInstanceCard';

const EMPTY_DRAFT: GamingPluginInstanceDraft = {
  display_name: '',
  mission: '',
  instructions: '',
  acceptance_criteria: '',
  parameters: {},
  team_assignments: []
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
          <GamingDraftForm
            editingInstanceId={editingInstanceId}
            selectedPluginId={selectedPluginId}
            setSelectedPluginId={setSelectedPluginId}
            formPlugins={formPlugins}
            draft={draft}
            setDraft={setDraft}
            teams={teams}
            saving={saving}
            onUpdateTeamAssignment={updateTeamAssignment}
            onSubmit={event => void saveDraft(event)}
            onClose={resetForm}
          />
        )}

        <div className="space-y-4">
          {instances.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-500">Aún no hay instancias de Gaming en este curso.</p>
          ) : instances.map(instance => (
            <GamingInstanceCard
              key={instance.id}
              instance={instance}
              teams={teams}
              participants={participantsByInstance[instance.id] ?? []}
              history={historyByInstance[instance.id] ?? []}
              participantHistoryByKey={participantHistoryByKey}
              resolutionNotes={resolutionNotes}
              setResolutionNotes={setResolutionNotes}
              processingId={processingId}
              onStartEditing={startEditing}
              onChangeStatus={(inst, nextStatus) => void changeStatus(inst, nextStatus)}
              onResolveObjection={(instId, part, res) => void resolveObjection(instId, part, res)}
              onRecordReward={(instId, partId) => void recordParticipantReward(instId, partId)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

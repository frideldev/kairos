import type { FormEvent } from 'react';
import { Save, X } from 'lucide-react';
import { GAMING_PLUGIN_CATALOG } from '../../../constants/gamingPlugins';
import type { GamingPluginInstanceDraft } from '../../../types/gaming-plugin.types';
import type { Syndicate } from '../../../types/syndicate.types';

interface GamingDraftFormProps {
  editingInstanceId: string | null;
  selectedPluginId: string;
  setSelectedPluginId: (id: string) => void;
  formPlugins: readonly { id: string; name: string }[];
  draft: GamingPluginInstanceDraft;
  setDraft: React.Dispatch<React.SetStateAction<GamingPluginInstanceDraft>>;
  teams: Syndicate[];
  saving: boolean;
  onUpdateTeamAssignment: (
    index: number,
    field: 'audited_team_id' | 'auditor_team_id',
    value: string
  ) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}

export function GamingDraftForm({
  editingInstanceId,
  selectedPluginId,
  setSelectedPluginId,
  formPlugins,
  draft,
  setDraft,
  teams,
  saving,
  onUpdateTeamAssignment,
  onSubmit,
  onClose,
}: GamingDraftFormProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="mb-6 space-y-4 rounded-lg border border-primary-200 bg-primary-50/50 p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-gray-900">
            {editingInstanceId ? 'Editar borrador' : 'Crear borrador de plugin'}
          </h3>
          <p className="text-sm text-gray-600">
            El esquema del catálogo valida toda configuración antes de guardarla.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar formulario"
          className="rounded p-1 text-gray-500 hover:bg-gray-100"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <label className="block text-sm font-medium text-gray-700">
        Plugin
        <select
          required
          disabled={Boolean(editingInstanceId)}
          value={selectedPluginId}
          onChange={(event) => setSelectedPluginId(event.target.value)}
          className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
        >
          {formPlugins.map((plugin) => (
            <option key={plugin.id} value={plugin.id}>
              {plugin.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm font-medium text-gray-700">
        Nombre visible
        <input
          required
          minLength={2}
          maxLength={80}
          value={draft.display_name}
          onChange={(event) =>
            setDraft((value) => ({ ...value, display_name: event.target.value }))
          }
          className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2"
        />
      </label>
      <label className="block text-sm font-medium text-gray-700">
        Misión
        <textarea
          required
          minLength={2}
          maxLength={1000}
          value={draft.mission}
          onChange={(event) => setDraft((value) => ({ ...value, mission: event.target.value }))}
          rows={3}
          className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2"
        />
      </label>
      <label className="block text-sm font-medium text-gray-700">
        Instrucciones
        <textarea
          maxLength={5000}
          value={draft.instructions}
          onChange={(event) =>
            setDraft((value) => ({ ...value, instructions: event.target.value }))
          }
          rows={3}
          className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2"
        />
      </label>
      <label className="block text-sm font-medium text-gray-700">
        Criterios de aceptación
        <textarea
          maxLength={3000}
          value={draft.acceptance_criteria}
          onChange={(event) =>
            setDraft((value) => ({ ...value, acceptance_criteria: event.target.value }))
          }
          rows={3}
          className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2"
        />
      </label>
      {selectedPluginId === 'competitive-audit' && (
        <fieldset className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <legend className="font-semibold text-gray-900">Asignación de Teams</legend>
              <p className="mt-1 text-xs text-gray-600">
                Cada Team auditado recibe exactamente un Team auditor. Los integrantes se congelan al
                abrir.
              </p>
            </div>
            <button
              type="button"
              disabled={teams.length < 2}
              onClick={() =>
                setDraft((current) => ({
                  ...current,
                  team_assignments: [
                    ...current.team_assignments,
                    { audited_team_id: '', auditor_team_id: '' },
                  ],
                }))
              }
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 disabled:opacity-50"
            >
              Añadir asignación
            </button>
          </div>
          {teams.length < 2 && (
            <p className="text-sm text-amber-700">
              Se necesitan al menos dos Teams activos en el curso.
            </p>
          )}
          {draft.team_assignments.map((assignment, index) => (
            <div
              key={`${index}-${assignment.audited_team_id}`}
              className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
            >
              <label className="text-sm font-medium text-gray-700">
                Team auditado
                <select
                  required
                  value={assignment.audited_team_id}
                  onChange={(event) =>
                    onUpdateTeamAssignment(index, 'audited_team_id', event.target.value)
                  }
                  className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
                >
                  <option value="">Selecciona un Team</option>
                  {teams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium text-gray-700">
                Team auditor
                <select
                  required
                  value={assignment.auditor_team_id}
                  onChange={(event) =>
                    onUpdateTeamAssignment(index, 'auditor_team_id', event.target.value)
                  }
                  className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2"
                >
                  <option value="">Selecciona un Team</option>
                  {teams
                    .filter((team) => team.id !== assignment.audited_team_id)
                    .map((team) => (
                      <option key={team.id} value={team.id}>
                        {team.name}
                      </option>
                    ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() =>
                  setDraft((current) => ({
                    ...current,
                    team_assignments: current.team_assignments.filter(
                      (_, itemIndex) => itemIndex !== index
                    ),
                  }))
                }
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
        Parámetros de esquema:{' '}
        {GAMING_PLUGIN_CATALOG.find((plugin) => plugin.id === selectedPluginId)?.parameterFields
          .length ?? 0}
        . Este plugin no admite parámetros adicionales todavía.
      </p>
      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 font-medium text-white hover:bg-primary-700 disabled:opacity-50"
      >
        <Save className="h-4 w-4" />
        {saving ? 'Guardando…' : 'Guardar borrador'}
      </button>
    </form>
  );
}

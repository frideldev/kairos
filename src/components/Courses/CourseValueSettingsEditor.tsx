import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';
import { VALUE_AGE_GROUPS } from '../../constants/valueCatalog';
import { valueCatalogService } from '../../services/value-catalog.service';
import { courseValueService } from '../../services/course-value.service';
import type { CourseModules } from '../../types/course.types';
import type { CourseValueSettingDraft } from '../../types/course-value.types';
import type { ValueCatalogEntry } from '../../types/value-catalog.types';
import type { ProactivityWeights } from '../../utils/entrepreneurship-thermometer';

interface CourseValueSettingsEditorProps {
  courseId?: string;
  modules: CourseModules;
  streakValueId: string;
  rankingValueId: string;
  proactivityWeights: ProactivityWeights;
  showEntrepreneurshipThermometer: boolean;
  onChange: (settings: CourseValueSettingDraft[]) => void;
  onStreakValueIdChange: (valueId: string) => void;
  onRankingValueIdChange: (valueId: string) => void;
  onProactivityWeightsChange: (weights: ProactivityWeights) => void;
  onReadyChange: (ready: boolean) => void;
}

const RESERVED_RESPONSIBILITY_ID = 'responsabilidad';
const RESERVED_PUNCTUALITY_ID = 'puntualidad';

function defaultSetting(
  entry: ValueCatalogEntry,
  order: number
): CourseValueSettingDraft {
  return {
    value_id: entry.id,
    name_snapshot: entry.name,
    description_snapshot: entry.description,
    is_active: entry.id === RESERVED_RESPONSIBILITY_ID ||
      entry.id === RESERVED_PUNCTUALITY_ID,
    weight: 1,
    target: 100,
    sort_order: order
  };
}

export default function CourseValueSettingsEditor({
  courseId,
  modules,
  streakValueId,
  rankingValueId,
  proactivityWeights,
  showEntrepreneurshipThermometer,
  onChange,
  onStreakValueIdChange,
  onRankingValueIdChange,
  onProactivityWeightsChange,
  onReadyChange
}: CourseValueSettingsEditorProps) {
  const [catalog, setCatalog] = useState<ValueCatalogEntry[]>([]);
  const [settings, setSettings] = useState<CourseValueSettingDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    const loadSettings = async () => {
      try {
        setLoading(true);
        setError('');
        onReadyChange(false);
        const [catalogEntries, savedSettings] = await Promise.all([
          valueCatalogService.getAll(),
          courseId ? courseValueService.getForCourse(courseId) : Promise.resolve([])
        ]);
        if (!active) return;

        const activeResponsibility = catalogEntries.some(
          entry => entry.id === RESERVED_RESPONSIBILITY_ID && entry.is_active
        );
        if (!activeResponsibility) {
          throw new Error('Admin debe instalar el catálogo base antes de configurar cursos.');
        }

        const savedById = new Map(
          savedSettings.map(setting => [setting.value_id, setting])
        );
        const currentIds = new Set(catalogEntries.map(entry => entry.id));
        const editorSettings = catalogEntries
          .filter(entry => entry.is_active || savedById.has(entry.id))
          .map((entry, index) => {
            const saved = savedById.get(entry.id);
            const initial = defaultSetting(entry, index);
            if (!saved) return initial;
            return {
              value_id: entry.id,
              name_snapshot: saved.name_snapshot,
              description_snapshot: saved.description_snapshot,
              is_active: entry.id === RESERVED_RESPONSIBILITY_ID
                ? true
                : saved.is_active,
              weight: saved.weight,
              target: saved.target,
              sort_order: saved.sort_order
            };
          });
        const orphanedSettings = savedSettings
          .filter(setting => !currentIds.has(setting.value_id))
          .map((setting, index) => ({
            value_id: setting.value_id,
            name_snapshot: setting.name_snapshot,
            description_snapshot: setting.description_snapshot,
            is_active: setting.is_active,
            weight: setting.weight,
            target: setting.target,
            sort_order: catalogEntries.length + index
          }));
        const combined = [...editorSettings, ...orphanedSettings]
          .sort((left, right) => left.sort_order - right.sort_order)
          .map((setting, index) => ({ ...setting, sort_order: index }));

        setCatalog(catalogEntries);
        setSettings(combined);
        onChange(combined);
        onReadyChange(true);
      } catch (loadError) {
        console.error('Error loading course value settings:', loadError);
        if (active) {
          setError(loadError instanceof Error
            ? loadError.message
            : 'No se pudieron cargar los valores del curso.');
          onReadyChange(false);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadSettings();
    return () => {
      active = false;
    };
  }, [courseId, onChange, onReadyChange, reloadKey]);

  const publish = (next: CourseValueSettingDraft[]) => {
    const ordered = [...next]
      .sort((left, right) => left.sort_order - right.sort_order)
      .map((setting, index) => ({ ...setting, sort_order: index }));
    setSettings(ordered);
    onChange(ordered);
  };

  const updateSetting = (
    valueId: string,
    changes: Partial<CourseValueSettingDraft>
  ) => {
    const next = settings.map(setting => setting.value_id === valueId
      ? { ...setting, ...changes }
      : setting);
    publish(next);
    if (changes.is_active === false && streakValueId === valueId) {
      const replacement = next.find(setting => setting.is_active);
      if (replacement) onStreakValueIdChange(replacement.value_id);
    }
  };

  useEffect(() => {
    if (loading) return;
    const punctuality = settings.find(
      setting => setting.value_id === RESERVED_PUNCTUALITY_ID
    );
    if (!punctuality || punctuality.is_active === modules.qrAttendance) return;
    const next = settings.map(setting => setting.value_id === RESERVED_PUNCTUALITY_ID
      ? { ...setting, is_active: modules.qrAttendance }
      : setting);
    setSettings(next);
    onChange(next);
  }, [loading, modules.qrAttendance, onChange, settings]);

  useEffect(() => {
    if (loading || settings.length === 0) return;
    const selectedValueIsActive = settings.some(
      setting => setting.value_id === streakValueId && setting.is_active
    );
    if (!selectedValueIsActive) {
      const replacement = settings.find(setting => setting.is_active);
      if (replacement) onStreakValueIdChange(replacement.value_id);
    }
  }, [loading, onStreakValueIdChange, settings, streakValueId]);

  useEffect(() => {
    if (loading || !rankingValueId) return;
    const selectedValueIsActive = settings.some(
      setting => setting.value_id === rankingValueId &&
        setting.value_id !== 'proactividad' &&
        setting.is_active
    );
    if (!selectedValueIsActive) onRankingValueIdChange('');
  }, [loading, onRankingValueIdChange, rankingValueId, settings]);

  const moveSetting = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= settings.length) return;
    const next = [...settings];
    [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
    publish(next.map((setting, order) => ({ ...setting, sort_order: order })));
  };

  const activeValues = settings.filter(setting => setting.is_active).length;
  const proactivityWeightTotal = proactivityWeights.resilience +
    proactivityWeights.initiative +
    proactivityWeights.companionship;

  if (loading) {
    return (
      <section className="rounded-lg border border-gray-200 p-5" aria-busy="true">
        <p className="text-sm text-gray-600">Cargando valores disponibles…</p>
      </section>
    );
  }

  return (
    <section className="space-y-4 border-t border-gray-200 pt-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">Valores del curso</h2>
        <p className="mt-1 text-sm text-gray-600">
          Selecciona valores del catálogo común, ordena su presentación y define un peso positivo y una meta para cada uno activo.
        </p>
        <p className="mt-1 text-sm font-medium text-gray-700">
          {activeValues} valores activos
        </p>

        {showEntrepreneurshipThermometer && (
          <fieldset className="rounded-lg border border-gray-200 bg-white p-4">
            <legend className="px-1 text-sm font-semibold text-gray-800">
              Pesos internos de Proactividad Disciplinada
            </legend>
            <p className="mb-3 text-xs text-gray-600">
              Distribuye 100% entre Resiliencia, Iniciativa y Compañerismo para el Termómetro emprendedor.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {([
                ['resilience', 'Resiliencia'],
                ['initiative', 'Iniciativa'],
                ['companionship', 'Compañerismo']
              ] as const).map(([key, label]) => (
                <label key={key} className="text-sm font-medium text-gray-700">
                  {label} (%)
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    value={proactivityWeights[key]}
                    onChange={event => onProactivityWeightsChange({
                      ...proactivityWeights,
                      [key]: Number(event.target.value)
                    })}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
                    aria-label={`Peso de ${label}`}
                  />
                </label>
              ))}
            </div>
            <p
              className={`mt-2 text-sm ${proactivityWeightTotal === 100 ? 'text-green-700' : 'text-red-700'}`}
              role={proactivityWeightTotal === 100 ? 'status' : 'alert'}
            >
              Suma actual: {proactivityWeightTotal}% (debe sumar 100%).
            </p>
          </fieldset>
        )}
      </div>

      <div>
        <label
          htmlFor="course-ranking-value"
          className="mb-1 block text-sm font-medium text-gray-700"
        >
          Valor que suma XP al ranking
        </label>
        <select
          id="course-ranking-value"
          value={rankingValueId}
          onChange={event => onRankingValueIdChange(event.target.value)}
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">Ninguno</option>
          {settings
            .filter(setting => setting.is_active && setting.value_id !== 'proactividad')
            .map(setting => (
              <option key={setting.value_id} value={setting.value_id}>
                {setting.name_snapshot}
              </option>
            ))}
        </select>
        <p className="mt-1 text-xs text-gray-500">
          Solo el XP nuevo de este valor sumará al Ranking Global y al Ranking del Curso. El XP anterior no cambia.
        </p>
      </div>

      <div>
        <label
          htmlFor="course-streak-value"
          className="mb-1 block text-sm font-medium text-gray-700"
        >
          Valor que alimenta la racha
        </label>
        <select
          id="course-streak-value"
          value={streakValueId}
          onChange={event => onStreakValueIdChange(event.target.value)}
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
        >
          {settings.filter(setting => setting.is_active).map(setting => (
            <option key={setting.value_id} value={setting.value_id}>
              {setting.name_snapshot}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-gray-500">
          Solo las micro-misiones vinculadas a este valor avanzan la racha; QR y entregas de misiones también cuentan.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-800">
          <p role="alert">{error}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              onReadyChange(false);
              setReloadKey(previous => previous + 1);
            }}
            className="mt-2 inline-flex items-center gap-2 font-medium underline"
          >
            <RefreshCw className="h-4 w-4" />
            Volver a cargar el catálogo
          </button>
        </div>
      )}

      {!error && settings.map((setting, index) => {
        const catalogEntry = catalog.find(entry => entry.id === setting.value_id);
        const isResponsibility = setting.value_id === RESERVED_RESPONSIBILITY_ID;
        const isPunctuality = setting.value_id === RESERVED_PUNCTUALITY_ID;
        const isLockedOff = Boolean(catalogEntry && !catalogEntry.is_active && !setting.is_active);
        const isArchived = Boolean(catalogEntry && !catalogEntry.is_active);
        const displayName = catalogEntry?.name ?? setting.name_snapshot;
        const displayDescription = catalogEntry?.description ?? setting.description_snapshot;

        return (
          <article
            key={setting.value_id}
            className="rounded-lg border border-gray-200 bg-white p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex min-w-0 items-start gap-3">
                <input
                  id={`course-value-${setting.value_id}`}
                  type="checkbox"
                  checked={setting.is_active}
                  disabled={isResponsibility || isPunctuality || isLockedOff}
                  onChange={event => updateSetting(setting.value_id, {
                    is_active: event.target.checked
                  })}
                  className="mt-1 h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                />
                <div className="min-w-0">
                  <label
                    htmlFor={`course-value-${setting.value_id}`}
                    className="font-medium text-gray-900"
                  >
                    {displayName}
                  </label>
                  {(isResponsibility || isPunctuality || isArchived) && (
                    <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
                      {isResponsibility
                        ? 'Siempre activo'
                        : isPunctuality
                          ? modules.qrAttendance ? 'Reservado · QR' : 'Reservado · QR apagado'
                          : 'Archivado por Admin'}
                    </span>
                  )}
                  <p className="mt-1 text-sm text-gray-600">{displayDescription}</p>
                  <p className="mt-1 text-xs text-gray-500">
                    Niveles: {catalogEntry
                      ? catalogEntry.age_groups
                        .map(value => VALUE_AGE_GROUPS.find(group => group.value === value)?.label ?? value)
                        .join(', ')
                      : 'registro histórico'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => moveSetting(index, -1)}
                  disabled={index === 0}
                  aria-label={`Subir ${displayName}`}
                  className="rounded p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-30"
                >
                  <ChevronUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => moveSetting(index, 1)}
                  disabled={index === settings.length - 1}
                  aria-label={`Bajar ${displayName}`}
                  className="rounded p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-30"
                >
                  <ChevronDown className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`course-value-weight-${setting.value_id}`}
                  className="mb-1 block text-xs font-medium text-gray-700"
                >
                  Peso
                </label>
                <input
                  id={`course-value-weight-${setting.value_id}`}
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={setting.weight}
                  onChange={event => updateSetting(setting.value_id, {
                    weight: Number(event.target.value)
                  })}
                  disabled={!setting.is_active}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-100"
                />
              </div>
              <div>
                <label
                  htmlFor={`course-value-target-${setting.value_id}`}
                  className="mb-1 block text-xs font-medium text-gray-700"
                >
                  Meta de evaluación
                </label>
                <input
                  id={`course-value-target-${setting.value_id}`}
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={setting.target}
                  onChange={event => updateSetting(setting.value_id, {
                    target: Number(event.target.value)
                  })}
                  disabled={!setting.is_active}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-100"
                />
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}

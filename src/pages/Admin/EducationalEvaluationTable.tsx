import { useEffect, useState } from 'react';
import { GraduationCap, Plus, Save, Trash2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { educationalMasteryService } from '../../services/educational-mastery.service';
import {
  MAX_EDUCATIONAL_MASTERY_BANDS
} from '../../utils/educational-mastery';
import type { EducationalMasteryBand } from '../../utils/educational-mastery';

export default function EducationalEvaluationTable() {
  const { userProfile } = useAuth();
  const [bands, setBands] = useState<EducationalMasteryBand[]>([]);
  const [usingDefaults, setUsingDefaults] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    const loadTable = async () => {
      try {
        setLoading(true);
        setError('');
        const table = await educationalMasteryService.getCurrent();
        if (!active) return;
        setBands(table.mastery_bands);
        setUsingDefaults(table.source === 'default');
      } catch (loadError) {
        console.error('Error loading educational mastery table:', loadError);
        if (active) {
          setError(loadError instanceof Error
            ? loadError.message
            : 'No se pudo cargar la tabla de maestría.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadTable();
    return () => { active = false; };
  }, []);

  const updateBand = (
    level: string,
    changes: Partial<EducationalMasteryBand>
  ) => {
    setBands(current => current.map(band => band.level === level
      ? { ...band, ...changes }
      : band));
    setNotice('');
  };

  const addBand = () => {
    setBands(current => {
      if (current.length >= MAX_EDUCATIONAL_MASTERY_BANDS) return current;
      const lastBand = current.at(-1);
      return [...current, {
        level: `nivel-${crypto.randomUUID()}`,
        min_xp: (lastBand?.min_xp ?? 0) + 150,
        name: 'Nuevo nivel',
        icon: '⭐',
        description: 'Describe el nivel de maestría.'
      }];
    });
    setNotice('');
  };

  const removeBand = (level: string) => {
    setBands(current => current.filter(band => band.level !== level));
    setNotice('');
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!userProfile?.id) {
      setError('No se pudo identificar al administrador autenticado.');
      return;
    }

    try {
      setSaving(true);
      setError('');
      setNotice('');
      await educationalMasteryService.save(bands, userProfile.id);
      setUsingDefaults(false);
      setNotice('La tabla se guardó. Las evaluaciones nuevas usarán esta configuración; las históricas conservan su instantánea.');
    } catch (saveError) {
      console.error('Error saving educational mastery table:', saveError);
      setError(saveError instanceof Error
        ? saveError.message
        : 'No se pudo guardar la tabla.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96" aria-busy="true">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="flex items-center gap-3 text-3xl font-bold text-gray-900">
          <GraduationCap className="h-8 w-8 text-primary-600" />
          Evaluación educativa
        </h1>
        <p className="mt-2 text-gray-600">
          Define los rangos de XP acumulado que determinan la maestría educativa.
        </p>
      </header>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">
          {notice}
        </p>
      )}

      <section className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
        <p className="font-semibold">La nota sigue siendo la puntuación ponderada (0–100); la maestría usa XP.</p>
        <p className="mt-1">
          La maestría suma el XP de los valores activos del curso. Configura niveles con umbrales enteros
          crecientes; el primero empieza en 0 XP y el último queda abierto.
        </p>
        {usingDefaults && (
          <p className="mt-2">
            Se muestran los rangos XP iniciales editables. Guarda para publicar la tabla común.
          </p>
        )}
      </section>

      <form onSubmit={handleSave} className="space-y-4">
        {bands.map((band, index) => {
          const nextThreshold = bands[index + 1]?.min_xp;
          const rangeLabel = nextThreshold === undefined
            ? `${band.min_xp}+`
            : `${band.min_xp}–<${nextThreshold}`;
          const thresholdIsFixed = index === 0;

          return (
            <section
              key={band.level}
              className="grid gap-4 rounded-lg border border-gray-200 bg-white p-5 md:grid-cols-[minmax(0,1fr)_8rem]"
            >
              <div className="grid gap-4 sm:grid-cols-[5rem_minmax(0,1fr)]">
                <div>
                  <label
                    htmlFor={`mastery-icon-${band.level}`}
                    className="mb-1 block text-sm font-medium text-gray-700"
                  >
                    Icono
                  </label>
                  <input
                    id={`mastery-icon-${band.level}`}
                    value={band.icon}
                    onChange={event => updateBand(band.level, { icon: event.target.value })}
                    maxLength={12}
                    required
                    className="w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`mastery-name-${band.level}`}
                    className="mb-1 block text-sm font-medium text-gray-700"
                  >
                    {band.level}
                  </label>
                  <input
                    id={`mastery-name-${band.level}`}
                    value={band.name}
                    onChange={event => updateBand(band.level, { name: event.target.value })}
                    maxLength={80}
                    required
                    className="w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor={`mastery-description-${band.level}`}
                    className="mb-1 block text-sm font-medium text-gray-700"
                  >
                    Descripción
                  </label>
                  <textarea
                    id={`mastery-description-${band.level}`}
                    value={band.description}
                    onChange={event => updateBand(band.level, { description: event.target.value })}
                    maxLength={300}
                    rows={2}
                    required
                    className="w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor={`mastery-threshold-${band.level}`}
                  className="mb-1 block text-sm font-medium text-gray-700"
                >
                  Desde
                </label>
                <input
                  id={`mastery-threshold-${band.level}`}
                  type="number"
                  min={index === 0 ? 0 : 1}
                  step={1}
                  value={band.min_xp}
                  readOnly={thresholdIsFixed}
                  onChange={event => updateBand(band.level, {
                    min_xp: Number(event.target.value)
                  })}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 read-only:bg-gray-100"
                />
                <p className="mt-2 text-sm font-semibold text-primary-800" aria-live="polite">
                  Rango XP: {rangeLabel}
                </p>
                <button
                  type="button"
                  onClick={() => removeBand(band.level)}
                  disabled={bands.length <= 2 || thresholdIsFixed}
                  className="mt-3 inline-flex items-center gap-1 text-sm text-red-700 hover:text-red-900 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label={`Eliminar nivel ${band.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                  Quitar nivel
                </button>
              </div>
            </section>
          );
        })}
        <button
          type="button"
          onClick={addBand}
          disabled={bands.length >= MAX_EDUCATIONAL_MASTERY_BANDS}
          className="inline-flex items-center gap-2 rounded-lg border border-primary-300 px-4 py-2 text-sm font-medium text-primary-800 hover:bg-primary-50"
        >
          <Plus className="h-4 w-4" />
          Agregar nivel
        </button>
        {bands.length >= MAX_EDUCATIONAL_MASTERY_BANDS && (
          <p className="text-sm text-gray-600">
            La tabla admite hasta {MAX_EDUCATIONAL_MASTERY_BANDS} niveles.
          </p>
        )}
        <div className="flex justify-end border-t border-gray-200 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 font-medium text-white hover:bg-primary-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Guardando…' : 'Guardar tabla'}
          </button>
        </div>
      </form>
    </div>
  );
}

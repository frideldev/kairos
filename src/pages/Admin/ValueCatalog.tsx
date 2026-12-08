import { useEffect, useState } from 'react';
import { Archive, Pencil, Plus, RotateCcw, Tags } from 'lucide-react';
import { DEFAULT_VALUE_CATALOG, VALUE_AGE_GROUPS } from '../../constants/valueCatalog';
import { useAuth } from '../../hooks/useAuth';
import { valueCatalogService } from '../../services/value-catalog.service';
import type {
  ValueAgeGroup,
  ValueCatalogDraft,
  ValueCatalogEntry
} from '../../types/value-catalog.types';

const EMPTY_FORM: ValueCatalogDraft = {
  name: '',
  description: '',
  age_groups: ['primaria', 'secundaria']
};

const MINIMUM_ACTIVE_VALUES = 10;

export default function ValueCatalog() {
  const { userProfile } = useAuth();
  const [entries, setEntries] = useState<ValueCatalogEntry[]>([]);
  const [form, setForm] = useState<ValueCatalogDraft>(EMPTY_FORM);
  const [editing, setEditing] = useState<ValueCatalogEntry | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    void loadCatalog();
  }, []);

  const loadCatalog = async () => {
    try {
      setLoading(true);
      setError('');
      setEntries(await valueCatalogService.getAll());
    } catch (loadError) {
      console.error('Error loading value catalog:', loadError);
      setError('No se pudo cargar el catálogo. Verifica tu conexión y tus permisos.');
    } finally {
      setLoading(false);
    }
  };

  const activeCount = entries.filter(entry => entry.is_active).length;
  const defaultsMissing = DEFAULT_VALUE_CATALOG.some(
    definition => !entries.some(entry => entry.id === definition.id)
  );
  const canInstallDefaults = activeCount < MINIMUM_ACTIVE_VALUES || defaultsMissing;

  const startEditing = (entry: ValueCatalogEntry) => {
    setEditing(entry);
    setShowForm(true);
    setForm({
      name: entry.name,
      description: entry.description,
      age_groups: [...entry.age_groups]
    });
    setError('');
  };

  const resetForm = () => {
    setEditing(null);
    setShowForm(false);
    setForm(EMPTY_FORM);
    setError('');
  };

  const toggleAgeGroup = (ageGroup: ValueAgeGroup, checked: boolean) => {
    setForm(previous => ({
      ...previous,
      age_groups: checked
        ? [...new Set([...previous.age_groups, ageGroup])]
        : previous.age_groups.filter(value => value !== ageGroup)
    }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!userProfile?.id) {
      setError('No se pudo identificar al administrador autenticado.');
      return;
    }

    try {
      setSaving(true);
      setError('');
      if (editing) {
        await valueCatalogService.update(editing.id, form, userProfile.id);
      } else {
        await valueCatalogService.create(form, userProfile.id);
      }
      resetForm();
      await loadCatalog();
    } catch (saveError) {
      console.error('Error saving value catalog entry:', saveError);
      setError(saveError instanceof Error ? saveError.message : 'No se pudo guardar el valor.');
    } finally {
      setSaving(false);
    }
  };

  const handleInstallDefaults = async () => {
    if (!userProfile?.id) {
      setError('No se pudo identificar al administrador autenticado.');
      return;
    }
    try {
      setSaving(true);
      setError('');
      await valueCatalogService.ensureDefaultEntries(userProfile.id);
      await loadCatalog();
    } catch (seedError) {
      console.error('Error installing default value catalog:', seedError);
      setError('No se pudo completar el catálogo base. Verifica tus permisos e inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  const handleSetActive = async (entry: ValueCatalogEntry, isActive: boolean) => {
    if (!userProfile?.id) {
      setError('No se pudo identificar al administrador autenticado.');
      return;
    }
    try {
      setError('');
      await valueCatalogService.setActive(entry.id, isActive, userProfile.id);
      await loadCatalog();
    } catch (statusError) {
      console.error('Error changing value catalog status:', statusError);
      setError(statusError instanceof Error ? statusError.message : 'No se pudo cambiar el estado.');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Catálogo de valores</h1>
          <p className="mt-2 text-gray-600">
            Administra los valores comunes que los docentes podrán habilitar en sus cursos.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetForm();
            setShowForm(true);
            setError('');
          }}
          className="flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-white hover:bg-primary-700"
        >
          <Plus className="h-5 w-5" />
          Nuevo valor
        </button>
      </header>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}

      <section className="rounded-lg border border-blue-200 bg-blue-50 p-4">
        <p className="font-medium text-blue-900">
          {activeCount} valores activos
        </p>
        <p className="mt-1 text-sm text-blue-800">
          El catálogo conserva al menos diez opciones activas. Responsabilidad y Puntualidad son valores reservados del sistema.
        </p>
        {canInstallDefaults && (
          <button
            type="button"
            onClick={() => void handleInstallDefaults()}
            disabled={saving}
            className="mt-3 rounded-md bg-blue-700 px-3 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
          >
            {saving ? 'Completando…' : 'Instalar o completar catálogo base'}
          </button>
        )}
      </section>

      {showForm && (
        <form onSubmit={handleSubmit} className="space-y-4 rounded-lg bg-white p-6 shadow">
          <h2 className="text-lg font-semibold text-gray-900">
            {editing ? `Editar ${editing.name}` : 'Crear valor del catálogo'}
          </h2>
          <div>
            <label htmlFor="catalog-value-name" className="mb-1 block text-sm font-medium text-gray-700">
              Nombre
            </label>
            <input
              id="catalog-value-name"
              autoFocus
              value={form.name}
              onChange={event => setForm({ ...form, name: event.target.value })}
              maxLength={80}
              required
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="catalog-value-description" className="mb-1 block text-sm font-medium text-gray-700">
              Descripción
            </label>
            <textarea
              id="catalog-value-description"
              value={form.description}
              onChange={event => setForm({ ...form, description: event.target.value })}
              maxLength={500}
              rows={3}
              required
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-gray-700">
              Niveles o grupos de edad
            </legend>
            <div className="flex flex-wrap gap-4">
              {VALUE_AGE_GROUPS.map(ageGroup => (
                <label key={ageGroup.value} className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={form.age_groups.includes(ageGroup.value)}
                    onChange={event => toggleAgeGroup(ageGroup.value, event.target.checked)}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  {ageGroup.label}
                </label>
              ))}
            </div>
          </fieldset>
          {editing?.is_reserved && (
            <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
              Es un valor reservado. Puedes actualizar su descripción y clasificación, pero no archivarlo ni cambiar su medición del sistema.
            </p>
          )}
          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg px-4 py-2 text-gray-700 hover:bg-gray-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-primary-600 px-4 py-2 font-medium text-white hover:bg-primary-700 disabled:opacity-50"
            >
              {saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear valor'}
            </button>
          </div>
        </form>
      )}

      {entries.length === 0 ? (
        <div className="rounded-lg bg-white p-10 text-center shadow">
          <Tags className="mx-auto mb-3 h-12 w-12 text-gray-400" />
          <h2 className="font-semibold text-gray-900">El catálogo aún no está inicializado</h2>
          <p className="mt-2 text-sm text-gray-600">
            Instala el conjunto base para habilitar valores comunes en los cursos.
          </p>
        </div>
      ) : (
        <section className="grid gap-4 md:grid-cols-2">
          {entries.map(entry => (
            <article key={entry.id} className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-gray-900">{entry.name}</h2>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      entry.is_active
                        ? 'bg-green-100 text-green-800'
                        : 'bg-gray-100 text-gray-600'
                    }`}>
                      {entry.is_active ? 'Activo' : 'Archivado'}
                    </span>
                    {entry.is_reserved && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                        Reservado
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-gray-600">{entry.description}</p>
                  <p className="mt-3 text-xs text-gray-500">
                    Disponible para: {entry.age_groups
                      .map(value => VALUE_AGE_GROUPS.find(group => group.value === value)?.label ?? value)
                      .join(', ')}
                  </p>
                  <p className="mt-1 break-all text-xs text-gray-400">ID estable: {entry.id}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-gray-100 pt-3">
                <button
                  type="button"
                  onClick={() => startEditing(entry)}
                  className="inline-flex items-center gap-1 rounded px-3 py-1.5 text-sm text-primary-700 hover:bg-primary-50"
                >
                  <Pencil className="h-4 w-4" />
                  Editar
                </button>
                {!entry.is_reserved && (
                  <button
                    type="button"
                    onClick={() => void handleSetActive(entry, !entry.is_active)}
                    disabled={!entry.is_active && activeCount <= MINIMUM_ACTIVE_VALUES}
                    className="inline-flex items-center gap-1 rounded px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {entry.is_active
                      ? <><Archive className="h-4 w-4" /> Archivar</>
                      : <><RotateCcw className="h-4 w-4" /> Reactivar</>}
                  </button>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}

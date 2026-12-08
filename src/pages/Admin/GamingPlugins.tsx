import { useEffect, useState } from 'react';
import { Gamepad2, Power } from 'lucide-react';
import { GAMING_PLUGIN_CATALOG } from '../../constants/gamingPlugins';
import { useAuth } from '../../hooks/useAuth';
import { gamingPluginService } from '../../services/gaming-plugin.service';
import type { GamingPluginCatalogState } from '../../types/gaming-plugin.types';

export default function GamingPlugins() {
  const { userProfile } = useAuth();
  const [states, setStates] = useState<GamingPluginCatalogState[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingPluginId, setSavingPluginId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    void loadCatalog();
  }, []);

  const loadCatalog = async () => {
    try {
      setLoading(true);
      setError('');
      setStates(await gamingPluginService.getCatalogStates());
    } catch (loadError) {
      console.error('Error loading Kairos Gaming plugin catalog:', loadError);
      setError('No se pudo cargar el catálogo de plugins.');
    } finally {
      setLoading(false);
    }
  };

  const setEnabled = async (pluginId: string, isEnabled: boolean) => {
    if (!userProfile?.id) {
      setError('No se pudo identificar al administrador autenticado.');
      return;
    }
    try {
      setSavingPluginId(pluginId);
      setError('');
      await gamingPluginService.setCatalogEnabled(pluginId, isEnabled, userProfile.id);
      await loadCatalog();
    } catch (saveError) {
      console.error('Error changing plugin availability:', saveError);
      setError(saveError instanceof Error ? saveError.message : 'No se pudo actualizar el plugin.');
    } finally {
      setSavingPluginId('');
    }
  };

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-primary-500" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold text-gray-900">Catálogo de Kairos Gaming</h1>
        <p className="mt-2 text-gray-600">
          Administra qué plugins pueden habilitar los docentes en sus cursos.
        </p>
      </header>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}

      <div className="space-y-4">
        {GAMING_PLUGIN_CATALOG.map(plugin => {
          const isEnabled = states.find(state => state.plugin_id === plugin.id)?.is_enabled === true;
          const saving = savingPluginId === plugin.id;
          return (
            <article
              key={plugin.id}
              className="flex flex-col gap-5 rounded-xl border border-gray-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
                  <Gamepad2 className="h-6 w-6" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-gray-900">{plugin.name}</h2>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                      isEnabled ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'
                    }`}>
                      {isEnabled ? 'Disponible' : 'Deshabilitado'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-gray-600">{plugin.description}</p>
                  <p className="mt-2 text-xs text-gray-500">
                    ID: {plugin.id} · Versión {plugin.version} · Esquema {plugin.schemaVersion}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    Capacidades: {plugin.capabilities.join(', ')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void setEnabled(plugin.id, !isEnabled)}
                className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2 font-medium disabled:opacity-50 ${
                  isEnabled
                    ? 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                    : 'bg-primary-600 text-white hover:bg-primary-700'
                }`}
              >
                <Power className="h-4 w-4" />
                {saving ? 'Guardando…' : isEnabled ? 'Deshabilitar' : 'Habilitar'}
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}

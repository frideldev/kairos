import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Edit, Trash2, Globe } from 'lucide-react';
import { worldService } from '../../services/world.service';
import type { World } from '../../types/world.types';

export default function WorldsList() {
  const navigate = useNavigate();
  const [worlds, setWorlds] = useState<World[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  useEffect(() => {
    loadWorlds();
  }, []);

  const loadWorlds = async () => {
    try {
      setLoading(true);
      const data = await worldService.getAll([]);
      setWorlds(data);
    } catch (error) {
      console.error('Error loading worlds:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await worldService.softDelete(id);
      loadWorlds();
      setDeleteConfirm(null);
    } catch (error) {
      console.error('Error deleting world:', error);
      alert('Error al eliminar el world');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Mundos</h1>
          <p className="text-gray-600 mt-2">Gestiona los mundos del sistema</p>
        </div>
        <button
          onClick={() => navigate('/admin/worlds/new')}
          className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
        >
          <Plus className="w-5 h-5" />
          <span>Nuevo mundo</span>
        </button>
      </div>

      {/* Grid de mundos */}
      {worlds.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <Globe className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No hay mundos</h3>
          <p className="text-gray-600 mb-6">Comienza creando tu primer mundo</p>
          <button
            onClick={() => navigate('/admin/worlds/new')}
            className="bg-primary-500 text-white px-6 py-2 rounded-lg hover:bg-primary-600 transition-colors"
          >
            Crear mundo
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {worlds.map((world) => (
            <div
              key={world.id}
              className="bg-white rounded-lg shadow hover:shadow-lg transition-shadow overflow-hidden"
            >
              <div className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center">
                      <Globe className="w-6 h-6 text-primary-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900">{world.name}</h3>
                      <span className={`text-xs px-2 py-1 rounded-full ${
                        world.is_active 
                          ? 'bg-green-100 text-green-700' 
                          : 'bg-gray-100 text-gray-700'
                      }`}>
                        {world.is_active ? 'Activo' : 'Inactivo'}
                      </span>
                    </div>
                  </div>
                </div>

                {world.description && (
                  <p className="text-sm text-gray-600 mb-4 line-clamp-2">
                    {world.description}
                  </p>
                )}

                <p className="text-sm text-gray-600 mb-4">
                  Categoría: {world.category === 'educativo'
                    ? 'Educativo'
                    : world.category === 'emprendimiento'
                      ? 'Emprendimiento'
                      : 'Pendiente de clasificación'}
                </p>

                <div className="flex items-center justify-end space-x-2 pt-4 border-t border-gray-100">
                  <button
                    onClick={() => navigate(`/admin/worlds/${world.id}/edit`)}
                    className="flex items-center space-x-1 text-secondary-600 hover:text-secondary-700 px-3 py-1.5 rounded hover:bg-secondary-50 transition-colors"
                  >
                    <Edit className="w-4 h-4" />
                    <span className="text-sm">Editar</span>
                  </button>
                  
                  {deleteConfirm === world.id ? (
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => handleDelete(world.id)}
                        className="text-xs text-red-600 hover:text-red-700 px-2 py-1 rounded bg-red-50"
                      >
                        Confirmar
                      </button>
                      <button
                        onClick={() => setDeleteConfirm(null)}
                        className="text-xs text-gray-600 hover:text-gray-700 px-2 py-1 rounded bg-gray-100"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setDeleteConfirm(world.id)}
                      className="flex items-center space-x-1 text-red-600 hover:text-red-700 px-3 py-1.5 rounded hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span className="text-sm">Eliminar</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

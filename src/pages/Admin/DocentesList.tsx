import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Edit, Trash2, Users, Globe } from 'lucide-react';
import { userService } from '../../services/user.service';
import { worldService } from '../../services/world.service';
import type { User } from '../../types/user.types';
import type { World } from '../../types/world.types';

export default function DocentesList() {
  const navigate = useNavigate();
  const [docentes, setDocentes] = useState<User[]>([]);
  const [worlds, setWorlds] = useState<World[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [allUsers, allWorlds] = await Promise.all([
        userService.getAll([]),
        worldService.getAll([])
      ]);
      
      const docentesList = allUsers.filter(u => u.role === 'docente');
      setDocentes(docentesList);
      setWorlds(allWorlds);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await userService.softDelete(id);
      loadData();
      setDeleteConfirm(null);
    } catch (error) {
      console.error('Error deleting docente:', error);
      alert('Error al eliminar el docente');
    }
  };

  const getWorldName = (worldId: string | null) => {
    if (!worldId) return 'Sin asignar';
    const world = worlds.find(w => w.id === worldId);
    return world?.name || 'Mundo no encontrado';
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
          <h1 className="text-3xl font-bold text-gray-900">Docentes</h1>
          <p className="text-gray-600 mt-2">Gestiona los profesores del sistema</p>
        </div>
        <button
          onClick={() => navigate('/admin/invitaciones?role=docente')}
          className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
        >
          <Plus className="w-5 h-5" />
          <span>Invitar Docente</span>
        </button>
      </div>

      {/* Docentes Table */}
      {docentes.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <Users className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No hay docentes</h3>
          <p className="text-gray-600 mb-6">Comienza agregando tu primer docente</p>
          <button
            onClick={() => navigate('/admin/invitaciones?role=docente')}
            className="bg-primary-500 text-white px-6 py-2 rounded-lg hover:bg-primary-600 transition-colors"
          >
            Invitar Docente
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="overflow-x-auto" role="region" aria-label="Tabla de docentes" tabIndex={0}>
          <table className="min-w-[44rem] divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Docente
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Email
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Mundo
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Estado
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {docentes.map((docente) => (
                <tr key={docente.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="w-10 h-10 rounded-full bg-secondary-100 flex items-center justify-center">
                        <Users className="w-5 h-5 text-secondary-600" />
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium text-gray-900">{docente.name}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{docente.email}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center text-sm text-gray-900">
                      <Globe className="w-4 h-4 mr-2 text-gray-400" />
                      {getWorldName(docente.world_id)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                      docente.is_active
                        ? 'bg-green-100 text-green-800'
                        : 'bg-gray-100 text-gray-800'
                    }`}>
                      {docente.is_active ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex items-center justify-end space-x-2">
                      <button
                        onClick={() => navigate(`/admin/docentes/${docente.id}/edit`)}
                        className="text-secondary-600 hover:text-secondary-900"
                        aria-label={`Editar docente ${docente.name}`}
                        title={`Editar docente ${docente.name}`}
                      >
                        <Edit className="w-5 h-5" />
                      </button>
                      
                      {deleteConfirm === docente.id ? (
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => handleDelete(docente.id)}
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
                          onClick={() => setDeleteConfirm(docente.id)}
                          className="text-red-600 hover:text-red-900"
                          aria-label={`Eliminar docente ${docente.name}`}
                          title={`Eliminar docente ${docente.name}`}
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}
    </div>
  );
}

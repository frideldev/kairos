import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { worldService } from '../../services/world.service';
import type { WorldCategory } from '../../types/world.types';

export default function WorldForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditing = !!id;

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category: null as WorldCategory | null,
    is_active: true
  });
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(isEditing);
  const [categoryLocked, setCategoryLocked] = useState(false);

  useEffect(() => {
    if (isEditing && id) {
      loadWorld(id);
    }
  }, [id, isEditing]);

  const loadWorld = async (worldId: string) => {
    try {
      setLoadingData(true);
      const world = await worldService.getById(worldId);
      if (world) {
        setCategoryLocked(Boolean(world.category));
        setFormData({
          name: world.name,
          description: world.description || '',
          category: world.category || null,
          is_active: world.is_active
        });
      }
    } catch (error) {
      console.error('Error loading world:', error);
      alert('Error al cargar el world');
    } finally {
      setLoadingData(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      alert('El nombre es obligatorio');
      return;
    }

    const category = formData.category;
    if (!category) {
      alert('Debes seleccionar la categoría del mundo');
      return;
    }

    try {
      setLoading(true);
      const worldData = { ...formData, category };
      
      if (isEditing && id) {
        await worldService.update(id, worldData);
      } else {
        await worldService.create(worldData);
      }
      
      navigate('/admin/worlds');
    } catch (error) {
      console.error('Error saving world:', error);
      alert('Error al guardar el world');
    } finally {
      setLoading(false);
    }
  };

  if (loadingData) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center space-x-4">
        <button
          onClick={() => navigate('/admin/worlds')}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            {isEditing ? 'Editar mundo' : 'Nuevo mundo'}
          </h1>
          <p className="text-gray-600 mt-2">
            {isEditing ? 'Actualiza la información del world' : 'Crea un nuevo mundo virtual'}
          </p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow p-6 space-y-6">
        {/* Name */}
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-2">
            Nombre <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            id="name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            placeholder="Ej: Mundo Académico 2025"
            required
          />
        </div>

        {/* Description */}
        <div>
          <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
            Descripción
          </label>
          <textarea
            id="description"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            rows={4}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            placeholder="Descripción opcional del world..."
          />
        </div>

        <div>
          <label htmlFor="category" className="block text-sm font-medium text-gray-700 mb-2">
            Categoría del mundo <span className="text-red-500">*</span>
          </label>
          <select
            id="category"
            value={formData.category || ''}
            onChange={(e) => setFormData({
              ...formData,
              category: e.target.value ? e.target.value as WorldCategory : null
            })}
            disabled={categoryLocked}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent disabled:bg-gray-100"
            required
          >
            <option value="">Selecciona una categoría</option>
            <option value="educativo">Educativo</option>
            <option value="emprendimiento">Emprendimiento</option>
          </select>
          {categoryLocked && (
            <p className="text-sm text-gray-500 mt-1">
              La categoría queda fija después de asignarla para proteger el contexto del mundo.
            </p>
          )}
        </div>

        {/* Is Active */}
        <div className="flex items-center space-x-3">
          <input
            type="checkbox"
            id="is_active"
            checked={formData.is_active}
            onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
            className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
          />
          <label htmlFor="is_active" className="text-sm font-medium text-gray-700">
            Mundo activo
          </label>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
          <button
            type="button"
            onClick={() => navigate('/admin/worlds')}
            className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex items-center space-x-2 bg-primary-500 text-white px-6 py-2 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save className="w-5 h-5" />
            <span>{loading ? 'Guardando...' : isEditing ? 'Actualizar' : 'Crear'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { userService } from '../../services/user.service';

export default function DocenteForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditing = !!id;

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    is_active: true
  });
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(isEditing);

  useEffect(() => {
    if (!isEditing) {
      navigate('/admin/invitaciones?role=docente', { replace: true });
    } else if (id) {
      loadDocente(id);
    }
  }, [id, isEditing, navigate]);

  const loadDocente = async (docenteId: string) => {
    try {
      setLoadingData(true);
      const docente = await userService.getById(docenteId);
      if (docente) {
        setFormData({
          name: docente.name,
          email: docente.email,
          is_active: docente.is_active
        });
      }
    } catch (error) {
      console.error('Error loading docente:', error);
      alert('Error al cargar el docente');
    } finally {
      setLoadingData(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!isEditing || !id || !formData.name.trim()) {
      navigate('/admin/invitaciones?role=docente', { replace: true });
      return;
    }

    try {
      setLoading(true);
      await userService.update(id, {
        name: formData.name,
        is_active: formData.is_active
      });
      
      navigate('/admin/docentes');
    } catch (error) {
      console.error('Error saving docente:', error);
      alert('Error al guardar el docente');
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
          onClick={() => navigate('/admin/docentes')}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            Editar Docente
          </h1>
          <p className="text-gray-600 mt-2">
            Actualiza el perfil del docente
          </p>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow p-6 space-y-6">
        {/* Name */}
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-2">
            Nombre completo <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            id="name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            placeholder="Ej: Juan Pérez"
            required
          />
        </div>

        {/* Email */}
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
            Email <span className="text-red-500">*</span>
          </label>
          <input
            type="email"
            id="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            placeholder="docente@ejemplo.com"
            required
            disabled={isEditing}
          />
          {isEditing && (
            <p className="text-sm text-gray-500 mt-1">El email no puede ser modificado</p>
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
            Docente activo
          </label>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
          <button
            type="button"
            onClick={() => navigate('/admin/docentes')}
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
            <span>{loading ? 'Guardando...' : 'Actualizar'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

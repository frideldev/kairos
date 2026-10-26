import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { userService } from '../../services/user.service';
import { worldService } from '../../services/world.service';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../../config/firebase';
import type { World } from '../../types/world.types';

export default function DocenteForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditing = !!id;

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    world_id: '',
    is_active: true
  });
  const [worlds, setWorlds] = useState<World[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(isEditing);

  useEffect(() => {
    loadWorlds();
    if (isEditing && id) {
      loadDocente(id);
    }
  }, [id, isEditing]);

  const loadWorlds = async () => {
    try {
      console.log('🔍 DocenteForm: Cargando mundos...');
      const data = await worldService.getActive();
      console.log('✅ DocenteForm: Mundos cargados:', data);
      console.log('📊 DocenteForm: Cantidad de mundos:', data.length);
      setWorlds(data);
    } catch (error) {
      console.error('❌ DocenteForm: Error loading worlds:', error);
    }
  };

  const loadDocente = async (docenteId: string) => {
    try {
      setLoadingData(true);
      const docente = await userService.getById(docenteId);
      if (docente) {
        setFormData({
          name: docente.name,
          email: docente.email,
          password: '', // Not used for editing
          world_id: docente.world_id || '',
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
    
    if (!formData.name.trim() || !formData.email.trim()) {
      alert('El nombre y email son obligatorios');
      return;
    }

    if (!formData.world_id) {
      alert('Debes asignar un world al docente');
      return;
    }

    try {
      setLoading(true);
      
      if (isEditing && id) {
        await userService.update(id, {
          name: formData.name,
          world_id: formData.world_id,
          is_active: formData.is_active
        });
      } else {
        // Create new docente - first create Auth user
        const userCredential = await createUserWithEmailAndPassword(
          auth,
          formData.email,
          formData.password
        );

        // Then create Firestore document with the UID
        await userService.create(userCredential.user.uid, {
          email: formData.email,
          name: formData.name,
          role: 'docente',
          world_id: formData.world_id,
          is_active: formData.is_active,
          verification_status: 'approved' // Admin-created docentes are pre-approved
        });
      }
      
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
            {isEditing ? 'Editar Docente' : 'Nuevo Docente'}
          </h1>
          <p className="text-gray-600 mt-2">
            {isEditing ? 'Actualiza la información del docente' : 'Agrega un nuevo profesor'}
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

        {/* Password - only for new docentes */}
        {!isEditing && (
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
              Contraseña inicial <span className="text-red-500">*</span>
            </label>
            <input
              type="password"
              id="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              placeholder="Contraseña segura"
              required={!isEditing}
              minLength={6}
            />
            <p className="text-sm text-gray-500 mt-1">El docente podrá cambiar la contraseña después</p>
          </div>
        )}

        {/* Mundo */}
        <div>
          <label htmlFor="world_id" className="block text-sm font-medium text-gray-700 mb-2">
            Mundo asignado <span className="text-red-500">*</span>
          </label>
          <select
            id="world_id"
            value={formData.world_id}
            onChange={(e) => setFormData({ ...formData, world_id: e.target.value })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            required
          >
            <option value="">Selecciona un mundo</option>
            {worlds.map((world) => (
              <option key={world.id} value={world.id}>
                {world.name}
              </option>
            ))}
          </select>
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
            <span>{loading ? 'Guardando...' : isEditing ? 'Actualizar' : 'Crear'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

import { useState, useEffect } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { GraduationCap, BookOpen, Globe } from 'lucide-react';
import logo from '../assets/isotipo.png';
import { worldService } from '../services/world.service';
import { userService } from '../services/user.service';
import type { World } from '../types/world.types';
import type { UserRole, CreateUserData } from '../types/user.types';

const CompleteProfile = () => {
  const navigate = useNavigate();
  const { user, refreshUserProfile } = useAuth();
  const [formData, setFormData] = useState({
    name: user?.displayName || '',
    role: '' as UserRole | '',
    world_id: '',
    // Campos adicionales para docentes (opcionales)
    employee_id: '',
    phone: '',
    notes: '',
  });
  const [worlds, setWorlds] = useState<World[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingWorlds, setLoadingWorlds] = useState(true);

  useEffect(() => {
    loadWorlds();
  }, []);

  const loadWorlds = async () => {
    try {
      const activeWorlds = await worldService.getActive();
      setWorlds(activeWorlds);
    } catch (err) {
      console.error('Error loading worlds:', err);
      setError('No se pudieron cargar los mundos disponibles');
    } finally {
      setLoadingWorlds(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.role) {
      setError('Debes seleccionar un rol (Estudiante o Docente)');
      return;
    }

    if (!formData.world_id) {
      setError('Debes seleccionar un mundo');
      return;
    }

    if (!user?.email) {
      setError('No se encontró información del usuario');
      return;
    }

    setLoading(true);

    try {
      console.log('📝 CompleteProfile: Completando perfil', {
        role: formData.role,
        world_id: formData.world_id
      });

      // Determine if user needs approval (docentes)
      const needsApproval = formData.role === 'docente';
      console.log('🔍 CompleteProfile: ¿Necesita aprobación?', needsApproval);

      // Prepare user data
      const userData: CreateUserData = {
        email: user.email!,
        name: formData.name,
        role: formData.role as UserRole,
        world_id: formData.world_id,
        is_active: !needsApproval, // false for docentes, true for estudiantes
      };

      // Add verification fields only for docentes
      if (needsApproval) {
        userData.verification_status = 'pending';
        userData.verification_data = {
          employee_id: formData.employee_id,
          phone: formData.phone,
          notes: formData.notes,
        };
      }

      // Create user profile in Firestore
      await userService.create(user.uid, userData);

      console.log('✅ CompleteProfile: Perfil creado exitosamente');

      // Refresh profile in context
      await refreshUserProfile();
      console.log('🔄 CompleteProfile: Perfil refrescado');
      
      // Navigate based on approval status
      if (needsApproval) {
        console.log('⏳ CompleteProfile: Docente necesita aprobación, redirigiendo a pending-approval');
        navigate('/pending-approval');
      } else {
        console.log('✅ CompleteProfile: Usuario aprobado, redirigiendo a dashboard');
        navigate('/dashboard');
      }
    } catch (err) {
      console.error('❌ CompleteProfile: Error completando perfil', err);
      setError(err instanceof Error ? err.message : 'Error al completar el perfil');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-gradient-soft">
      {/* Background decorative elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-72 h-72 bg-primary-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-pulse-slow"></div>
        <div className="absolute bottom-20 right-10 w-72 h-72 bg-secondary-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-pulse-slow" style={{ animationDelay: '1s' }}></div>
      </div>

      <div className="w-full max-w-md relative z-10">
        {/* Logo and Brand */}
        <div className="text-center mb-8 animate-fade-in">
          <div className="inline-block p-3 bg-white/80 backdrop-blur-sm rounded-3xl shadow-[0_2px_15px_-3px_rgba(0,0,0,0.07),0_10px_20px_-2px_rgba(0,0,0,0.04)] mb-6">
            <img 
              src={logo} 
              alt="Kairos Logo" 
              className="w-20 h-20 drop-shadow-lg"
            />
          </div>
          <h1 className="text-4xl font-black text-gray-800 mb-2">
            <span className="bg-linear-to-r from-primary-500 to-secondary-500 bg-clip-text text-transparent">
              Kairos
            </span>
          </h1>
          <p className="text-gray-600 text-sm font-medium">Completa tu perfil para continuar</p>
        </div>

        {/* Complete Profile Card */}
        <div className="card-lg">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-gray-800 mb-2">
                Casi listo, {user?.displayName?.split(' ')[0]}
              </h2>
              <p className="text-gray-600 text-sm">
                Necesitamos algunos datos más
              </p>
            </div>

            {error && (
              <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-lg animate-slide-up">
                <div className="flex items-center">
                  <svg className="w-5 h-5 text-red-500 mr-3" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  <span className="text-red-700 text-sm font-medium">{error}</span>
                </div>
              </div>
            )}

            {/* Role Selector */}
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-gray-700">
                ¿Cómo te vas a registrar?
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, role: 'estudiante' })}
                  className={`p-4 rounded-xl border-2 transition-all duration-200 flex flex-col items-center justify-center space-y-2 ${
                    formData.role === 'estudiante'
                      ? 'border-primary-500 bg-primary-50 shadow-md'
                      : 'border-gray-200 hover:border-primary-300 hover:bg-gray-50'
                  }`}
                  disabled={loading}
                >
                  <GraduationCap className={`h-8 w-8 ${formData.role === 'estudiante' ? 'text-primary-600' : 'text-gray-400'}`} />
                  <span className={`text-sm font-semibold ${formData.role === 'estudiante' ? 'text-primary-700' : 'text-gray-600'}`}>
                    Estudiante
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, role: 'docente' })}
                  className={`p-4 rounded-xl border-2 transition-all duration-200 flex flex-col items-center justify-center space-y-2 ${
                    formData.role === 'docente'
                      ? 'border-secondary-500 bg-secondary-50 shadow-md'
                      : 'border-gray-200 hover:border-secondary-300 hover:bg-gray-50'
                  }`}
                  disabled={loading}
                >
                  <BookOpen className={`h-8 w-8 ${formData.role === 'docente' ? 'text-secondary-600' : 'text-gray-400'}`} />
                  <span className={`text-sm font-semibold ${formData.role === 'docente' ? 'text-secondary-700' : 'text-gray-600'}`}>
                    Docente
                  </span>
                </button>
              </div>
            </div>

            {/* World Selector */}
            <div className="space-y-2">
              <label htmlFor="world_id" className="block text-sm font-semibold text-gray-700">
                Selecciona tu Mundo
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Globe className="h-5 w-5 text-gray-400" />
                </div>
                <select
                  id="world_id"
                  name="world_id"
                  className="input-field pl-10 appearance-none cursor-pointer"
                  value={formData.world_id}
                  onChange={handleChange}
                  required
                  disabled={loading || loadingWorlds}
                >
                  <option value="">
                    {loadingWorlds ? 'Cargando mundos...' : 'Selecciona un mundo'}
                  </option>
                  {worlds.map(world => (
                    <option key={world.id} value={world.id}>
                      {world.name} {world.description ? `- ${world.description}` : ''}
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <svg className="h-5 w-5 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Campos adicionales para Docentes */}
            {formData.role === 'docente' && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-4">
                <div className="flex items-center gap-2 mb-2">
                  <BookOpen className="w-5 h-5 text-blue-600" />
                  <h3 className="text-sm font-semibold text-blue-900">Información Adicional (Opcional)</h3>
                </div>
                <p className="text-xs text-blue-700 mb-3">
                  Como docente, tu cuenta será revisada por un administrador antes de ser activada.
                </p>
                
                <div className="space-y-2">
                  <label htmlFor="employee_id" className="block text-sm font-medium text-gray-700">
                    Código de Empleado
                  </label>
                  <input
                    type="text"
                    id="employee_id"
                    name="employee_id"
                    className="input-field"
                    value={formData.employee_id}
                    onChange={handleChange}
                    placeholder="Ej: DOC-2024-001"
                    disabled={loading}
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="phone" className="block text-sm font-medium text-gray-700">
                    Teléfono
                  </label>
                  <input
                    type="tel"
                    id="phone"
                    name="phone"
                    className="input-field"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="Ej: +1234567890"
                    disabled={loading}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              className="btn-primary w-full text-lg"
              disabled={loading || loadingWorlds}
            >
              {loading ? (
                <span className="flex items-center justify-center">
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Completando...
                </span>
              ) : (
                'Completar Perfil'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default CompleteProfile;

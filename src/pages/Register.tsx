import { useState, useEffect } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Mail, Lock, User, Chrome, GraduationCap, BookOpen, Globe, Phone, Briefcase } from 'lucide-react';
import logo from '../assets/isotipo.png';
import { worldService } from '../services/world.service';
import type { World } from '../types/world.types';

const Register = () => {
  const navigate = useNavigate();
  const { signup, loginWithGoogle } = useAuth();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: '' as 'estudiante' | 'docente' | '',
    world_id: '',
    // Campos adicionales para docentes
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
      console.log('🔍 Register: Cargando mundos...');
      const activeWorlds = await worldService.getActive();
      console.log('✅ Register: Mundos cargados:', activeWorlds);
      console.log('📊 Register: Cantidad de mundos:', activeWorlds.length);
      setWorlds(activeWorlds);
    } catch (err) {
      console.error('❌ Register: Error loading worlds:', err);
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

    if (formData.password !== formData.confirmPassword) {
      setError('Las contraseñas no coinciden');
      return;
    }

    if (formData.password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres');
      return;
    }

    setLoading(true);

    try {
      console.log('📝 Register: Iniciando registro', {
        role: formData.role,
        email: formData.email,
        world_id: formData.world_id
      });
      
      const verificationData = formData.role === 'docente' ? {
        employee_id: formData.employee_id,
        phone: formData.phone,
        notes: formData.notes,
      } : undefined;

      const result = await signup(
        formData.email, 
        formData.password, 
        formData.name, 
        formData.role, 
        formData.world_id,
        verificationData
      );

      console.log('✅ Register: Signup exitoso', result);

      // Si es docente pendiente, mostrar mensaje diferente
      if (result?.needsApproval) {
        console.log('⏳ Register: Docente necesita aprobación, redirigiendo a pending-approval');
        navigate('/pending-approval');
      } else {
        console.log('✅ Register: Usuario aprobado, redirigiendo a dashboard');
        navigate('/dashboard');
      }
    } catch (err: any) {
      console.error('❌ Register: Error en signup', err);
      setError(err.message || 'Error al registrarse');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);

    try {
      await loginWithGoogle();
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Error al iniciar sesión con Google');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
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
          <h1 className="text-4xl font-bold mb-2">
            <span className="bg-linear-to-r from-primary-500 to-secondary-500 bg-clip-text text-transparent">
              Kairos
            </span>
          </h1>
          <p className="text-gray-600 text-sm font-medium">Gestión de tiempo inteligente</p>
        </div>

        {/* Register Card */}
        <div className="card-lg">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="text-center mb-8">
              <h2 className="text-2xl font-bold text-gray-800 mb-2">
                Crea tu cuenta
              </h2>
              <p className="text-gray-600 text-sm">
                Completa tus datos para comenzar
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

            <div className="space-y-2">
              <label htmlFor="name" className="block text-sm font-semibold text-gray-700">
                Nombre Completo
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  type="text"
                  id="name"
                  name="name"
                  className="input-field pl-10"
                  placeholder="Juan Pérez"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  disabled={loading}
                />
              </div>
            </div>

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
                <Globe className="inline h-4 w-4 mr-1" />
                Selecciona tu Institución o Mundo
              </label>
              
              {loadingWorlds ? (
                <div className="input-field text-gray-500 text-sm flex items-center justify-center">
                  <svg className="animate-spin h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Cargando mundos...
                </div>
              ) : (
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Globe className="h-5 w-5 text-gray-400" />
                  </div>
                  <select
                    id="world_id"
                    name="world_id"
                    className="input-field pl-10 appearance-none"
                    value={formData.world_id}
                    onChange={handleChange}
                    required
                    disabled={loading}
                  >
                    <option value="">Selecciona un mundo...</option>
                    {worlds.map(world => (
                      <option key={world.id} value={world.id}>
                        {world.name}
                        {world.description ? ` - ${world.description}` : ''}
                      </option>
                    ))}
                  </select>
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              )}
            </div>

            {/* Campos adicionales para docentes */}
            {formData.role === 'docente' && (
              <div className="space-y-4 border-t border-gray-200 pt-4">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <p className="text-sm text-blue-800">
                    Tu cuenta será revisada por un administrador antes de activarse.
                  </p>
                </div>

                <div className="space-y-2">
                  <label htmlFor="employee_id" className="block text-sm font-semibold text-gray-700">
                    Código de Empleado (Opcional)
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Briefcase className="h-5 w-5 text-gray-400" />
                    </div>
                    <input
                      type="text"
                      id="employee_id"
                      name="employee_id"
                      className="input-field pl-10"
                      placeholder="Ej: DOC-2025-001"
                      value={formData.employee_id}
                      onChange={handleChange}
                      disabled={loading}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="phone" className="block text-sm font-semibold text-gray-700">
                    Teléfono (Opcional)
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Phone className="h-5 w-5 text-gray-400" />
                    </div>
                    <input
                      type="tel"
                      id="phone"
                      name="phone"
                      className="input-field pl-10"
                      placeholder="Ej: +51 999 999 999"
                      value={formData.phone}
                      onChange={handleChange}
                      disabled={loading}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="notes" className="block text-sm font-semibold text-gray-700">
                    Información adicional (Opcional)
                  </label>
                  <textarea
                    id="notes"
                    name="notes"
                    rows={3}
                    className="input-field resize-none"
                    placeholder="Ej: Docente del área de Ingeniería, especialidad en..."
                    value={formData.notes}
                    onChange={handleChange}
                    disabled={loading}
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="email" className="block text-sm font-semibold text-gray-700">
                Correo Electrónico
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  type="email"
                  id="email"
                  name="email"
                  className="input-field pl-10"
                  placeholder="tu@email.com"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  disabled={loading}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="password" className="block text-sm font-semibold text-gray-700">
                Contraseña
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  type="password"
                  id="password"
                  name="password"
                  className="input-field pl-10"
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={handleChange}
                  required
                  disabled={loading}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="confirmPassword" className="block text-sm font-semibold text-gray-700">
                Confirmar Contraseña
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  type="password"
                  id="confirmPassword"
                  name="confirmPassword"
                  className="input-field pl-10"
                  placeholder="••••••••"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  required
                  disabled={loading}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn-primary w-full text-lg"
              disabled={loading}
            >
              {loading ? (
                <span className="flex items-center justify-center">
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Creando cuenta...
                </span>
              ) : (
                'Crear Cuenta'
              )}
            </button>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-300"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-4 bg-white text-gray-500 font-medium">O continúa con</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              className="w-full flex items-center justify-center gap-3 px-6 py-3 border-2 border-gray-300 rounded-xl font-semibold text-gray-700 bg-white hover:bg-gray-50 hover:border-gray-400 transition-all duration-200 disabled:opacity-50"
              disabled={loading}
            >
              <Chrome className="w-5 h-5" />
              Google
            </button>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-300"></div>
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-4 bg-white text-gray-500 font-medium">¿Ya tienes una cuenta?</span>
              </div>
            </div>

            <div className="text-center">
              <Link 
                to="/login" 
                className="text-secondary-600 hover:text-secondary-700 font-semibold text-sm transition-colors duration-200 hover:underline"
              >
                Inicia sesión aquí →
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Register;

import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Clock } from 'lucide-react';

const Dashboard = () => {
  const { user, userProfile, isAdmin, isDocente, isEstudiante } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    // Redirect based on role
    if (isAdmin) {
      navigate('/admin/dashboard', { replace: true });
    } else if (isDocente) {
      navigate('/docente/dashboard', { replace: true });
    } else if (isEstudiante) {
      navigate('/estudiante/dashboard', { replace: true });
    }
  }, [isAdmin, isDocente, isEstudiante, navigate]);

  return (
    <div className="p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            ¡Bienvenido, {userProfile?.name || user?.displayName || user?.email}!
          </h1>
          <p className="text-gray-600">
            Redirigiendo a tu panel de control...
          </p>
        </div>

        {/* Welcome Card */}
        <div className="card">
          <div className="flex items-start gap-4">
            <div className="p-4 bg-primary-100 rounded-2xl">
              <Clock className="w-8 h-8 text-primary-600" />
            </div>
            <div className="flex-1">
              <h2 className="text-xl font-bold text-gray-900 mb-2">
                Sistema de Gestión de Tiempo
              </h2>
              <p className="text-gray-600 mb-4">
                Kairos está listo para ayudarte a gestionar tu tiempo de manera eficiente.
              </p>
              <div className="flex gap-3">
                <button className="btn-primary">
                  Comenzar
                </button>
                <button className="btn-ghost">
                  Explorar
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Info Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
          <div className="card">
            <div className="text-center">
              <div className="w-16 h-16 bg-primary-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl">⏱️</span>
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">
                Time Tracking
              </h3>
              <p className="text-gray-600 text-sm">
                Registra y gestiona tu tiempo de trabajo
              </p>
            </div>
          </div>

          <div className="card">
            <div className="text-center">
              <div className="w-16 h-16 bg-secondary-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl">📊</span>
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">
                Reportes
              </h3>
              <p className="text-gray-600 text-sm">
                Visualiza estadísticas y análisis
              </p>
            </div>
          </div>

          <div className="card">
            <div className="text-center">
              <div className="w-16 h-16 bg-primary-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl">🎯</span>
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">
                Proyectos
              </h3>
              <p className="text-gray-600 text-sm">
                Organiza tus tareas y proyectos
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;

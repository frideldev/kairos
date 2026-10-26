import { useAuth } from '../hooks/useAuth';
import { Clock, CheckCircle, Mail, Phone, AlertCircle } from 'lucide-react';
import logo from '../assets/isotipo.png';

const PendingApproval = () => {
  const { userProfile, logout } = useAuth();

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error('Error logging out:', error);
    }
  };

  if (!userProfile) {
    return null;
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-gradient-soft">
      {/* Background decorative elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-72 h-72 bg-primary-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-pulse-slow"></div>
        <div className="absolute bottom-20 right-10 w-72 h-72 bg-secondary-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-pulse-slow" style={{ animationDelay: '1s' }}></div>
      </div>

      <div className="w-full max-w-2xl relative z-10">
        {/* Logo */}
        <div className="text-center mb-8 animate-fade-in">
          <div className="inline-block p-3 bg-white/80 backdrop-blur-sm rounded-3xl shadow-lg mb-6">
            <img 
              src={logo} 
              alt="Kairos Logo" 
              className="w-20 h-20 drop-shadow-lg"
            />
          </div>
        </div>

        {/* Main Card */}
        <div className="card-lg">
          {/* Header with Icon */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4">
              <Clock className="w-8 h-8 text-blue-600 animate-pulse" />
            </div>
            <h1 className="text-3xl font-bold text-gray-800 mb-2">
              Cuenta en Revisión
            </h1>
            <p className="text-gray-600">
              Hola, <span className="font-semibold">{userProfile.name}</span>
            </p>
          </div>

          {/* Status Message */}
          <div className="bg-blue-50 border-l-4 border-blue-500 p-6 rounded-lg mb-6">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-6 h-6 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-blue-900 font-semibold text-lg mb-2">
                  Tu solicitud está siendo revisada
                </h2>
                <p className="text-blue-800 mb-3">
                  Has solicitado acceso como <strong>Docente</strong>. Un administrador revisará tu información y aprobará tu cuenta en las próximas <strong>24-48 horas</strong>.
                </p>
                <p className="text-blue-700 text-sm">
                  Recibirás una notificación por correo electrónico cuando tu cuenta sea aprobada.
                </p>
              </div>
            </div>
          </div>

          {/* Information Submitted */}
          <div className="space-y-4 mb-6">
            <h3 className="font-semibold text-gray-800 text-sm uppercase tracking-wide">
              Información Enviada
            </h3>
            
            <div className="grid gap-3">
              <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                <Mail className="w-5 h-5 text-gray-500" />
                <div>
                  <p className="text-xs text-gray-600">Correo Electrónico</p>
                  <p className="font-medium text-gray-800">{userProfile.email}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                <CheckCircle className="w-5 h-5 text-gray-500" />
                <div>
                  <p className="text-xs text-gray-600">Rol Solicitado</p>
                  <p className="font-medium text-gray-800">Docente</p>
                </div>
              </div>

              {userProfile.verification_data?.employee_id && (
                <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                  <CheckCircle className="w-5 h-5 text-gray-500" />
                  <div>
                    <p className="text-xs text-gray-600">Código de Empleado</p>
                    <p className="font-medium text-gray-800">{userProfile.verification_data.employee_id}</p>
                  </div>
                </div>
              )}

              {userProfile.verification_data?.phone && (
                <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                  <Phone className="w-5 h-5 text-gray-500" />
                  <div>
                    <p className="text-xs text-gray-600">Teléfono</p>
                    <p className="font-medium text-gray-800">{userProfile.verification_data.phone}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* What's Next */}
          <div className="bg-linear-to-br from-primary-50 to-secondary-50 rounded-xl p-6 mb-6">
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
              <span className="text-lg">📋</span>
              ¿Qué sigue?
            </h3>
            <ul className="space-y-2 text-sm text-gray-700">
              <li className="flex items-start gap-2">
                <span className="text-primary-600 font-bold mt-0.5">1.</span>
                <span>Un administrador revisará tus datos de registro</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary-600 font-bold mt-0.5">2.</span>
                <span>Verificará tu información con los registros institucionales</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary-600 font-bold mt-0.5">3.</span>
                <span>Recibirás un correo con la decisión (Aprobado o Rechazado)</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary-600 font-bold mt-0.5">4.</span>
                <span>Si es aprobado, podrás acceder inmediatamente al panel de docente</span>
              </li>
            </ul>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={handleLogout}
              className="btn-ghost w-full sm:w-auto"
            >
              Cerrar Sesión
            </button>
            <div className="flex-1"></div>
            <div className="text-sm text-gray-600 text-center sm:text-right">
              <p>¿Necesitas ayuda?</p>
              <a href="mailto:soporte@kairos.com" className="text-primary-600 hover:text-primary-700 font-medium">
                Contactar Soporte
              </a>
            </div>
          </div>

          {/* Footer Note */}
          <div className="mt-6 pt-6 border-t border-gray-200">
            <p className="text-xs text-gray-500 text-center">
              <strong>Nota:</strong> Si no recibes respuesta en 48 horas, por favor contacta al administrador de tu institución.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PendingApproval;

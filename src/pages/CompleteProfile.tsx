import { Link } from 'react-router-dom';
import { LogOut, Mail } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import logo from '../assets/isotipo.png';

export default function CompleteProfile() {
  const { user, logout } = useAuth();

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-soft px-4 py-12">
      <section className="card-lg relative z-10 w-full max-w-md text-center">
        <img src={logo} alt="Kairos" className="mx-auto mb-5 h-20 w-20" />
        <h1 className="text-3xl font-bold text-gray-900">Activa tu acceso con una invitación</h1>
        <p className="mt-3 text-sm text-gray-600">
          {user?.email
            ? `Has iniciado sesión como ${user.email}. Abre el enlace de invitación enviado a esta cuenta para completar tu perfil.`
            : 'Abre el enlace de invitación que te compartió tu docente o administrador para completar tu perfil.'}
        </p>
        <div className="mt-6 flex flex-col items-center gap-3">
          <Link
            to="/login"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-600 px-5 py-3 font-semibold text-white hover:bg-primary-700"
          >
            <Mail aria-hidden="true" className="h-4 w-4" />
            Ir al inicio de sesión
          </Link>
          {user && (
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900"
            >
              <LogOut aria-hidden="true" className="h-4 w-4" />
              Cambiar de cuenta
            </button>
          )}
        </div>
      </section>
    </main>
  );
}

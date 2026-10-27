import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import logo from '../assets/isotipo.png';

export default function Register() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-soft px-4 py-12">
      <section className="card-lg relative z-10 w-full max-w-md text-center">
        <img src={logo} alt="Kairos" className="mx-auto mb-5 h-20 w-20" />
        <h1 className="text-3xl font-bold text-gray-900">Únete a Kairos</h1>
        <p className="mt-3 text-sm text-gray-600">
          Las cuentas nuevas se crean mediante una invitación para asignar el rol y el curso correctos.
          Solicita tu enlace a un docente o administrador y ábrelo para crear tu cuenta.
        </p>
        <Link
          to="/login"
          className="mt-6 inline-flex items-center justify-center gap-2 rounded-lg bg-primary-600 px-5 py-3 font-semibold text-white hover:bg-primary-700"
        >
          <Mail aria-hidden="true" className="h-4 w-4" />
          Ya tengo una cuenta
        </Link>
      </section>
    </main>
  );
}

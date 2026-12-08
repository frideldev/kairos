import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Chrome, KeyRound, LogOut, Mail } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { invitationService } from '../services/invitation.service';
import type { Invitation } from '../types/invitation.types';

export default function InvitationAccept() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const { user, userProfile, loading, loadingProfile, loginWithGoogle, logout, refreshUserProfile } = useAuth();
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [createAccount, setCreateAccount] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!user || !token) {
      setInvitation(null);
      return;
    }
    let active = true;
    invitationService.getForCurrentUser(token)
      .then(result => {
        if (active) {
          setInvitation(result);
          setError('');
        }
      })
      .catch(inviteError => {
        console.error('No se pudo validar la invitación:', inviteError);
        if (active) {
          setInvitation(null);
          setError(inviteError instanceof Error
            ? inviteError.message
            : 'No se pudo validar el enlace de invitación.');
        }
      });
    return () => {
      active = false;
    };
  }, [token, user]);

  const handleAccept = async () => {
    setBusy(true);
    setError('');
    try {
      await invitationService.accept(token, name);
      if (user?.uid) {
        await refreshUserProfile(user.uid);
      }
      setSuccess(true);
    } catch (acceptError) {
      console.error('No se pudo aceptar la invitación:', acceptError);
      const code = (acceptError as { code?: string }).code;
      setError(code === 'permission-denied'
        ? 'No se pudo completar la invitación. Comprueba que estás usando el correo invitado y que el curso siga activo; si persiste, contacta a quien te invitó.'
        : acceptError instanceof Error
          ? acceptError.message
          : 'No se pudo aceptar la invitación.');
    } finally {
      setBusy(false);
    }
  };

  const handleAuthenticate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await invitationService.authenticateAndAccept(token, {
        email,
        password,
        name,
        createAccount
      });
      await refreshUserProfile(result.credential.user.uid);
      setInvitation(result.invitation);
      setSuccess(true);
    } catch (authError) {
      console.error('No se pudo iniciar sesión o aceptar la invitación:', authError);
      const code = (authError as { code?: string }).code;
      if (code === 'permission-denied') {
        setError('No se pudo completar la invitación. Comprueba que estás usando el correo invitado y que el curso siga activo; si persiste, contacta a quien te invitó.');
      } else {
        setError(authError instanceof Error ? authError.message : 'No se pudo procesar la invitación.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setBusy(true);
    setError('');
    try {
      await loginWithGoogle();
    } catch (authError) {
      console.error('No se pudo iniciar sesión con Google:', authError);
      setError(authError instanceof Error ? authError.message : 'No se pudo iniciar sesión con Google.');
    } finally {
      setBusy(false);
    }
  };

  if (loading || (user && loadingProfile)) {
    return <div className="flex min-h-screen items-center justify-center"><div className="h-12 w-12 animate-spin rounded-full border-b-2 border-primary-500" /></div>;
  }

  const roleLabel = invitation?.role === 'docente' ? 'docente' : 'estudiante';

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-soft px-4 py-10">
      <section className="w-full max-w-xl rounded-2xl border border-gray-200 bg-white p-6 shadow-xl dark:border-gray-700 dark:bg-gray-900 sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-50 text-primary-700 dark:bg-primary-900/40 dark:text-primary-200">
            {success ? <CheckCircle2 className="h-7 w-7" /> : <Mail className="h-7 w-7" />}
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            {success ? 'Invitación aceptada' : 'Invitación a Kairos'}
          </h1>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
            {success
              ? 'Tu cuenta y las asociaciones autorizadas están listas.'
              : 'Inicia sesión o crea tu cuenta con el correo destinatario para continuar.'}
          </p>
        </div>

        {error && <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">{error}</div>}

        {success ? (
          <button type="button" onClick={() => navigate('/dashboard', { replace: true })} className="w-full rounded-lg bg-primary-600 px-4 py-3 font-semibold text-white hover:bg-primary-700">
            Ir a mi espacio
          </button>
        ) : user ? (
          <div className="space-y-4">
            {invitation && (
              <div className="rounded-xl bg-gray-50 p-4 text-sm dark:bg-gray-800">
                <p><strong>Correo:</strong> {invitation.email}</p>
                <p className="mt-1"><strong>Rol:</strong> {roleLabel}</p>
                {invitation.role === 'docente'
                  ? <p className="mt-1"><strong>Mundo y espacio docente:</strong> {invitation.world_id}</p>
                  : <p className="mt-1"><strong>Curso:</strong> {invitation.course_name || invitation.course_id}</p>}
              </div>
            )}
            {!userProfile && (
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200">Nombre completo</span>
                <input value={name} onChange={event => setName(event.target.value)} minLength={2} required className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-600 dark:bg-gray-800 dark:text-white" placeholder="Tu nombre" />
              </label>
            )}
            <button type="button" disabled={!invitation || busy || (!userProfile && name.trim().length < 2)} onClick={() => void handleAccept()} className="w-full rounded-lg bg-primary-600 px-4 py-3 font-semibold text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50">
              {busy ? 'Procesando…' : `Aceptar como ${roleLabel}`}
            </button>
            <button type="button" onClick={() => void logout()} className="mx-auto flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white">
              <LogOut aria-hidden="true" className="h-4 w-4" /> Cambiar de cuenta
            </button>
          </div>
        ) : (
          <>
          <aside className="mb-5 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-100">
            <p className="font-semibold">Debes iniciar sesión para aceptar esta invitación.</p>
            <p className="mt-1">
              Usa el mismo correo al que fue enviada. Si aún no tienes cuenta, marca «Aún no tengo una cuenta» para crearla.
              Si ingresas con Google, después pulsa «Aceptar» para completar tu acceso al curso y sus misiones.
            </p>
          </aside>
          <form onSubmit={handleAuthenticate} className="space-y-4">
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200">Correo de la invitación</span>
              <input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-600 dark:bg-gray-800 dark:text-white" />
            </label>
            {createAccount && (
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200">Nombre completo</span>
                <input required minLength={2} value={name} onChange={event => setName(event.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-600 dark:bg-gray-800 dark:text-white" />
              </label>
            )}
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200">Contraseña</span>
              <span className="relative block">
                <KeyRound aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input type="password" autoComplete={createAccount ? 'new-password' : 'current-password'} required minLength={6} value={password} onChange={event => setPassword(event.target.value)} className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-10 pr-3 dark:border-gray-600 dark:bg-gray-800 dark:text-white" />
              </span>
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
              <input type="checkbox" checked={createAccount} onChange={event => setCreateAccount(event.target.checked)} />
              Aún no tengo una cuenta
            </label>
            <button type="submit" disabled={busy || !token} className="w-full rounded-lg bg-primary-600 px-4 py-3 font-semibold text-white hover:bg-primary-700 disabled:opacity-50">
              {busy ? 'Validando y aceptando…' : createAccount ? 'Crear cuenta y aceptar' : 'Iniciar sesión y aceptar'}
            </button>
          </form>
          {!createAccount && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGoogleLogin()}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-3 font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-800"
            >
              <Chrome aria-hidden="true" className="h-4 w-4" />
              Continuar con Google
            </button>
          )}
          </>
        )}
      </section>
    </main>
  );
}

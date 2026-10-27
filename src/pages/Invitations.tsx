import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Copy, Link2, Mail, RefreshCw, UserPlus } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { courseService } from '../services/course.service';
import { worldMembershipService } from '../services/world-membership.service';
import { worldService } from '../services/world.service';
import { invitationService, type CreatedInvitation } from '../services/invitation.service';
import type { Invitation } from '../types/invitation.types';
import type { Course } from '../types/course.types';
import type { World } from '../types/world.types';

const invitationStatus = (invitation: Invitation) => {
  if (invitation.status === 'accepted') return 'Aceptada';
  if (invitation.status === 'revoked') return 'Revocada';
  return invitation.expires_at.toMillis() <= Date.now() ? 'Vencida' : 'Pendiente';
};

const dateTime = (date: { toDate: () => Date }) =>
  date.toDate().toLocaleString('es');

export default function Invitations() {
  const { user, isAdmin, isDocente } = useAuth();
  const [searchParams] = useSearchParams();
  const [courses, setCourses] = useState<Course[]>([]);
  const [worlds, setWorlds] = useState<World[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [email, setEmail] = useState('');
  const [courseId, setCourseId] = useState('');
  const [worldId, setWorldId] = useState('');
  const [role, setRole] = useState<'estudiante' | 'docente'>(
    searchParams.get('role') === 'docente' ? 'docente' : 'estudiante'
  );
  const [expiresInDays, setExpiresInDays] = useState(14);
  const [created, setCreated] = useState<CreatedInvitation | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [availableCourses, currentInvitations, availableWorlds] = await Promise.all([
        isAdmin
          ? courseService.getAll()
          : isDocente
            ? courseService.getByDocenteId(user.uid)
            : Promise.resolve([]),
        invitationService.listForCurrentUser(),
        isAdmin
          ? worldService.getActive()
          : Promise.all(
              (await worldMembershipService.getByUserId(user.uid))
                .filter(membership => membership.role === 'docente' && membership.is_active)
                .map(membership => worldService.getById(membership.world_id))
            ).then(results => results.filter((world): world is World => world !== null && world.is_active))
      ]);
      setCourses(availableCourses.filter(course => course.is_active));
      setWorlds(availableWorlds);
      setInvitations(currentInvitations);
    } catch (loadError) {
      console.error('No se pudieron cargar las invitaciones:', loadError);
      setError('No fue posible cargar las invitaciones y cursos. Revisa tus permisos.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, isDocente, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const selectedCourse = useMemo(
    () => courses.find(course => course.id === courseId),
    [courses, courseId]
  );
  const selectedWorld = useMemo(
    () => worlds.find(world => world.id === worldId),
    [worlds, worldId]
  );

  const createInvitation = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setCreated(null);
    setSaving(true);
    try {
      const invitationData = isAdmin && role === 'docente'
        ? { email, role: 'docente' as const, world_id: worldId, expires_in_days: expiresInDays }
        : { email, role: 'estudiante' as const, course_id: courseId, expires_in_days: expiresInDays };
      const result = await invitationService.create(invitationData);
      setCreated(result);
      setNotice('Invitación creada. Comparte el enlace directamente con la persona invitada.');
      setEmail('');
      await load();
    } catch (createError) {
      console.error('No se pudo crear la invitación:', createError);
      setError(createError instanceof Error ? createError.message : 'No se pudo crear la invitación.');
    } finally {
      setSaving(false);
    }
  };

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setNotice('Enlace copiado.');
    } catch (copyError) {
      console.error('No se pudo copiar el enlace:', copyError);
      setError('El navegador no permitió copiar el enlace. Selecciónalo y cópialo manualmente.');
    }
  };

  const revoke = async (invitation: Invitation) => {
    if (!window.confirm(`¿Revocar la invitación enviada a ${invitation.email}?`)) return;
    setError('');
    setNotice('');
    try {
      await invitationService.revoke(invitation.id);
      setNotice('Invitación revocada.');
      await load();
    } catch (revokeError) {
      console.error('No se pudo revocar la invitación:', revokeError);
      setError(revokeError instanceof Error ? revokeError.message : 'No se pudo revocar la invitación.');
    }
  };

  if (!isAdmin && !isDocente) {
    return <p role="alert" className="rounded-xl bg-red-50 p-5 text-red-800">Esta sección es exclusiva para Admin y docentes.</p>;
  }

  if (loading) {
    return <div className="flex h-96 items-center justify-center"><div className="h-12 w-12 animate-spin rounded-full border-b-2 border-primary-500" /></div>;
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Invitaciones</h1>
        <p className="mt-2 text-gray-600 dark:text-gray-300">
          Invita docentes a un mundo y estudiantes a un curso. El enlace vence en un máximo de 30 días.
        </p>
      </header>

      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">{error}</div>}
      {notice && <div role="status" className="rounded-lg border border-green-200 bg-green-50 p-4 text-green-800 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200">{notice}</div>}

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-900">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-900 dark:text-white">
          <UserPlus aria-hidden="true" className="h-5 w-5 text-primary-600" /> Crear invitación
        </h2>
        <form onSubmit={createInvitation} className="mt-4 grid gap-4 md:grid-cols-2">
          <label>
            <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200">Correo destinatario</span>
            <input type="email" required value={email} onChange={event => setEmail(event.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-600 dark:bg-gray-800 dark:text-white" placeholder="persona@ejemplo.com" />
          </label>
          {isAdmin && (
            <label>
              <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200">Rol asignado</span>
              <select value={role} onChange={event => setRole(event.target.value as 'estudiante' | 'docente')} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-600 dark:bg-gray-800 dark:text-white">
                <option value="estudiante">Estudiante</option>
                <option value="docente">Docente</option>
              </select>
            </label>
          )}
          {isAdmin && role === 'docente' ? (
            <label>
              <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200">Mundo y espacio docente</span>
              <select required value={worldId} onChange={event => setWorldId(event.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-600 dark:bg-gray-800 dark:text-white">
                <option value="">Selecciona el mundo</option>
                {worlds.map(world => <option key={world.id} value={world.id}>{world.name}</option>)}
              </select>
              <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">
                {selectedWorld
                  ? `El docente podrá crear cursos en ${selectedWorld.name}; no se le asignarán cursos existentes.`
                  : 'La invitación concede acceso únicamente a este mundo.'}
              </span>
            </label>
          ) : (
            <label>
              <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200">Curso y alcance</span>
              <select required value={courseId} onChange={event => setCourseId(event.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-600 dark:bg-gray-800 dark:text-white">
                <option value="">Selecciona el curso</option>
                {courses.map(course => <option key={course.id} value={course.id}>{course.name}</option>)}
              </select>
              <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">
                {selectedCourse ? `Mundo asociado: ${selectedCourse.world_id}` : 'El estudiante solo accederá a este curso después de aceptar.'}
              </span>
            </label>
          )}
          <label>
            <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200">Vence en</span>
            <select value={expiresInDays} onChange={event => setExpiresInDays(Number(event.target.value))} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-600 dark:bg-gray-800 dark:text-white">
              {[1, 3, 7, 14, 30].map(days => <option key={days} value={days}>{days} días</option>)}
            </select>
          </label>
          <div className="md:col-span-2">
            <button type="submit" disabled={saving || (isAdmin && role === 'docente' ? !worldId : !courseId)} className="rounded-lg bg-primary-600 px-5 py-2 font-semibold text-white hover:bg-primary-700 disabled:opacity-50">
              {saving ? 'Creando…' : 'Crear y generar enlace'}
            </button>
          </div>
        </form>
      </section>

      {created && (
        <section className="rounded-xl border border-blue-200 bg-blue-50 p-5 dark:border-blue-900 dark:bg-blue-950/30">
          <p className="flex items-center gap-2 font-semibold text-blue-900 dark:text-blue-200"><Link2 aria-hidden="true" className="h-5 w-5" /> Enlace de invitación</p>
          <p className="mt-1 text-sm text-blue-800 dark:text-blue-300">Guarda este enlace; por seguridad no almacenamos el token para volver a mostrarlo.</p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input readOnly value={created.url} aria-label="Enlace generado" className="min-w-0 flex-1 rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm text-gray-800" />
            <button type="button" onClick={() => void copyLink(created.url)} className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800"><Copy aria-hidden="true" className="h-4 w-4" /> Copiar</button>
          </div>
        </section>
      )}

      <section className="rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-900">
        <div className="flex items-center justify-between gap-3 border-b border-gray-200 p-5 dark:border-gray-700">
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Invitaciones creadas</h2>
            <p className="text-sm text-gray-600 dark:text-gray-300">El token solo aparece al crear el enlace; para reenviar, crea una invitación nueva y revoca la anterior.</p>
          </div>
          <button type="button" onClick={() => void load()} className="rounded-lg border border-gray-300 p-2 text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-800" aria-label="Actualizar invitaciones"><RefreshCw className="h-4 w-4" /></button>
        </div>
        {invitations.length === 0 ? (
          <p className="p-5 text-sm text-gray-600 dark:text-gray-300">Todavía no hay invitaciones.</p>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {invitations.map(invitation => {
              const status = invitationStatus(invitation);
              const canRevoke = status === 'Pendiente' &&
                (isAdmin || invitation.created_by === user?.uid);
              return (
                <li key={invitation.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 font-medium text-gray-900 dark:text-white"><Mail aria-hidden="true" className="h-4 w-4 shrink-0" />{invitation.email}</p>
                    <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
                      {invitation.role === 'estudiante'
                        ? `Estudiante · ${courses.find(course => course.id === invitation.course_id)?.name ?? `Curso ${invitation.course_id}`}`
                        : `Docente · ${worlds.find(world => world.id === invitation.world_id)?.name ?? `Mundo ${invitation.world_id}`}`}
                    </p>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      {status} · vence {dateTime(invitation.expires_at)} · creador UID {invitation.created_by}
                    </p>
                  </div>
                  {canRevoke && <button type="button" onClick={() => void revoke(invitation)} className="self-start rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/30">Revocar</button>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

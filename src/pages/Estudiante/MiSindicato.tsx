import { useContext, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowRight, BookOpen, Clock3, LogOut, Trophy, Users } from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { isCourseModuleEnabled } from '../../constants/courseModules';
import { courseTeamMembershipService } from '../../services/course-team-membership.service';
import { courseService } from '../../services/course.service';
import { enrollmentService } from '../../services/enrollment.service';
import { syndicateService } from '../../services/syndicate.service';
import { userService } from '../../services/user.service';
import type { Course } from '../../types/course.types';
import type { ResolvedCourseTeamMembership, TeamMembershipRequest } from '../../types/team.types';
import type { Syndicate } from '../../types/syndicate.types';
import type { User } from '../../types/user.types';

export default function MiSindicato() {
  const authContext = useContext(AuthContext);
  if (!authContext) throw new Error('AuthContext required');
  const { user: currentUser } = authContext;
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedCourseId = searchParams.get('courseId');
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [syndicate, setSyndicate] = useState<Syndicate | null>(null);
  const [membership, setMembership] = useState<ResolvedCourseTeamMembership | null>(null);
  const [request, setRequest] = useState<TeamMembershipRequest | null>(null);
  const [members, setMembers] = useState<User[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [loadingTeam, setLoadingTeam] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [showLeaveDialog, setShowLeaveDialog] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    const loadCourses = async () => {
      if (!currentUser) {
        setCourses([]);
        setSelectedCourseId('');
        setLoadingCourses(false);
        return;
      }

      try {
        setLoadingCourses(true);
        const enrolledCourses = await courseService.getEnrolledByUserId(currentUser.uid);
        const availableCourses = enrolledCourses.filter(course =>
          isCourseModuleEnabled(course.modules, 'teams')
        );
        if (!active) return;
        setCourses(availableCourses);
        setSelectedCourseId(
          availableCourses.some(course => course.id === requestedCourseId)
            ? requestedCourseId || ''
            : availableCourses[0]?.id || ''
        );
      } catch (loadError) {
        console.error('Error loading enrolled courses for Team:', loadError);
        if (active) {
          setCourses([]);
          setError('No se pudieron cargar tus cursos. Inténtalo de nuevo más tarde.');
        }
      } finally {
        if (active) setLoadingCourses(false);
      }
    };

    void loadCourses();
    return () => { active = false; };
  }, [currentUser, requestedCourseId]);

  useEffect(() => {
    if (!selectedCourseId || !currentUser) {
      setSyndicate(null);
      setMembership(null);
      setRequest(null);
      setMembers([]);
      setLoadingTeam(false);
      return;
    }

    let active = true;
    const loadTeam = async () => {
      try {
        setLoadingTeam(true);
        setError('');
        const selectedCourse = courses.find(course => course.id === selectedCourseId);
        if (!selectedCourse) {
          throw new Error('El curso seleccionado ya no está disponible.');
        }
        const [currentMembership, currentRequest, enrollments, courseMemberships, worldUsers] =
          await Promise.all([
            courseTeamMembershipService.getForStudent(currentUser.uid, selectedCourseId),
            courseTeamMembershipService.getRequestForStudent(currentUser.uid, selectedCourseId),
            enrollmentService.getCourseEnrollments(selectedCourseId),
            courseTeamMembershipService.getForCourse(selectedCourseId),
            userService.getByWorldId(selectedCourse.world_id)
          ]);
        const currentTeam = currentMembership
          ? await syndicateService.getById(currentMembership.syndicate_id)
          : null;
        const enrolledIds = new Set(enrollments.map(enrollment => enrollment.user_id));
        const enrolledStudents = worldUsers.filter(
          profile => enrolledIds.has(profile.id) && profile.role === 'estudiante'
        );
        const membershipByUser = new Map(
          courseMemberships.map(item => [item.user_id, item])
        );
        const currentMembers = currentTeam
          ? enrolledStudents.filter(student => {
            const courseMembership = membershipByUser.get(student.id);
            if (courseMembership) {
              return courseMembership.is_active &&
                courseMembership.syndicate_id === currentTeam.id;
            }
            return student.syndicate_id === currentTeam.id;
          })
          : [];

        if (!active) return;
        setMembership(currentMembership);
        setRequest(currentRequest);
        setSyndicate(currentTeam);
        setMembers(currentMembers);
      } catch (loadError) {
        console.error('Error loading course Team:', loadError);
        if (active) {
          setError('No se pudo cargar tu Team. Comprueba tu conexión e inténtalo de nuevo.');
        }
      } finally {
        if (active) setLoadingTeam(false);
      }
    };

    void loadTeam();
    return () => { active = false; };
  }, [courses, currentUser, selectedCourseId, reloadKey]);

  const handleCourseChange = (courseId: string) => {
    setSelectedCourseId(courseId);
    setSearchParams(courseId ? { courseId } : {}, { replace: true });
  };

  const handleLeaveRequest = async () => {
    if (!currentUser || !selectedCourseId) return;
    try {
      setLeaving(true);
      setError('');
      await courseTeamMembershipService.requestLeave(currentUser.uid, selectedCourseId);
      setShowLeaveDialog(false);
      setReloadKey(value => value + 1);
    } catch (leaveError) {
      console.error('Error requesting Team exit:', leaveError);
      setError(
        leaveError instanceof Error
          ? leaveError.message
          : 'No se pudo enviar la solicitud de salida.'
      );
    } finally {
      setLeaving(false);
    }
  };

  if (loadingCourses) {
    return (
      <div className="flex min-h-80 items-center justify-center" role="status" aria-label="Cargando cursos">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-primary-500" />
      </div>
    );
  }

  const isPendingLeave = request?.status === 'pending' && request.action === 'leave';

  return (
    <div className="space-y-6 p-4 sm:p-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">Mi Team</h1>
          <p className="mt-2 text-gray-600 dark:text-gray-300">
            Tu pertenencia y actividad se gestionan por curso.
          </p>
        </div>
        {courses.length > 0 && (
          <label className="w-full sm:max-w-sm">
            <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200">Curso</span>
            <select
              value={selectedCourseId}
              onChange={event => handleCourseChange(event.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
            >
              {courses.map(course => (
                <option key={course.id} value={course.id}>{course.name}</option>
              ))}
            </select>
          </label>
        )}
      </header>

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {courses.length === 0 ? (
        <section className="rounded-xl border border-gray-200 bg-white p-10 text-center dark:border-gray-700 dark:bg-gray-800">
          <BookOpen className="mx-auto mb-4 h-12 w-12 text-gray-400" />
          <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">No tienes cursos con Teams</h2>
          <p className="mt-2 text-gray-600 dark:text-gray-300">
            Los Teams aparecerán aquí cuando tengas una matrícula activa en un curso que los utilice.
          </p>
        </section>
      ) : loadingTeam ? (
        <div className="flex min-h-64 items-center justify-center" role="status" aria-label="Cargando Team">
          <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-primary-500" />
        </div>
      ) : request?.status === 'pending' ? (
        <section className="rounded-xl border border-amber-300 bg-amber-50 p-6 dark:border-amber-800 dark:bg-amber-950/30">
          <div className="flex items-start gap-3">
            <Clock3 className="mt-0.5 h-6 w-6 text-amber-700 dark:text-amber-300" />
            <div className="flex-1">
              <h2 className="text-lg font-semibold text-amber-950 dark:text-amber-100">
                {isPendingLeave ? 'Salida pendiente de aprobación' : 'Solicitud pendiente de revisión'}
              </h2>
              <p className="mt-1 text-amber-900 dark:text-amber-200">
                {isPendingLeave
                  ? `Seguirás en ${syndicate?.name || 'tu Team'} hasta que el docente apruebe la salida.`
                  : 'El docente revisará tu solicitud antes de aplicar el cambio.'}
              </p>
              <button
                type="button"
                onClick={() => navigate(`/estudiante/sindicatos?courseId=${selectedCourseId}`)}
                className="mt-4 inline-flex items-center gap-2 font-semibold text-amber-900 underline underline-offset-2 dark:text-amber-100"
              >
                Ver Teams del curso <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>
      ) : syndicate && membership ? (
        <>
          <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <div className="bg-linear-to-br from-primary-600 to-secondary-600 p-6 text-white sm:p-8">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="mb-2 text-sm font-medium text-white/80">
                    {courses.find(course => course.id === selectedCourseId)?.name}
                  </p>
                  <h2 className="text-3xl font-bold">{syndicate.name}</h2>
                  <p className="mt-2 text-white/90">
                    {syndicate.is_active ? 'Team activo' : 'Team desactivado; puedes solicitar salir.'}
                  </p>
                </div>
                <div className="flex items-center gap-2 rounded-lg bg-white/15 px-4 py-3">
                  <Trophy className="h-5 w-5" />
                  <span className="font-semibold">{syndicate.total_xp.toLocaleString()} XP</span>
                </div>
              </div>
            </div>
            <div className="grid gap-4 p-6 sm:grid-cols-2">
              <div className="rounded-lg bg-gray-50 p-4 dark:bg-gray-900">
                <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                  <Users className="h-4 w-4" /> Miembros
                </div>
                <p className="mt-1 text-2xl font-bold text-gray-900 dark:text-gray-100">
                  {members.length} / {syndicate.max_members}
                </p>
              </div>
              <div className="rounded-lg bg-gray-50 p-4 dark:bg-gray-900">
                <p className="text-sm text-gray-600 dark:text-gray-300">Tu pertenencia</p>
                <p className="mt-1 text-base font-semibold text-gray-900 dark:text-gray-100">
                  {membership.source === 'legacy' ? 'Registro histórico (compatible)' : 'Vinculada a este curso'}
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
            <div className="border-b border-gray-200 px-6 py-4 dark:border-gray-700">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Miembros del Team</h2>
            </div>
            {members.length === 0 ? (
              <p className="p-6 text-center text-gray-600 dark:text-gray-300">No hay otros miembros matriculados para mostrar.</p>
            ) : (
              <ul className="divide-y divide-gray-200 dark:divide-gray-700">
                {members.map(member => (
                  <li key={member.id} className="flex items-center gap-3 px-6 py-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-100 font-semibold text-primary-700 dark:bg-primary-900/50 dark:text-primary-200">
                      {member.name.charAt(0).toUpperCase()}
                    </div>
                    <span className="font-medium text-gray-900 dark:text-gray-100">
                      {member.name}{member.id === currentUser?.uid ? ' (Tú)' : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
            <button
              type="button"
              onClick={() => navigate(`/estudiante/sindicatos?courseId=${selectedCourseId}`)}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-3 font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-800"
            >
              Solicitar cambio de Team <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowLeaveDialog(true)}
              disabled={isPendingLeave}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-300 px-4 py-3 font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/30"
            >
              <LogOut className="h-4 w-4" /> Solicitar salida
            </button>
          </div>
        </>
      ) : (
        <section className="rounded-xl border border-gray-200 bg-white p-10 text-center dark:border-gray-700 dark:bg-gray-800">
          <Users className="mx-auto mb-4 h-12 w-12 text-gray-400" />
          <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Aún no perteneces a un Team en este curso</h2>
          {request?.status === 'rejected' && request.rejection_reason && (
            <p className="mx-auto mt-2 max-w-xl text-sm text-gray-600 dark:text-gray-300">
              Motivo de rechazo: {request.rejection_reason}
            </p>
          )}
          <button
            type="button"
            onClick={() => navigate(`/estudiante/sindicatos?courseId=${selectedCourseId}`)}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-primary-600 px-5 py-3 font-semibold text-white hover:bg-primary-700"
          >
            Explorar Teams <ArrowRight className="h-4 w-4" />
          </button>
        </section>
      )}

      {showLeaveDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="presentation">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-team-title"
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-gray-800"
          >
            <h2 id="leave-team-title" className="text-xl font-bold text-gray-900 dark:text-gray-100">
              ¿Solicitar salida del Team?
            </h2>
            <p className="mt-3 text-gray-600 dark:text-gray-300">
              Seguirás perteneciendo a <strong>{syndicate?.name}</strong> hasta que el docente apruebe la solicitud.
            </p>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setShowLeaveDialog(false)}
                disabled={leaving}
                className="flex-1 rounded-lg border border-gray-300 px-4 py-3 text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleLeaveRequest}
                disabled={leaving}
                className="flex-1 rounded-lg bg-red-600 px-4 py-3 font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {leaving ? 'Enviando...' : 'Enviar solicitud'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

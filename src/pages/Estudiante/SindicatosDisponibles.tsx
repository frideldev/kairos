import { useContext, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Check,
  Clock3,
  Search,
  Trophy,
  Users,
  X
} from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { courseTeamMembershipService } from '../../services/course-team-membership.service';
import { courseService } from '../../services/course.service';
import { enrollmentService } from '../../services/enrollment.service';
import { syndicateService } from '../../services/syndicate.service';
import { userService } from '../../services/user.service';
import { isCourseModuleEnabled } from '../../constants/courseModules';
import type { Course } from '../../types/course.types';
import type { Syndicate } from '../../types/syndicate.types';
import type { CourseTeamMembership, TeamMembershipRequest } from '../../types/team.types';
import type { User } from '../../types/user.types';

export default function SindicatosDisponibles() {
  const authContext = useContext(AuthContext);
  if (!authContext) throw new Error('AuthContext required');
  const { user: currentUser } = authContext;
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedCourseId = searchParams.get('courseId');
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [teams, setTeams] = useState<Syndicate[]>([]);
  const [currentMembership, setCurrentMembership] = useState<CourseTeamMembership | null>(null);
  const [currentRequest, setCurrentRequest] = useState<TeamMembershipRequest | null>(null);
  const [classmates, setClassmates] = useState<User[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [loadingTeams, setLoadingTeams] = useState(false);
  const [processingTeamId, setProcessingTeamId] = useState<string | null>(null);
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
        setError('');
        const enrolledCourses = await courseService.getEnrolledByUserId(currentUser.uid);
        const availableCourses = enrolledCourses.filter(course =>
          isCourseModuleEnabled(course.modules, 'teams')
        );
        if (!active) return;
        setCourses(availableCourses);
        const selected = availableCourses.some(course => course.id === requestedCourseId)
          ? requestedCourseId || ''
          : availableCourses[0]?.id || '';
        setSelectedCourseId(selected);
      } catch (loadError) {
        console.error('Error loading enrolled courses for Teams:', loadError);
        if (active) {
          setError('No se pudieron cargar tus cursos. Inténtalo de nuevo más tarde.');
          setCourses([]);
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
      setTeams([]);
      setCurrentMembership(null);
      setCurrentRequest(null);
      setClassmates([]);
      setLoadingTeams(false);
      return;
    }

    let active = true;
    const loadCourseTeams = async () => {
      try {
        setLoadingTeams(true);
        setError('');
        const selectedCourse = courses.find(course => course.id === selectedCourseId);
        if (!selectedCourse) {
          throw new Error('El curso seleccionado ya no está disponible.');
        }
        const [courseTeams, memberships, membership, request, enrollments, worldUsers] = await Promise.all([
          syndicateService.getByCourseId(selectedCourseId),
          courseTeamMembershipService.getForCourse(selectedCourseId),
          courseTeamMembershipService.getForStudent(currentUser.uid, selectedCourseId),
          courseTeamMembershipService.getRequestForStudent(currentUser.uid, selectedCourseId),
          enrollmentService.getCourseEnrollments(selectedCourseId),
          userService.getByWorldId(selectedCourse.world_id)
        ]);
        const enrolledIds = new Set(enrollments.map(enrollment => enrollment.user_id));
        const students = worldUsers.filter(
          profile => enrolledIds.has(profile.id) && profile.role === 'estudiante'
        );
        const membershipByUser = new Map(memberships.map(item => [item.user_id, item]));
        const teamIds = new Set(courseTeams.map(team => team.id));
        const counts = new Map(courseTeams.map(team => [team.id, 0]));

        memberships.forEach(item => {
          if (item.is_active && counts.has(item.syndicate_id)) {
            counts.set(item.syndicate_id, (counts.get(item.syndicate_id) || 0) + 1);
          }
        });
        students.forEach(student => {
          if (membershipByUser.has(student.id)) return;
          if (student.syndicate_id && teamIds.has(student.syndicate_id)) {
            counts.set(
              student.syndicate_id,
              (counts.get(student.syndicate_id) || 0) + 1
            );
          }
        });
        const eligibleClassmates = students.filter(student => {
          if (student.id === currentUser.uid) return false;
          const item = membershipByUser.get(student.id);
          if (item) return item.is_active !== true;
          return !student.syndicate_id || !teamIds.has(student.syndicate_id);
        });

        if (!active) return;
        setTeams(courseTeams
          .filter(team => team.is_active !== false)
          .map(team => ({ ...team, member_count: counts.get(team.id) || 0 })));
        setCurrentMembership(membership);
        setCurrentRequest(request);
        setClassmates(eligibleClassmates);
        setSelectedStudentIds([]);
      } catch (loadError) {
        console.error('Error loading Teams for course:', loadError);
        if (active) {
          setError('No se pudieron cargar los Teams de este curso. Comprueba tu conexión e inténtalo de nuevo.');
        }
      } finally {
        if (active) setLoadingTeams(false);
      }
    };

    void loadCourseTeams();
    return () => { active = false; };
  }, [courses, currentUser, selectedCourseId, reloadKey]);

  const handleCourseChange = (courseId: string) => {
    setSelectedCourseId(courseId);
    setSearchParams(courseId ? { courseId } : {}, { replace: true });
  };

  const handleRequestJoin = async (team: Syndicate) => {
    if (!currentUser || !selectedCourseId) return;
    try {
      setProcessingTeamId(team.id);
      setError('');
      const proposedIds = currentMembership
        ? [currentUser.uid]
        : [currentUser.uid, ...selectedStudentIds];
      await courseTeamMembershipService.requestJoin(
        currentUser.uid,
        selectedCourseId,
        team.id,
        proposedIds
      );
      setSelectedStudentIds([]);
      setReloadKey(value => value + 1);
    } catch (requestError) {
      console.error('Error creating Team request:', requestError);
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo enviar la solicitud. Inténtalo de nuevo.'
      );
    } finally {
      setProcessingTeamId(null);
    }
  };

  const handleCancelRequest = async () => {
    if (!currentUser || !selectedCourseId) return;
    try {
      setError('');
      await courseTeamMembershipService.cancelRequest(currentUser.uid, selectedCourseId);
      setReloadKey(value => value + 1);
    } catch (cancelError) {
      console.error('Error cancelling Team request:', cancelError);
      setError(
        cancelError instanceof Error
          ? cancelError.message
          : 'No se pudo cancelar la solicitud.'
      );
    }
  };

  const toggleClassmate = (studentId: string) => {
    setSelectedStudentIds(current =>
      current.includes(studentId)
        ? current.filter(id => id !== studentId)
        : current.length < 9
          ? [...current, studentId]
          : current
    );
  };

  const filteredTeams = teams.filter(team =>
    team.name.toLowerCase().includes(searchTerm.trim().toLowerCase())
  );
  const currentTeam = teams.find(team => team.id === currentMembership?.syndicate_id);

  if (loadingCourses) {
    return (
      <div className="flex min-h-80 items-center justify-center" role="status" aria-label="Cargando cursos">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-primary-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 sm:p-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">Teams del curso</h1>
          <p className="mt-2 text-gray-600 dark:text-gray-300">
            Envía una solicitud para unirte o cambiar de Team. El docente debe aprobarla.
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
      ) : (
        <>
          {loadingTeams ? (
            <div className="flex min-h-64 items-center justify-center" role="status" aria-label="Cargando Teams">
              <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-primary-500" />
            </div>
          ) : (
            <>
              {currentMembership && (
                <section className="flex flex-col gap-4 rounded-xl border border-primary-200 bg-primary-50 p-5 dark:border-primary-900 dark:bg-primary-950/30 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold text-primary-900 dark:text-primary-100">
                      Tu Team actual: {currentTeam?.name || 'Team del curso'}
                    </p>
                    <p className="mt-1 text-sm text-primary-800 dark:text-primary-200">
                      Puedes solicitar cambiarte a otro Team; el cambio requiere aprobación docente.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/estudiante/sindicato?courseId=${selectedCourseId}`)}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-primary-300 px-4 py-2 font-medium text-primary-800 hover:bg-primary-100 dark:border-primary-700 dark:text-primary-100 dark:hover:bg-primary-900/50"
                  >
                    Ver mi Team <ArrowRight className="h-4 w-4" />
                  </button>
                </section>
              )}

              {currentRequest?.status === 'pending' && (
                <section className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-5 dark:border-amber-800 dark:bg-amber-950/30 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <Clock3 className="mt-0.5 h-5 w-5 text-amber-700 dark:text-amber-300" />
                    <div>
                      <p className="font-semibold text-amber-900 dark:text-amber-100">Solicitud pendiente de revisión</p>
                      <p className="text-sm text-amber-800 dark:text-amber-200">
                        El docente revisará tu solicitud antes de aplicar el cambio.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCancelRequest}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-amber-400 px-4 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:text-amber-100 dark:hover:bg-amber-900/40"
                  >
                    <X className="h-4 w-4" /> Cancelar solicitud
                  </button>
                </section>
              )}

              {currentRequest?.status === 'rejected' && currentRequest.rejection_reason && (
                <p className="rounded-lg border border-gray-200 bg-white p-4 text-sm text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200">
                  Motivo de rechazo: {currentRequest.rejection_reason}
                </p>
              )}

              {!currentMembership && classmates.length > 0 && currentRequest?.status !== 'pending' && (
                <details className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
                  <summary className="cursor-pointer font-semibold text-gray-900 dark:text-gray-100">
                    Proponer compañeros ({selectedStudentIds.length}/9)
                  </summary>
                  <p className="mb-3 mt-2 text-sm text-gray-600 dark:text-gray-300">
                    La solicitud incluirá a estas personas y solo se completará después de la aprobación docente.
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {classmates.map(classmate => (
                      <label key={classmate.id} className="flex items-center gap-2 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-800 dark:bg-gray-900 dark:text-gray-200">
                        <input
                          type="checkbox"
                          checked={selectedStudentIds.includes(classmate.id)}
                          onChange={() => toggleClassmate(classmate.id)}
                          disabled={!selectedStudentIds.includes(classmate.id) && selectedStudentIds.length >= 9}
                          className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                        />
                        {classmate.name}
                      </label>
                    ))}
                  </div>
                </details>
              )}

              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={event => setSearchTerm(event.target.value)}
                  placeholder="Buscar Team por nombre..."
                  aria-label="Buscar Team por nombre"
                  className="w-full rounded-lg border border-gray-300 bg-white py-3 pl-10 pr-4 text-gray-900 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
                />
              </div>

              {filteredTeams.length === 0 ? (
                <section className="rounded-xl border border-gray-200 bg-white p-10 text-center dark:border-gray-700 dark:bg-gray-800">
                  <Users className="mx-auto mb-4 h-12 w-12 text-gray-400" />
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                    {searchTerm ? 'No encontramos Teams con ese nombre' : 'Aún no hay Teams disponibles'}
                  </h2>
                  <p className="mt-2 text-gray-600 dark:text-gray-300">
                    {searchTerm ? 'Prueba con otro término de búsqueda.' : 'El docente todavía no ha creado Teams activos para este curso.'}
                  </p>
                </section>
              ) : (
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {filteredTeams.map(team => {
                    const count = team.member_count || 0;
                    const capacity = team.max_members > 0 ? team.max_members : 1;
                    const isFull = count >= capacity;
                    const isCurrentTeam = team.id === currentMembership?.syndicate_id;
                    const requestBlocked = currentRequest?.status === 'pending';
                    const isProcessing = processingTeamId === team.id;

                    return (
                      <article key={team.id} className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition-shadow hover:shadow-md dark:border-gray-700 dark:bg-gray-800">
                        <div className="bg-linear-to-br from-primary-600 to-secondary-600 p-5 text-white">
                          <div className="flex items-center justify-between">
                            <Users className="h-8 w-8" />
                            <span className="inline-flex items-center gap-1 text-sm font-semibold">
                              <Trophy className="h-4 w-4" /> {team.total_xp.toLocaleString()} XP
                            </span>
                          </div>
                          <h2 className="mt-4 text-xl font-bold">{team.name}</h2>
                        </div>
                        <div className="space-y-4 p-5">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-600 dark:text-gray-300">Miembros</span>
                            <span className="font-semibold text-gray-900 dark:text-gray-100">{count} / {team.max_members}</span>
                          </div>
                          <div
                            className="h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"
                            role="progressbar"
                            aria-label={`Cupo de ${team.name}`}
                            aria-valuenow={Math.min(count, team.max_members)}
                            aria-valuemin={0}
                            aria-valuemax={team.max_members}
                          >
                            <div
                              className={`h-full rounded-full ${isFull ? 'bg-amber-500' : 'bg-primary-500'}`}
                              style={{ width: `${Math.min(100, (count / capacity) * 100)}%` }}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRequestJoin(team)}
                            disabled={isFull || isCurrentTeam || requestBlocked || processingTeamId !== null}
                            className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-3 font-semibold text-white transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600 dark:disabled:bg-gray-700 dark:disabled:text-gray-400"
                          >
                            {isProcessing ? 'Enviando...' : isCurrentTeam ? 'Tu Team actual' : isFull ? 'Team completo' : currentMembership ? 'Solicitar cambio' : 'Solicitar ingreso'}
                            {!isProcessing && !isCurrentTeam && !isFull && <ArrowRight className="h-4 w-4" />}
                          </button>
                          {currentRequest?.status === 'approved' && isCurrentTeam && (
                            <p className="flex items-center justify-center gap-1 text-sm text-green-700 dark:text-green-300">
                              <Check className="h-4 w-4" /> Solicitud aprobada
                            </p>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

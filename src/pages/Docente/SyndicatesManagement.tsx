import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Users, 
  Plus,
  Edit,
  Trophy,
  Copy,
  Check,
  CheckCircle,
  XCircle,
  UserRound,
  Power
} from 'lucide-react';
import { courseService } from '../../services/course.service';
import { syndicateService } from '../../services/syndicate.service';
import { courseTeamMembershipService } from '../../services/course-team-membership.service';
import { enrollmentService } from '../../services/enrollment.service';
import { userService } from '../../services/user.service';
import { useAuth } from '../../hooks/useAuth';
import type { Course } from '../../types/course.types';
import type { Syndicate } from '../../types/syndicate.types';
import type { TeamMembershipRequest } from '../../types/team.types';
import type { User } from '../../types/user.types';

export default function SyndicatesManagement() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: authUser } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [syndicates, setSyndicates] = useState<Syndicate[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [teamMembers, setTeamMembers] = useState<Record<string, User[]>>({});
  const [pendingRequests, setPendingRequests] = useState<TeamMembershipRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(null);
  const [processingMembershipChange, setProcessingMembershipChange] = useState<string | null>(null);
  const [selectedStudentByTeam, setSelectedStudentByTeam] = useState<Record<string, string>>({});
  const [showForm, setShowForm] = useState(false);
  const [editingSyndicate, setEditingSyndicate] = useState<Syndicate | null>(null);
  const [showMembers, setShowMembers] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    max_members: 5
  });

  useEffect(() => {
    if (id) {
      loadData(id);
    }
  }, [id]);

  const loadData = async (courseId: string) => {
    try {
      setLoading(true);
      setLoadError('');
      
      const courseData = await courseService.getById(courseId);
      setCourse(courseData);

      if (!courseData) return;

      await courseTeamMembershipService.ensureMemberCounters(courseId);
      const [syndicatesData, enrollments, memberships, requests] = await Promise.all([
        syndicateService.getByCourseId(courseId),
        enrollmentService.getCourseEnrollments(courseId),
        courseTeamMembershipService.getForCourse(courseId),
        courseTeamMembershipService.getPendingRequestsForCourse(courseId)
      ]);
      const roster = await Promise.all(
        enrollments.map(enrollment => userService.getById(enrollment.user_id))
      );
      const studentsList = roster.filter(
        (student): student is User => student !== null && student.role === 'estudiante'
      );
      const membershipByUser = new Map(memberships.map(membership => [
        membership.user_id,
        membership
      ]));
      const membersByTeam: Record<string, User[]> = {};

      syndicatesData.forEach(team => {
        membersByTeam[team.id] = studentsList.filter(student => {
          const membership = membershipByUser.get(student.id);
          if (membership) {
            return membership.is_active && membership.syndicate_id === team.id;
          }
          return student.syndicate_id === team.id;
        });
      });

      setSyndicates(syndicatesData.map(team => ({
        ...team,
        member_count: membersByTeam[team.id].length
      })));
      setStudents(studentsList);
      setTeamMembers(membersByTeam);
      setPendingRequests(requests);

    } catch (error) {
      console.error('Error loading data:', error);
      setLoadError('No se pudieron cargar los Teams y las solicitudes del curso.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim() || !id) {
      setActionError('El nombre del Team es obligatorio.');
      return;
    }
    if (
      !Number.isInteger(formData.max_members) ||
      formData.max_members < 2 ||
      formData.max_members > 10
    ) {
      setActionError('El cupo debe ser un número entero entre 2 y 10.');
      return;
    }
    if (
      editingSyndicate &&
      formData.max_members < (editingSyndicate.member_count || 0)
    ) {
      setActionError('El cupo no puede ser menor que los miembros actuales.');
      return;
    }

    try {
      setActionError('');
      if (editingSyndicate) {
        await syndicateService.update(editingSyndicate.id, {
          name: formData.name,
          max_members: formData.max_members
        });
      } else {
        await syndicateService.create({
          course_id: id,
          name: formData.name,
          max_members: formData.max_members,
          total_xp: 0,
          is_active: true
        });
      }
      
      await loadData(id);
      setShowForm(false);
      setEditingSyndicate(null);
      setFormData({ name: '', max_members: 5 });
    } catch (error) {
      console.error('Error saving syndicate:', error);
      setActionError('No se pudo guardar el Team. Comprueba el nombre, el cupo y tus permisos.');
    }
  };

  const handleEdit = (syndicate: Syndicate) => {
    setEditingSyndicate(syndicate);
    setFormData({
      name: syndicate.name,
      max_members: syndicate.max_members
    });
    setShowForm(true);
  };

  const handleReviewRequest = async (
    request: TeamMembershipRequest,
    approve: boolean
  ) => {
    if (!id || !authUser?.uid) {
      setActionError('No se pudo identificar tu sesión docente.');
      return;
    }

    try {
      setActionError('');
      setProcessingRequestId(request.id);
      if (approve) {
        await courseTeamMembershipService.approveRequest(
          request.user_id,
          id,
          authUser.uid
        );
      } else {
        await courseTeamMembershipService.rejectRequest(
          request.user_id,
          id,
          authUser.uid
        );
      }
      await loadData(id);
    } catch (error) {
      console.error('Error reviewing Team request:', error);
      setActionError(
        error instanceof Error
          ? error.message
          : 'No se pudo procesar la solicitud. Inténtalo de nuevo.'
      );
    } finally {
      setProcessingRequestId(null);
    }
  };

  const toggleTeamActive = async (team: Syndicate) => {
    try {
      setActionError('');
      await syndicateService.update(team.id, { is_active: !team.is_active });
      if (id) await loadData(id);
    } catch (error) {
      console.error('Error changing Team status:', error);
      setActionError('No se pudo cambiar el estado del Team.');
    }
  };

  const handleAssignStudent = async (team: Syndicate) => {
    const studentId = selectedStudentByTeam[team.id];
    if (!id || !authUser?.uid || !studentId) {
      setActionError('Selecciona un estudiante matriculado para asignarlo.');
      return;
    }

    try {
      setActionError('');
      setProcessingMembershipChange(`${team.id}:${studentId}`);
      await courseTeamMembershipService.assignStudent(studentId, id, team.id, authUser.uid);
      setSelectedStudentByTeam(previous => ({ ...previous, [team.id]: '' }));
      await loadData(id);
    } catch (error) {
      console.error('Error assigning student to Team:', error);
      setActionError(
        error instanceof Error
          ? error.message
          : 'No se pudo asignar al estudiante al Team.'
      );
    } finally {
      setProcessingMembershipChange(null);
    }
  };

  const handleRemoveStudent = async (team: Syndicate, student: User) => {
    if (!id || !authUser?.uid) {
      setActionError('No se pudo identificar tu sesión docente.');
      return;
    }

    try {
      setActionError('');
      setProcessingMembershipChange(`${team.id}:${student.id}`);
      await courseTeamMembershipService.removeStudent(
        student.id,
        id,
        team.id,
        authUser.uid
      );
      await loadData(id);
    } catch (error) {
      console.error('Error removing student from Team:', error);
      setActionError(
        error instanceof Error
          ? error.message
          : 'No se pudo retirar al estudiante del Team.'
      );
    } finally {
      setProcessingMembershipChange(null);
    }
  };

  const copyInviteCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-600 mb-4">Curso no encontrado</p>
        <button
          onClick={() => navigate('/docente/cursos')}
          className="bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600"
        >
          Volver a cursos
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-start space-x-4">
          <button
            onClick={() => navigate(`/docente/cursos/${id}`)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors mt-1"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">Gestión de Teams</h1>
            <p className="text-gray-600 mt-2">Curso: {course.name}</p>
          </div>
        </div>
        <button
          onClick={() => {
            setEditingSyndicate(null);
            setFormData({ name: '', max_members: 5 });
            setShowForm(true);
          }}
          className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
        >
          <Plus className="w-5 h-5" />
          <span>Nuevo Team</span>
        </button>
      </div>

      {(loadError || actionError) && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
        >
          {actionError || loadError}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-300 mb-1">Teams del curso</p>
              <p className="text-3xl font-bold text-gray-900">{syndicates.length}</p>
            </div>
            <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
              <Users className="w-6 h-6 text-orange-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-300 mb-1">Estudiantes matriculados</p>
              <p className="text-3xl font-bold text-gray-900">{students.length}</p>
            </div>
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <Users className="w-6 h-6 text-purple-600" />
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-300 mb-1">Solicitudes pendientes</p>
              <p className="text-3xl font-bold text-gray-900 dark:text-gray-100">{pendingRequests.length}</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/40 rounded-lg flex items-center justify-center">
              <UserRound className="w-6 h-6 text-blue-600 dark:text-blue-300" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">XP Total</p>
              <p className="text-3xl font-bold text-gray-900">
                {syndicates.reduce((sum, s) => sum + s.total_xp, 0)}
              </p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <Trophy className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>
      </div>

      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Solicitudes de estudiantes</h2>
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Las altas, cambios y salidas se aplican solo después de tu aprobación.
            </p>
          </div>
          <span className="rounded-full bg-primary-50 px-3 py-1 text-sm font-medium text-primary-700 dark:bg-primary-900/40 dark:text-primary-200">
            {pendingRequests.length}
          </span>
        </div>
        {pendingRequests.length === 0 ? (
          <p className="rounded-lg bg-gray-50 px-4 py-6 text-center text-sm text-gray-600 dark:bg-gray-900 dark:text-gray-300">
            No hay solicitudes pendientes para este curso.
          </p>
        ) : (
          <div className="space-y-3">
            {pendingRequests.map(request => {
              const team = syndicates.find(item => item.id === request.syndicate_id);
              const studentIds = request.action === 'leave'
                ? [request.user_id]
                : request.proposed_member_ids;
              const names = studentIds.map(studentId =>
                students.find(student => student.id === studentId)?.name || studentId
              );
              const actionLabel = request.action === 'leave'
                ? 'solicita salir de'
                : request.action === 'change'
                  ? 'solicita cambiarse a'
                  : 'solicita ingresar a';

              return (
                <article
                  key={`${request.user_id}-${request.id}`}
                  className="flex flex-col gap-4 rounded-lg border border-gray-200 p-4 dark:border-gray-700 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium text-gray-900 dark:text-gray-100">
                      {names.join(', ')} {actionLabel} <span className="font-semibold">{team?.name || 'Team no disponible'}</span>
                    </p>
                    {request.action === 'join' && request.proposed_member_ids.length > 1 && (
                      <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
                        Solicitud conjunta: {request.proposed_member_ids.length} estudiantes.
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={() => handleReviewRequest(request, false)}
                      disabled={processingRequestId !== null}
                      className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
                    >
                      <XCircle className="h-4 w-4" />
                      Rechazar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReviewRequest(request, true)}
                      disabled={processingRequestId !== null}
                      className="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
                    >
                      <CheckCircle className="h-4 w-4" />
                      {processingRequestId === request.id ? 'Procesando...' : 'Aprobar'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Teams */}
      {syndicates.length === 0 ? (
        <div className="rounded-lg bg-white p-12 text-center shadow dark:bg-gray-800">
          <Users className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">Aún no hay Teams</h3>
          <p className="text-gray-600 dark:text-gray-300 mb-6">Crea un Team para organizar a los estudiantes de este curso.</p>
          <button
            onClick={() => setShowForm(true)}
            className="bg-primary-500 text-white px-6 py-2 rounded-lg hover:bg-primary-600"
          >
            Crear Team
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {syndicates.map((syndicate) => {
            const assignedStudentIds = new Set(
              Object.values(teamMembers).flat().map(member => member.id)
            );
            const availableStudents = students.filter(
              student => student.is_active && !assignedStudentIds.has(student.id)
            );

            return (
            <div key={syndicate.id} className="rounded-lg bg-white shadow transition-shadow hover:shadow-lg dark:bg-gray-800">
              {/* Header */}
              <div className={`bg-linear-to-br p-6 text-white ${
                syndicate.is_active
                  ? 'from-orange-500 to-orange-600'
                  : 'from-gray-500 to-gray-600'
              }`}>
                <div className="flex items-start justify-between mb-4">
                  <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center">
                    <Users className="w-6 h-6" />
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleEdit(syndicate)}
                      title="Editar Team"
                      className="p-1 hover:bg-white/20 rounded transition-colors"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => toggleTeamActive(syndicate)}
                      title={syndicate.is_active ? 'Desactivar Team' : 'Activar Team'}
                      className="p-1 hover:bg-white/20 rounded transition-colors"
                    >
                      <Power className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <h3 className="text-xl font-bold mb-2">{syndicate.name}</h3>
                <div className="flex items-center space-x-4 text-sm">
                  <span className="flex items-center space-x-1">
                    <Users className="w-4 h-4" />
                    <span>{syndicate.member_count || 0}/{syndicate.max_members}</span>
                  </span>
                  <span className="flex items-center space-x-1">
                    <Trophy className="w-4 h-4" />
                    <span>{syndicate.total_xp} XP</span>
                  </span>
                </div>
                <span className="mt-3 inline-flex rounded-full bg-white/20 px-2 py-1 text-xs">
                  {syndicate.is_active ? 'Activo' : 'Inactivo'}
                </span>
              </div>

              {/* Invite Code */}
              <div className="p-4 bg-gray-50 border-b border-gray-200">
                <p className="text-xs text-gray-600 mb-1">Código de Invitación</p>
                <div className="flex items-center space-x-2">
                  <code className="flex-1 px-3 py-2 bg-white border border-gray-300 rounded text-sm font-mono">
                    {syndicate.invite_code}
                  </code>
                  <button
                    onClick={() => copyInviteCode(syndicate.invite_code)}
                    className="p-2 text-secondary-600 hover:bg-secondary-50 rounded transition-colors"
                    title="Copiar código"
                  >
                    {copiedCode === syndicate.invite_code ? (
                      <Check className="w-4 h-4 text-green-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Members */}
              <div className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                    Miembros ({teamMembers[syndicate.id]?.length || 0})
                  </h4>
                  <button
                    onClick={() => setShowMembers(showMembers === syndicate.id ? null : syndicate.id)}
                    className="text-sm font-medium text-primary-600 hover:text-primary-700"
                  >
                    {showMembers === syndicate.id ? 'Ocultar' : 'Ver miembros'}
                  </button>
                </div>

                {showMembers === syndicate.id && (
                  <div className="space-y-2">
                    {(teamMembers[syndicate.id] || []).length === 0 ? (
                      <p className="text-sm text-gray-500 dark:text-gray-400">Este Team aún no tiene miembros.</p>
                    ) : (
                      (teamMembers[syndicate.id] || []).map(member => (
                        <div
                          key={member.id}
                          className="flex items-center justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2 dark:bg-gray-900"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-100 text-sm font-semibold text-primary-700 dark:bg-primary-900/50 dark:text-primary-200">
                              {member.name.charAt(0).toUpperCase()}
                            </div>
                            <span className="truncate text-sm text-gray-800 dark:text-gray-200">{member.name}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveStudent(syndicate, member)}
                            disabled={processingMembershipChange !== null}
                            aria-label={`Retirar a ${member.name} de ${syndicate.name}`}
                            className="shrink-0 rounded px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50 dark:text-red-300 dark:hover:bg-red-950/40"
                          >
                            {processingMembershipChange === `${syndicate.id}:${member.id}` ? 'Procesando...' : 'Retirar'}
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
                {showMembers === syndicate.id && (
                  <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <label className="sr-only" htmlFor={`assign-student-${syndicate.id}`}>
                      Estudiante para asignar a {syndicate.name}
                    </label>
                    <select
                      id={`assign-student-${syndicate.id}`}
                      value={selectedStudentByTeam[syndicate.id] || ''}
                      onChange={event => setSelectedStudentByTeam(previous => ({
                        ...previous,
                        [syndicate.id]: event.target.value
                      }))}
                      disabled={!syndicate.is_active || availableStudents.length === 0 || processingMembershipChange !== null}
                      className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 disabled:opacity-60 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
                    >
                      <option value="">
                        {availableStudents.length > 0 ? 'Asignar estudiante matriculado…' : 'No hay estudiantes disponibles'}
                      </option>
                      {availableStudents.map(student => (
                        <option key={student.id} value={student.id}>{student.name}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleAssignStudent(syndicate)}
                      disabled={
                        !syndicate.is_active ||
                        !selectedStudentByTeam[syndicate.id] ||
                        processingMembershipChange !== null ||
                        (syndicate.member_count || 0) >= syndicate.max_members
                      }
                      className="rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Asignar
                    </button>
                  </div>
                )}
              </div>

              {/* Stats */}
              <div className="px-4 pb-4">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-900">
                    <p className="text-xs text-gray-600">Ranking</p>
                    <p className="text-lg font-bold text-gray-900">-</p>
                  </div>
                  <div className="rounded-lg bg-gray-50 p-3 dark:bg-gray-900">
                    <p className="text-xs text-gray-600 dark:text-gray-400">Cupo disponible</p>
                    <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
                      {Math.max(0, syndicate.max_members - (syndicate.member_count || 0))}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          );
          })}
        </div>
      )}

      {/* Create/Edit Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 className="text-xl font-semibold text-gray-900 mb-4">
              {editingSyndicate ? 'Editar Team' : 'Nuevo Team'}
            </h3>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Nombre del Team <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="Ej: Los Innovadores"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Máximo de Miembros
                </label>
                <input
                  type="number"
                  min="2"
                  max="10"
                  value={formData.max_members}
                  onChange={(e) => setFormData({ ...formData, max_members: parseInt(e.target.value) || 5 })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
                <p className="text-sm text-gray-500 mt-1">
                  Cantidad máxima de estudiantes por Team
                </p>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingSyndicate(null);
                    setFormData({ name: '', max_members: 5 });
                  }}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-primary-500 text-white px-6 py-2 rounded-lg hover:bg-primary-600 transition-colors"
                >
                  {editingSyndicate ? 'Actualizar' : 'Crear'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

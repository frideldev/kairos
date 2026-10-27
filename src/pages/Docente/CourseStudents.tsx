import { useEffect, useState, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Users, 
  UserPlus, 
  UserMinus, 
  Search, 
  Mail,
  Award,
  ArrowLeft,
  CheckCircle
} from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { courseService } from '../../services/course.service';
import { enrollmentService } from '../../services/enrollment.service';
import { userService } from '../../services/user.service';
import { invitationService } from '../../services/invitation.service';
import { studentAdministrationService } from '../../services/student-administration.service';
import type { Course } from '../../types/course.types';
import type { User } from '../../types/user.types';
import type { Invitation } from '../../types/invitation.types';

export default function CourseStudents() {
  const authContext = useContext(AuthContext);
  if (!authContext) throw new Error('AuthContext required');
  const { user: currentUser } = authContext;
  
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  
  const [course, setCourse] = useState<Course | null>(null);
  const [students, setStudents] = useState<User[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<User[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [createdInviteUrl, setCreatedInviteUrl] = useState('');
  const [pendingInvitations, setPendingInvitations] = useState<Invitation[]>([]);
  const [studentToRemove, setStudentToRemove] = useState<User | null>(null);
  const [removalReason, setRemovalReason] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (courseId && currentUser) {
      loadData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, currentUser]);

  useEffect(() => {
    applyFilters();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, students]);

  const loadData = async () => {
    if (!courseId || !currentUser) return;

    try {
      setLoading(true);
      const courseData = await courseService.getById(courseId);
      if (!courseData) {
        alert('Curso no encontrado');
        navigate('/docente/cursos');
        return;
      }
      setCourse(courseData);

      const [courseEnrollments, createdInvitations] = await Promise.all([
        enrollmentService.getCourseRosterEnrollments(courseId),
        invitationService.listForCurrentUser()
      ]);
      const studentIds = [...new Set(courseEnrollments.map(enrollment => enrollment.user_id))];
      const studentProfiles = await userService.getByIds(studentIds);
      setStudents(studentIds.flatMap(studentId => {
        const student = studentProfiles.get(studentId);
        return student?.role === 'estudiante'
          ? [{ ...student }]
          : [];
      }));
      setPendingInvitations(createdInvitations.filter(invitation =>
        invitation.role === 'estudiante' &&
        invitation.course_id === courseId &&
        invitation.status === 'pending' &&
        invitation.expires_at.toMillis() > Date.now()
      ));

    } catch (error) {
      console.error('Error loading data:', error);
      alert('Error al cargar los datos');
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...students];

    // Apply search
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(s =>
        s.name.toLowerCase().includes(term) ||
        s.email.toLowerCase().includes(term)
      );
    }

    setFilteredStudents(filtered);
  };

  const handleInvite = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!courseId) return;
    try {
      setProcessing(true);
      setError('');
      setNotice('');
      setCreatedInviteUrl('');
      const created = await invitationService.create({
        role: 'estudiante',
        email: inviteEmail,
        course_id: courseId
      });
      setCreatedInviteUrl(created.url);
      setInviteEmail('');
      setNotice('Invitación creada. El estudiante tendrá acceso después de aceptarla con ese correo.');
      await loadData();
    } catch (error) {
      console.error('Error creating student invitation:', error);
      setError(error instanceof Error ? error.message : 'No se pudo crear la invitación.');
    } finally {
      setProcessing(false);
    }
  };

  const handleUnenroll = async () => {
    if (!courseId || !studentToRemove) return;
    try {
      setProcessing(true);
      setError('');
      setNotice('');
      await studentAdministrationService.setCourseEnrollmentActive(
        studentToRemove.id,
        courseId,
        false,
        removalReason
      );
      setNotice(`${studentToRemove.name} fue retirado de este curso. Su historial se conserva.`);
      setStudentToRemove(null);
      setRemovalReason('');
      await loadData();
    } catch (error) {
      console.error('Error deactivating course enrollment:', error);
      setError(error instanceof Error ? error.message : 'No se pudo retirar al estudiante del curso.');
    } finally {
      setProcessing(false);
    }
  };

  const copyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(createdInviteUrl);
      setError('');
      setNotice('Enlace copiado.');
    } catch (copyError) {
      console.error('No se pudo copiar el enlace de invitación:', copyError);
      setError('El navegador no permitió copiar el enlace. Selecciónalo y cópialo manualmente.');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  const enrolledCount = students.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => navigate(`/docente/cursos/${courseId}`)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Gestión de Estudiantes</h1>
            {course && (
              <p className="text-gray-600 mt-2">Curso: {course.name}</p>
            )}
          </div>
        </div>
      </div>

      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">{error}</div>}
      {notice && <div role="status" className="rounded-lg border border-green-200 bg-green-50 p-4 text-green-800">{notice}</div>}

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-lg font-semibold text-gray-900">Invitar estudiante a este curso</h2>
        <form onSubmit={handleInvite} className="flex flex-col gap-3 sm:flex-row">
          <label className="flex-1">
            <span className="sr-only">Correo del estudiante</span>
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={event => setInviteEmail(event.target.value)}
              placeholder="estudiante@ejemplo.com"
              className="w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </label>
          <button type="submit" disabled={processing} className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
            <UserPlus className="h-5 w-5" />
            Generar invitación
          </button>
        </form>
        {createdInviteUrl && (
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input readOnly aria-label="Enlace de invitación" value={createdInviteUrl} className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm" />
            <button type="button" onClick={() => void copyInviteLink()} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium">
              Copiar enlace
            </button>
          </div>
        )}
        {pendingInvitations.length > 0 && (
          <div className="mt-4 border-t border-gray-100 pt-3">
            <h3 className="mb-2 text-sm font-semibold text-gray-700">Invitaciones pendientes</h3>
            <ul className="space-y-1 text-sm text-gray-600">
              {pendingInvitations.map(invitation => <li key={invitation.id}>{invitation.email} · vence {invitation.expires_at.toDate().toLocaleDateString('es')}</li>)}
            </ul>
          </div>
        )}
      </section>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Estudiantes</p>
              <p className="text-2xl font-bold text-gray-900">{students.length}</p>
            </div>
            <Users className="w-8 h-8 text-gray-400" />
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Inscritos</p>
              <p className="text-2xl font-bold text-green-600">{enrolledCount}</p>
            </div>
            <CheckCircle className="w-8 h-8 text-green-500" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por nombre o email..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />
          </div>

          <span className="self-center text-sm text-gray-600">Solo matrículas activas de este curso</span>
        </div>
      </div>

      {/* Students List */}
      {filteredStudents.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <Users className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            No se encontraron estudiantes
          </h3>
          <p className="text-gray-600">
            {searchTerm
              ? 'Intenta cambiar los filtros de búsqueda'
              : 'Este curso todavía no tiene estudiantes matriculados'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="overflow-x-auto" role="region" aria-label="Tabla de estudiantes del curso" tabIndex={0}>
          <table className="min-w-[44rem] divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Estudiante
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Email
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  XP Total
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Estado
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredStudents.map((student) => (
                <tr key={student.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="w-10 h-10 rounded-full bg-linear-to-r from-primary-500 to-secondary-500 flex items-center justify-center text-white font-bold">
                        {student.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium text-gray-900">
                          {student.name}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center text-sm text-gray-600">
                      <Mail className="w-4 h-4 mr-2" />
                      {student.email}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center text-sm">
                      <Award className="w-4 h-4 mr-2 text-yellow-500" />
                      <span className="font-medium">{student.xp_total || 0} XP</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                      <CheckCircle className="w-4 h-4 mr-1" />
                      Inscrito
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button
                      onClick={() => {
                        setStudentToRemove(student);
                        setRemovalReason('');
                      }}
                      disabled={processing}
                      className="text-red-600 hover:text-red-900 disabled:opacity-50"
                      aria-label={`Retirar a ${student.name} del curso`}
                    >
                      <UserMinus className="w-5 h-5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}
      {studentToRemove && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="remove-student-title" className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <h2 id="remove-student-title" className="text-lg font-semibold text-gray-900">Retirar estudiante del curso</h2>
            <p className="mt-2 text-sm text-gray-600">
              {studentToRemove.name} perderá acceso a este curso. Su historial y sus demás cursos no se modificarán.
            </p>
            <label className="mt-4 block">
              <span className="mb-1 block text-sm font-medium text-gray-700">Motivo (obligatorio)</span>
              <textarea
                value={removalReason}
                onChange={event => setRemovalReason(event.target.value)}
                minLength={3}
                rows={3}
                className="w-full rounded-lg border border-gray-300 p-3"
                required
              />
            </label>
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" onClick={() => setStudentToRemove(null)} className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700">Cancelar</button>
              <button type="button" onClick={() => void handleUnenroll()} disabled={processing || removalReason.trim().length < 3} className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white disabled:opacity-50">Retirar del curso</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

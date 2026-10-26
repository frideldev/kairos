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
  CheckCircle,
  XCircle
} from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { courseService } from '../../services/course.service';
import { enrollmentService } from '../../services/enrollment.service';
import { userService } from '../../services/user.service';
import type { Course } from '../../types/course.types';
import type { User } from '../../types/user.types';

interface StudentWithEnrollment extends User {
  isEnrolled: boolean;
}

export default function CourseStudents() {
  const authContext = useContext(AuthContext);
  if (!authContext) throw new Error('AuthContext required');
  const { user: currentUser } = authContext;
  
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  
  const [course, setCourse] = useState<Course | null>(null);
  const [students, setStudents] = useState<StudentWithEnrollment[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<StudentWithEnrollment[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'enrolled' | 'available'>('all');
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
  }, [searchTerm, filterStatus, students]);

  const loadData = async () => {
    if (!courseId || !currentUser) return;

    try {
      setLoading(true);
      console.log('🔍 CourseStudents: Cargando datos para curso:', courseId);

      // Load course
      const courseData = await courseService.getById(courseId);
      console.log('📚 CourseStudents: Datos del curso:', courseData);
      if (!courseData) {
        alert('Curso no encontrado');
        navigate('/docente/cursos');
        return;
      }
      setCourse(courseData);

      // Get current user data
      const userData = await userService.getById(currentUser.uid);
      console.log('👤 CourseStudents: Datos del docente:', userData);
      if (!userData) return;

      // Load all students from the same world
      const worldStudents = await userService.getByRole(userData.world_id!, 'estudiante');
      console.log('👥 CourseStudents: Estudiantes del mundo encontrados:', worldStudents.length);
      console.log('📋 CourseStudents: Lista de estudiantes:', worldStudents.map(s => ({ id: s.id, name: s.name, email: s.email })));

      // Get enrolled student IDs
      const courseEnrollments = await enrollmentService.getCourseEnrollments(courseId);
      const enrolledIds = courseEnrollments.map(e => e.user_id);
      console.log('✅ CourseStudents: IDs de estudiantes inscritos:', enrolledIds);

      // Mark which students are enrolled
      const studentsWithStatus: StudentWithEnrollment[] = worldStudents.map(student => ({
        ...student,
        isEnrolled: enrolledIds.includes(student.id)
      }));

      setStudents(studentsWithStatus);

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

    // Apply status filter
    if (filterStatus === 'enrolled') {
      filtered = filtered.filter(s => s.isEnrolled);
    } else if (filterStatus === 'available') {
      filtered = filtered.filter(s => !s.isEnrolled);
    }

    setFilteredStudents(filtered);
  };

  const handleEnroll = async (studentId: string) => {
    if (!courseId) return;

    try {
      setProcessing(true);
      console.log('📝 Inscribiendo estudiante:', studentId, 'en curso:', courseId);
      await courseService.enrollStudent(studentId, courseId);
      console.log('✅ Estudiante inscrito exitosamente');
      await loadData();
    } catch (error) {
      console.error('❌ Error enrolling student:', error);
      alert('Error al inscribir al estudiante');
    } finally {
      setProcessing(false);
    }
  };

  const handleUnenroll = async (studentId: string) => {
    if (!courseId) return;
    
    const confirmed = window.confirm('¿Estás seguro de que quieres desinscribir a este estudiante?');
    if (!confirmed) return;

    try {
      setProcessing(true);
      await courseService.unenrollStudent(studentId, courseId);
      await loadData();
    } catch (error) {
      console.error('Error unenrolling student:', error);
      alert('Error al desinscribir al estudiante');
    } finally {
      setProcessing(false);
    }
  };

  const handleBulkEnroll = async () => {
    if (!courseId) return;

    const availableStudents = students.filter(s => !s.isEnrolled);
    if (availableStudents.length === 0) {
      alert('Todos los estudiantes ya están inscritos');
      return;
    }

    const confirmed = window.confirm(
      `¿Inscribir a todos los ${availableStudents.length} estudiantes disponibles?`
    );
    if (!confirmed) return;

    try {
      setProcessing(true);
      const studentIds = availableStudents.map(s => s.id);
      await enrollmentService.bulkEnroll(studentIds, courseId);
      await loadData();
      alert('Estudiantes inscritos exitosamente');
    } catch (error) {
      console.error('Error bulk enrolling:', error);
      alert('Error al inscribir estudiantes en masa');
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  const enrolledCount = students.filter(s => s.isEnrolled).length;
  const availableCount = students.filter(s => !s.isEnrolled).length;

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
        {availableCount > 0 && (
          <button
            onClick={handleBulkEnroll}
            disabled={processing}
            className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50"
          >
            <UserPlus className="w-5 h-5" />
            <span>Inscribir Todos ({availableCount})</span>
          </button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Disponibles</p>
              <p className="text-2xl font-bold text-blue-600">{availableCount}</p>
            </div>
            <UserPlus className="w-8 h-8 text-blue-500" />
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

          {/* Status Filter */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as typeof filterStatus)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          >
            <option value="all">Todos ({students.length})</option>
            <option value="enrolled">Inscritos ({enrolledCount})</option>
            <option value="available">Disponibles ({availableCount})</option>
          </select>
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
            {searchTerm || filterStatus !== 'all'
              ? 'Intenta cambiar los filtros de búsqueda'
              : 'No hay estudiantes en tu mundo'}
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
                    {student.isEnrolled ? (
                      <span className="px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                        <CheckCircle className="w-4 h-4 mr-1" />
                        Inscrito
                      </span>
                    ) : (
                      <span className="px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-gray-100 text-gray-800">
                        <XCircle className="w-4 h-4 mr-1" />
                        No inscrito
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    {student.isEnrolled ? (
                      <button
                        onClick={() => handleUnenroll(student.id)}
                        disabled={processing}
                        className="text-red-600 hover:text-red-900 disabled:opacity-50"
                        aria-label={`Retirar a ${student.name} del curso`}
                      >
                        <UserMinus className="w-5 h-5" />
                      </button>
                    ) : (
                      <button
                        onClick={() => handleEnroll(student.id)}
                        disabled={processing}
                        className="text-primary-600 hover:text-primary-900 disabled:opacity-50"
                        aria-label={`Inscribir a ${student.name} en el curso`}
                      >
                        <UserPlus className="w-5 h-5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}
    </div>
  );
}

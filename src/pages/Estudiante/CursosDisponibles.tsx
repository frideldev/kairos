import { useEffect, useState, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  BookOpen, 
  Search, 
  Users,
  Target,
  CheckCircle,
  ArrowRight,
  Calendar
} from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { courseService } from '../../services/course.service';
import { userService } from '../../services/user.service';
import { missionService } from '../../services/mission.service';
import { enrollmentService } from '../../services/enrollment.service';
import type { Course } from '../../types/course.types';
import type { User } from '../../types/user.types';

interface CourseWithDocente extends Course {
  docente?: User;
  missionCount?: number;
  studentCount?: number;
  isEnrolled?: boolean;
}

export default function CursosDisponibles() {
  const authContext = useContext(AuthContext);
  if (!authContext) throw new Error('AuthContext required');
  const { user: currentUser } = authContext;
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [courses, setCourses] = useState<CourseWithDocente[]>([]);
  const [filteredCourses, setFilteredCourses] = useState<CourseWithDocente[]>([]);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (currentUser) {
      loadCourses();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  useEffect(() => {
    applyFilters();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, courses]);

  const loadCourses = async () => {
    if (!currentUser) {
      setLoadError('No se pudo identificar tu sesión. Vuelve a iniciar sesión e inténtalo de nuevo.');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setLoadError(null);
      console.log('🔍 CursosDisponibles: Cargando cursos para:', currentUser.uid);
      console.log('📧 CursosDisponibles: Email del usuario:', currentUser.email);

      const studentData = await userService.getById(currentUser.uid);
      if (!studentData || studentData.role === 'admin') {
        setLoadError('No encontramos tu perfil de estudiante. Contacta con un administrador para revisar tu cuenta.');
        return;
      }

      const enrollments = await enrollmentService.getUserEnrollments(currentUser.uid);
      const enrolledCourses = await Promise.all(
        enrollments
          .filter(enrollment => enrollment.is_active)
          .map(enrollment => courseService.getById(enrollment.course_id))
      );
      const worldCourses = enrolledCourses.filter((course): course is Course => (
        course !== null && course.is_active
      ));

      // Enrich courses with additional data
      const enrichedCourses: CourseWithDocente[] = await Promise.all(
        worldCourses.map(async (course) => {
          // Load docente info
          let docente: User | undefined;
          try {
            const docenteData = await userService.getById(course.docente_id);
            docente = docenteData || undefined;
          } catch (error) {
            console.error('Error loading docente:', error);
          }

          // Count missions (excluir secretas)
          let missionCount = 0;
          try {
            const missions = await missionService.getByCourseId(course.id);
            // Contar solo misiones visibles (no secretas)
            missionCount = missions.filter(m => !m.is_secret).length;
          } catch (error) {
            console.error('Error loading missions:', error);
          }

          // Count enrolled students
          let studentCount = 0;
          try {
            studentCount = await enrollmentService.countStudentsInCourse(course.id);
          } catch (error) {
            console.error('Error counting students:', error);
          }

          return {
            ...course,
            docente,
            missionCount,
            studentCount,
            isEnrolled: true
          };
        })
      );

      console.log('✅ CursosDisponibles: Cursos enriquecidos:', enrichedCourses.length);
      console.log('📋 CursosDisponibles: Datos completos:', enrichedCourses);
      
      setCourses(enrichedCourses);
      setFilteredCourses(enrichedCourses);

    } catch (error) {
      console.error('❌ CursosDisponibles: Error loading courses:', error);
      setLoadError('No se pudieron cargar los cursos. Comprueba tu conexión e inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...courses];

    // Apply search filter
    if (searchTerm) {
      filtered = filtered.filter(course =>
        course.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        course.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        course.docente?.name?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    setFilteredCourses(filtered);
  };

  const formatDate = (timestamp: { seconds: number }): string => {
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).format(new Date(timestamp.seconds * 1000));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Mis Cursos</h1>
            <p className="text-gray-600 mt-1">Cursos disponibles en tu mundo</p>
          </div>
          <Link
            to="/estudiante/dashboard"
            className="inline-flex min-h-11 items-center justify-center px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors"
          >
            Volver al Dashboard
          </Link>
        </div>

        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-6 sm:p-8 text-center" role="alert">
          <div className="text-yellow-600 text-5xl mb-4" aria-hidden="true">⚠️</div>
          <h2 className="text-xl font-semibold text-yellow-800 mb-2">No se pudieron mostrar los cursos</h2>
          <p className="text-yellow-700 mb-5">{loadError}</p>
          <div className="flex flex-col-reverse justify-center gap-3 sm:flex-row">
            <button
              onClick={() => void loadCourses()}
              className="min-h-11 px-6 py-3 bg-yellow-600 hover:bg-yellow-700 text-white rounded-lg transition-colors"
            >
              Intentar de nuevo
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Mis cursos</h1>
          <p className="text-gray-600 mt-1">
            Cursos a los que tienes una matrícula activa
          </p>
        </div>
        <Link
          to="/estudiante/dashboard"
          className="inline-flex min-h-11 items-center justify-center px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors"
        >
          Volver al Dashboard
        </Link>
      </div>

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
        <div className="flex flex-col md:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Buscar cursos por nombre, código o docente..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 placeholder-gray-500 focus:outline-none focus:border-primary-500"
            />
          </div>

        </div>

        {/* Results count */}
        <div className="mt-4 flex items-center justify-between">
          <p className="text-gray-600 text-sm">
            {filteredCourses.length} {filteredCourses.length === 1 ? 'curso encontrado' : 'cursos encontrados'}
          </p>
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="text-primary-600 hover:text-primary-700 text-sm"
            >
              Limpiar búsqueda
            </button>
          )}
        </div>
      </div>

      {/* Courses Grid */}
      {filteredCourses.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-12 text-center shadow-sm">
          <BookOpen className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            No se encontraron cursos
          </h3>
          <p className="text-gray-600 mb-6">
            {searchTerm
              ? 'Intenta con otros términos de búsqueda'
              : 'No tienes matrículas activas. Solicita a tu docente o administrador que te asigne a un curso.'}
          </p>
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors"
            >
              Ver todos los cursos
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map(course => (
            <div
              key={course.id}
              className="bg-white border border-gray-200 rounded-xl overflow-hidden hover:border-primary-300 hover:shadow-lg transition-all duration-200 group shadow-sm"
            >
              {/* Card Header */}
              <div className="course-card-header bg-linear-to-br from-primary-50 to-secondary-50 p-5 sm:p-6">
                <div className="flex items-start justify-between mb-3">
                  <Link
                    to={`/estudiante/cursos/${course.id}`}
                    className="min-w-0 flex-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                    aria-label={`Ver detalles del curso ${course.name}`}
                  >
                    <h3 className="text-xl font-bold text-gray-900 mb-1 group-hover:text-primary-700 transition-colors">
                      {course.name}
                    </h3>
                  </Link>
                  {course.isEnrolled && (
                    <div className="p-2 bg-green-100 rounded-lg">
                      <CheckCircle className="w-5 h-5 text-green-600" />
                    </div>
                  )}
                </div>
                <p className="text-gray-600 text-sm line-clamp-2">
                  {course.description}
                </p>
              </div>

              {/* Card Body */}
              <div className="p-5 sm:p-6">
                {/* Docente Info */}
                {course.docente && (
                  <div className="flex items-center gap-3 mb-4 pb-4 border-b border-gray-200">
                    <div className="w-10 h-10 rounded-full bg-linear-to-br from-primary-500 to-secondary-500 flex items-center justify-center">
                      <span className="text-sm font-bold text-white">
                        {course.docente.name?.charAt(0).toUpperCase() || 'D'}
                      </span>
                    </div>
                    <div className="flex-1">
                      <p className="text-gray-900 text-sm font-medium">
                        {course.docente.name || 'Docente'}
                      </p>
                      <p className="text-gray-500 text-xs">Instructor</p>
                    </div>
                  </div>
                )}

                {/* Stats */}
                <div className="space-y-2 mb-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600 flex items-center gap-2">
                      <Target className="w-4 h-4" />
                      Misiones
                    </span>
                    <span className="text-gray-900 font-medium">
                      {course.missionCount || 0}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600 flex items-center gap-2">
                      <Users className="w-4 h-4" />
                      Estudiantes
                    </span>
                    <span className="text-gray-900 font-medium">
                      {course.studentCount || 0}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600 flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      Creado
                    </span>
                    <span className="text-gray-900 font-medium">
                      {formatDate(course.created_at)}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    onClick={() => navigate(`/estudiante/cursos/${course.id}`)}
                    className="flex min-h-11 flex-1 items-center justify-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-900 rounded-lg transition-colors"
                  >
                    Ver detalles
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

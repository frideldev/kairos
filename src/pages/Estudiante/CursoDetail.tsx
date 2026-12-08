import { useCallback, useEffect, useState, useContext } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { 
  ArrowLeft, 
  Users, 
  Target, 
  Calendar,
  CheckCircle,
  Clock,
  Trophy,
  BookOpen,
  AlertCircle,
  Lock,
  Gamepad2
} from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { courseService } from '../../services/course.service';
import { missionService } from '../../services/mission.service';
import { userService } from '../../services/user.service';
import { enrollmentService } from '../../services/enrollment.service';
import { progressService } from '../../services/progress.service';
import { taskService } from '../../services/task.service';
import { where } from 'firebase/firestore';
import type { Course } from '../../types/course.types';
import type { Mission } from '../../types/mission.types';
import type { User } from '../../types/user.types';
import { isCourseModuleEnabled } from '../../constants/courseModules';

interface MissionWithProgress extends Mission {
  isCompleted?: boolean;
  progress?: number;
}

export default function CursoDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const authContext = useContext(AuthContext);
  if (!authContext) throw new Error('AuthContext required');
  const { user: currentUser } = authContext;

  const [course, setCourse] = useState<Course | null>(null);
  const [docente, setDocente] = useState<User | null>(null);
  const [missions, setMissions] = useState<MissionWithProgress[]>([]);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [studentCount, setStudentCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadCourseData = useCallback(async (courseId: string) => {
    if (!currentUser) {
      console.error('❌ CursoDetail: No hay usuario autenticado');
      navigate('/estudiante/dashboard');
      return;
    }

    try {
      setCourse(null);
      setLoading(true);
      console.log('🔍 CursoDetail: Cargando datos del curso:', courseId);
      console.log('👤 CursoDetail: Usuario actual:', currentUser.uid);

      const enrolled = await enrollmentService.isEnrolled(currentUser.uid, courseId);
      if (!enrolled) {
        setIsEnrolled(false);
        navigate('/estudiante/cursos', { replace: true });
        return;
      }
      setIsEnrolled(true);

      // Load course
      const courseData = await courseService.getById(courseId);
      console.log('📦 CursoDetail: Respuesta de courseService.getById:', courseData);
      
      if (!courseData) {
        console.error('❌ CursoDetail: Curso no encontrado (null)');
        alert('El curso no fue encontrado o no tienes permisos para verlo.');
        navigate('/estudiante/cursos');
        return;
      }
      setCourse(courseData);
      console.log('✅ CursoDetail: Curso cargado:', courseData);

      // Load docente
      try {
        const docenteData = await userService.getById(courseData.docente_id);
        setDocente(docenteData);
        console.log('✅ CursoDetail: Docente cargado:', docenteData);
      } catch (error) {
        console.error('Error loading docente:', error);
      }

      // Count students (non-blocking: legacy rules restrict collectionGroup('courses') when rankings module is off)
      try {
        const count = await enrollmentService.countStudentsInCourse(courseId);
        setStudentCount(count);
        console.log('👥 CursoDetail: Estudiantes inscritos:', count);
      } catch (countError) {
        console.warn('⚠️ CursoDetail: No se pudo contar estudiantes inscritos:', countError);
        setStudentCount(0);
      }

      // Load missions with progress
      const missionsData = await missionService.getByCourseId(courseId);
      console.log('📋 CursoDetail: Misiones cargadas:', missionsData.length);
      
      // Filtrar misiones secretas - no deben ser visibles para estudiantes
      const visibleMissions = missionsData.filter(m => !m.is_secret);
      console.log('🔒 CursoDetail: Misiones secretas filtradas. Total visible:', visibleMissions.length, 'de', missionsData.length);

      // Load student progress
      const studentProgress = await progressService.getAll([
        where('user_id', '==', currentUser.uid)
      ]);
      console.log('📊 CursoDetail: Progreso del estudiante:', studentProgress.length, 'registros');

      // Enrich missions with progress data
      const missionsWithProgress: MissionWithProgress[] = await Promise.all(
        visibleMissions.map(async (mission) => {
          // Get tasks for this mission
          const missionTasks = await taskService.getByMissionId(mission.id);
          const totalTasks = missionTasks.length;

          // Get progress for this mission's tasks
          const missionProgress = studentProgress.filter(p => p.mission_id === mission.id);
          
          // Count completed and approved tasks
          const completedTasks = missionProgress.filter(p => 
            p.completed_at && 
            (p.approval_status === 'approved' || p.approval_status === null)
          ).length;

          // Calculate progress percentage
          const progress = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
          const isCompleted = totalTasks > 0 && completedTasks === totalTasks;

          console.log(`📌 Misión "${mission.title}":`, {
            totalTasks,
            completedTasks,
            progress: `${progress.toFixed(0)}%`,
            isCompleted
          });

          return {
            ...mission,
            isCompleted,
            progress
          };
        })
      );

      setMissions(missionsWithProgress);
      console.log('✅ CursoDetail: Misiones con progreso:', missionsWithProgress);

    } catch (error) {
      console.error('❌ CursoDetail: Error loading course data:', error);
      console.error('❌ CursoDetail: Error details:', {
        message: error instanceof Error ? error.message : 'Unknown error',
        courseId,
        userId: currentUser?.uid
      });
      alert('Error al cargar el curso. Verifica tu conexión o permisos.');
      navigate('/estudiante/cursos');
    } finally {
      setLoading(false);
    }
  }, [currentUser, navigate]);

  useEffect(() => {
    console.log('🎯 CursoDetail: useEffect ejecutado', { id, currentUser: currentUser?.uid });
    if (id && currentUser) {
      void loadCourseData(id);
    } else {
      console.warn('⚠️ CursoDetail: Faltan parámetros', { id, currentUser: currentUser?.uid });
      if (!id) {
        alert('ID de curso no proporcionado');
        navigate('/estudiante/cursos');
      }
    }
  }, [id, currentUser, loadCourseData, navigate]);

  const formatDate = (timestamp: { seconds: number } | null | undefined): string => {
    if (!timestamp) return 'Sin fecha';
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    }).format(new Date(timestamp.seconds * 1000));
  };

  const getMissionStatus = (mission: MissionWithProgress) => {
    if (mission.isCompleted) {
      return { text: 'Completada', color: 'text-green-600 bg-green-50', icon: CheckCircle };
    }
    if (mission.progress && mission.progress > 0) {
      return { text: `${mission.progress.toFixed(0)}% completado`, color: 'text-blue-600 bg-blue-50', icon: Clock };
    }
    return { text: 'No iniciada', color: 'text-gray-600 bg-gray-50', icon: AlertCircle };
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="text-center py-12">
        <BookOpen className="w-16 h-16 text-gray-400 mx-auto mb-4" />
        <p className="text-gray-600 mb-4">Curso no encontrado</p>
        <button
          onClick={() => navigate('/estudiante/cursos')}
          className="bg-primary-600 hover:bg-primary-700 text-white px-6 py-3 rounded-lg transition-colors"
        >
          Volver a cursos disponibles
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
            onClick={() => navigate('/estudiante/cursos')}
            className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-lg transition-colors mt-1"
          >
            <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-300" />
          </button>
          <div>
            <div className="flex items-center space-x-3 mb-2">
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{course.name}</h1>
              {isEnrolled && (
                <span className="text-sm px-3 py-1 rounded-full bg-green-100 text-green-700 flex items-center gap-1">
                  <CheckCircle className="w-4 h-4" />
                  Inscrito
                </span>
              )}
            </div>
            {course.description && (
              <p className="text-gray-600 dark:text-gray-400 mt-1">{course.description}</p>
            )}
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Docente */}
        {docente && (
          <div className="bg-linear-to-br from-primary-50 to-primary-100 dark:from-primary-900/30 dark:to-primary-800/20 border border-primary-200 dark:border-primary-800/30 rounded-xl p-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-linear-to-br from-primary-500 to-secondary-500 flex items-center justify-center shadow-md">
                <span className="text-lg font-bold text-white">
                  {docente.name?.charAt(0).toUpperCase() || 'D'}
                </span>
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400 font-medium">Instructor</p>
                <p className="text-lg font-semibold text-gray-900 dark:text-white">{docente.name || 'Docente'}</p>
              </div>
            </div>
          </div>
        )}

        {/* Students Count */}
        <div className="bg-linear-to-br from-purple-50 to-purple-100 dark:from-purple-900/30 dark:to-purple-800/20 border border-purple-200 dark:border-purple-800/30 rounded-xl p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-purple-500/10 rounded-lg">
              <Users className="w-6 h-6 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400 font-medium">Estudiantes</p>
              <p className="text-2xl font-bold text-purple-700 dark:text-purple-400">{studentCount}</p>
            </div>
          </div>
        </div>

        {/* Missions Count */}
        <div className="bg-linear-to-br from-secondary-50 to-secondary-100 dark:from-secondary-900/30 dark:to-secondary-800/20 border border-secondary-200 dark:border-secondary-800/30 rounded-xl p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-secondary-500/10 rounded-lg">
              <Target className="w-6 h-6 text-secondary-600 dark:text-secondary-400" />
            </div>
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400 font-medium">Misiones</p>
              <p className="text-2xl font-bold text-secondary-700 dark:text-secondary-400">{missions.length}</p>
            </div>
          </div>
        </div>
      </div>

      {isEnrolled && isCourseModuleEnabled(course.modules, 'gaming') && (
        <button
          type="button"
          onClick={() => navigate(`/estudiante/cursos/${course.id}/gaming`)}
          className="flex w-full items-center gap-4 rounded-xl border border-indigo-200 bg-indigo-50 p-5 text-left hover:bg-indigo-100"
        >
          <Gamepad2 className="h-7 w-7 text-indigo-700" />
          <span>
            <span className="block font-semibold text-indigo-900">Kairos Gaming</span>
            <span className="mt-1 block text-sm text-indigo-700">Entrega y revisa auditorías competitivas de tu Team.</span>
          </span>
        </button>
      )}

      {/* Missions Section - Solo visible si está inscrito */}
      {isEnrolled ? (
        <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl shadow-sm">
          <div className="p-6 border-b border-gray-200 dark:border-white/10">
            <div className="flex items-center gap-3">
              <Target className="w-5 h-5 text-secondary-600" />
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Misiones del Curso</h2>
              <span className="text-sm px-2 py-1 bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300 rounded-full">
                {missions.length}
              </span>
            </div>
          </div>

          <div className="p-6">
            {missions.length === 0 ? (
              <div className="text-center py-12">
                <Target className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  No hay misiones disponibles
                </h3>
                <p className="text-gray-600">
                  El docente aún no ha creado misiones para este curso
                </p>
              </div>
            ) : (
            <div className="space-y-3">
              {missions.map((mission) => {
                const status = getMissionStatus(mission);
                const StatusIcon = status.icon;

                return (
                  <Link
                    key={mission.id}
                    to={isEnrolled ? `/estudiante/misiones/${mission.id}` : '#'}
                    onClick={(e) => {
                      if (!isEnrolled) {
                        e.preventDefault();
                        alert('Debes inscribirte al curso para acceder a las misiones');
                      }
                    }}
                    className={`block bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg p-4 hover:border-primary-300 dark:hover:border-primary-700 hover:bg-primary-50/50 dark:hover:bg-primary-900/20 transition-all duration-200 ${
                      !isEnrolled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="text-base font-semibold text-gray-900 dark:text-white">{mission.title}</h3>
                          <span className={`text-xs px-2 py-1 rounded-full flex items-center gap-1 ${status.color}`}>
                            <StatusIcon className="w-3 h-3" />
                            {status.text}
                          </span>
                        </div>
                        {mission.description && (
                          <p className="text-gray-600 dark:text-gray-400 text-sm mb-3 line-clamp-2">{mission.description}</p>
                        )}
                          <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                          <div className="flex items-center gap-1">
                            <Trophy className="w-3 h-3" />
                            <span>{mission.xp_reward} XP</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            <span>{formatDate(mission.start_time)}</span>
                          </div>
                          {mission.end_time && (
                            <div className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              <span>{formatDate(mission.end_time)}</span>
                            </div>
                          )}
                        </div>

                        {/* Progress bar if mission started */}
                        {mission.progress !== undefined && mission.progress > 0 && (
                          <div className="mt-3">
                              <div className="w-full bg-gray-200 dark:bg-white/10 rounded-full h-1.5">
                              <div
                                className="bg-primary-600 h-1.5 rounded-full transition-all duration-300"
                                style={{ width: `${mission.progress}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="ml-4">
                        <ArrowLeft className="w-4 h-4 text-primary-600 rotate-180" />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
      ) : (
        /* Matrícula inactiva */
        <div className="bg-linear-to-br from-primary-50 to-primary-100 border border-primary-200 rounded-xl p-8 text-center shadow-sm">
          <div className="p-4 bg-primary-500/10 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
            <Lock className="w-8 h-8 text-primary-600" />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">
            Inscríbete para ver las misiones
          </h3>
          <p className="text-gray-600 mb-6">
            Tu matrícula ya no está activa. Vuelve a Mis cursos o contacta con tu docente.
          </p>
          <button
            onClick={() => navigate('/estudiante/cursos')}
            className="px-8 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors font-semibold shadow-md hover:shadow-lg"
          >
            Volver a Mis cursos
          </button>
        </div>
      )}

      {/* Call to Action - Removed, now handled above */}
      {/* {!isEnrolled && missions.length > 0 && (
        <div className="bg-linear-to-br from-primary-50 to-primary-100 border border-primary-200 rounded-xl p-8 text-center shadow-sm">
          <div className="p-4 bg-primary-500/10 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-primary-600" />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">
            Inscríbete para acceder a las misiones
          </h3>
          <p className="text-gray-600 mb-6">
            Este curso tiene {missions.length} {missions.length === 1 ? 'misión disponible' : 'misiones disponibles'}. 
            Inscríbete ahora para comenzar tu aprendizaje.
          </p>
          <button
            onClick={handleEnroll}
            className="px-8 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors font-semibold shadow-md hover:shadow-lg"
          >
            Inscribirse ahora
          </button>
        </div>
      )} */}
    </div>
  );
}

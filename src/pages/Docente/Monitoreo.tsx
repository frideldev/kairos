import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Users, 
  Target,
  Award,
  TrendingUp,
  Filter,
  Download,
  CheckCircle,
  Clock,
  Trophy,
  BarChart3,
  CalendarRange,
  Info,
  AlertTriangle
} from 'lucide-react';
import { courseService } from '../../services/course.service';
import { missionService } from '../../services/mission.service';
import { taskService } from '../../services/task.service';
import { progressService } from '../../services/progress.service';
import { userService } from '../../services/user.service';
import { enrollmentService } from '../../services/enrollment.service';
import { SoftSkillService } from '../../services/soft-skill.service';
import { stageService } from '../../services/stage.service';
import { ClassSessionService } from '../../services/class-session.service';
import { StreakService } from '../../services/streak.service';
import { worldService } from '../../services/world.service';
import { courseValueService } from '../../services/course-value.service';
import { entrepreneurshipThermometerService } from '../../services/entrepreneurship-thermometer.service';
import { courseEvaluationService } from '../../services/course-evaluation.service';
import { getCourseValueDisplaySettings } from '../../utils/course-value-display';
import { fetchWithQueryCache, QUERY_STALE_TIME } from '../../hooks/queries/useQueryData';
import type { Course } from '../../types/course.types';
import type { Mission } from '../../types/mission.types';
import type { Task } from '../../types/task.types';
import type { Progress } from '../../types/progress.types';
import type { User, StreakData } from '../../types/user.types';
import type { StageWithMissions } from '../../types/stage.types';
import type { ClassSession } from '../../types/class-session.types';
import type { WorldCategory } from '../../types/world.types';
import type { CourseValueSetting } from '../../types/course-value.types';
import type { ThermometerWindowSummary } from '../../utils/entrepreneurship-thermometer';
import type { CourseEvaluationSnapshot } from '../../types/course-evaluation.types';
import type {
  FilterType,
  StudentProgress,
  ViewMode,
} from '../../components/Docente/Monitoreo/types';
import { MonitoreoRankingTab } from '../../components/Docente/Monitoreo/MonitoreoRankingTab';
import { MonitoreoSoftSkillsTab } from '../../components/Docente/Monitoreo/MonitoreoSoftSkillsTab';
import { MonitoreoProgressTab } from '../../components/Docente/Monitoreo/MonitoreoProgressTab';
export default function Monitoreo() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState<Course | null>(null);
  const [worldCategory, setWorldCategory] = useState<WorldCategory | undefined>();
  const [missions, setMissions] = useState<Mission[]>([]);
  const [allTasks, setAllTasks] = useState<Task[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [progressData, setProgressData] = useState<Map<string, Progress[]>>(new Map());
  const [studentProgress, setStudentProgress] = useState<StudentProgress[]>([]);
  const [streakByStudent, setStreakByStudent] = useState<Map<string, StreakData>>(new Map());
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>('all');
  const [selectedMission, setSelectedMission] = useState<string>('all');
  const [selectedStage, setSelectedStage] = useState<string>('all');
  const [stages, setStages] = useState<StageWithMissions[]>([]);
  const [showActions, setShowActions] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<User | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('ranking');
  const [loadingSoftSkills, setLoadingSoftSkills] = useState(false);
  const [thermometerError, setThermometerError] = useState('');
  const [softSkillsError, setSoftSkillsError] = useState('');
  const [courseValueSettings, setCourseValueSettings] = useState<CourseValueSetting[]>([]);
  const [allCourseSessions, setAllCourseSessions] = useState<ClassSession[]>([]);

  useEffect(() => {
    if (id) {
      loadData(id);
    }
  }, [id]);

  // Reset mission selector when stage changes
  useEffect(() => {
    setSelectedMission('all');
  }, [selectedStage]);

  // Cargar soft skills cuando el modo de vista sea soft-skills
  useEffect(() => {
    if (viewMode === 'soft-skills' && studentProgress.length > 0 && !loadingSoftSkills) {
      loadSoftSkills();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode]);

  const loadData = async (courseId: string) => {
    try {
      setLoading(true);
      console.log('🔍 Monitoreo: Iniciando carga de datos para curso:', courseId);
      
      // Load course — caché 5 min
      const courseData = await fetchWithQueryCache(['courses', courseId], QUERY_STALE_TIME.CONTENT, () => courseService.getById(courseId));
      setCourse(courseData);
      console.log('📚 Monitoreo: Curso cargado:', courseData);

      if (!courseData) {
        console.error('❌ Monitoreo: No se encontró el curso');
        return;
      }
      const world = await worldService.getById(courseData.world_id);
      setWorldCategory(world?.category);

      // Load missions
      const missionsData = await missionService.getByCourseId(courseId);
      setMissions(missionsData);
      console.log('🎯 Monitoreo: Misiones cargadas:', missionsData.length, missionsData);

      // Load stages for this course — caché 5 min
      const stagesData = await fetchWithQueryCache(['courses', courseId, 'stages'], QUERY_STALE_TIME.CONTENT, () => stageService.getByCourseIdWithStatus(courseId));
      setStages(stagesData);
      console.log('🗂️ Monitoreo: Etapas cargadas:', stagesData.length);

      // 🆕 Load sessions for attendance stats
      const sessionsData = await ClassSessionService.getSessionsByCourse(courseId);
      setAllCourseSessions(sessionsData);

      // Load all tasks — caché 5 min por misión
      const tasksPromises = missionsData.map(m => fetchWithQueryCache(['missions', m.id, 'tasks'], QUERY_STALE_TIME.CONTENT, () => taskService.getByMissionId(m.id)));
      const tasksArrays = await Promise.all(tasksPromises);
      const tasks = tasksArrays.flat();
      setAllTasks(tasks);
      console.log('📋 Monitoreo: Tareas cargadas:', tasks.length, tasks);

      // Load only actively enrolled students in this course
      const courseEnrollments = await enrollmentService.getCourseEnrollments(courseId);
      const enrolledUserIds = new Set(courseEnrollments.map(e => e.user_id));
      console.log('📋 Monitoreo: Inscripciones activas en el curso:', enrolledUserIds.size);
      const allUsers = await userService.getByWorldId(courseData.world_id);
      const studentsList = allUsers.filter(u => u.role === 'estudiante' && enrolledUserIds.has(u.id));
      setStudents(studentsList);
      console.log('👥 Monitoreo: Estudiantes activos en el curso:', studentsList.length, studentsList);
      const courseStreaks = await StreakService.getStreaksForCourse(courseId);
      setStreakByStudent(new Map(
        courseStreaks.map(streak => [streak.user_id, streak])
      ));

      // ✅ OPTIMIZADO: Cargar progreso de todos los estudiantes en una sola query batch
      const progressMap = new Map<string, Progress[]>();
      console.log('📊 Monitoreo: Cargando progreso de estudiantes (OPTIMIZADO)...');
      
      // Extract all mission IDs
      const missionIds = missionsData.map(m => m.id);
      const studentIds = studentsList.map(s => s.id);
      
      console.log(`  📋 IDs: ${studentIds.length} estudiantes × ${missionIds.length} misiones`);
      
      // Batch query: Get progress for all students (filtered by missions in memory)
      const batchProgress = await progressService.getByUserIds(studentIds, missionIds);
      
      // Convert to the expected format
      studentsList.forEach(student => {
        const studentProgress = batchProgress.get(student.id) || [];
        progressMap.set(student.id, studentProgress);
        console.log(`  ✓ Estudiante ${student.name}:`, studentProgress.length, 'registros');
      });
      
      setProgressData(progressMap);
      console.log('✅ Monitoreo: Datos cargados (sin producto cartesiano, filtrado en memoria)');

    } catch (error) {
      console.error('❌ Monitoreo: Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateStudentProgress = useCallback(() => {
    console.log('📊 Calculando progreso de estudiantes...');
    console.log('  - Estudiantes:', students.length);
    console.log('  - Tareas totales:', allTasks.length);
    console.log('  - Misión seleccionada:', selectedMission);
    console.log('  - Filtro:', filter);

    if (!students.length || !allTasks.length) {
      console.log('⚠️ No hay estudiantes o tareas');
      setStudentProgress([]);
      return;
    }

    // Filter tasks by selected stage + mission (cascade)
    const stageMissionIds = selectedStage === 'all'
      ? missions.map(m => m.id)
      : missions.filter(m => m.stage_id === selectedStage).map(m => m.id);

    const filteredTasks = selectedMission === 'all'
      ? allTasks.filter(t => stageMissionIds.includes(t.mission_id))
      : allTasks.filter(t => t.mission_id === selectedMission);
    
    console.log('  - Tareas filtradas:', filteredTasks.length);

    const progress = students.map(student => {
      const studentProgressData = progressData.get(student.id) || [];
      const taskProgress = new Map<string, Progress | null>();
      
      let completedCount = 0;
      let totalXP = 0;

      filteredTasks.forEach(task => {
        const progress = studentProgressData.find(p => p.task_id === task.id);
        taskProgress.set(task.id, progress || null);
        
        // Solo contar como completado si está aprobado (o no requiere aprobación)
        if (progress?.completed_at && 
            (progress.approval_status === 'approved' || progress.approval_status === null)) {
          completedCount++;
          totalXP += progress.xp_earned || 0;
        }
      });

      const completionRate = filteredTasks.length > 0 
        ? Math.round((completedCount / filteredTasks.length) * 100) 
        : 0;

      console.log(`  ✓ ${student.name}: ${completedCount}/${filteredTasks.length} (${completionRate}%) - ${totalXP} XP`);

      return {
        student,
        totalTasks: filteredTasks.length,
        completedTasks: completedCount,
        completionRate,
        totalXP,
        taskProgress,
        streakData: streakByStudent.get(student.id)
      };
    });

    // Apply filter
    let filtered = progress;
    switch (filter) {
      case 'completed':
        filtered = progress.filter(p => p.completionRate === 100);
        break;
      case 'in-progress':
        filtered = progress.filter(p => p.completionRate > 0 && p.completionRate < 100);
        break;
      case 'not-started':
        filtered = progress.filter(p => p.completionRate === 0);
        break;
    }

    console.log('✅ Progreso calculado. Estudiantes mostrados:', filtered.length);
    setStudentProgress(filtered);
  }, [
    allTasks,
    filter,
    missions,
    progressData,
    selectedMission,
    selectedStage,
    streakByStudent,
    students
  ]);

  useEffect(() => {
    calculateStudentProgress();
  }, [calculateStudentProgress]);

  // Nueva función para cargar soft skills de todos los estudiantes
  const loadSoftSkills = async () => {
    if (!course || !students.length) return;

    try {
      setLoadingSoftSkills(true);
      setThermometerError('');
      setSoftSkillsError('');
      console.log('🎯 Cargando soft skills de estudiantes...');

      // Determinar etapa activa y sus sesiones finalizadas
      const activeStage = stages.find(s => s.status === 'active') || null;
      const stageSessions = activeStage
        ? allCourseSessions.filter(s => s.stage_id === activeStage.id && s.status === 'ended')
        : [];
      const progressWithSoftSkills = await Promise.all(
        studentProgress.map(async (prog) => {
          try {
            // Soft skills
            const softSkills = await SoftSkillService.getSoftSkillSummary(
              prog.student.id,
              course.id,
              course.world_id
            );

            // Asistencia por etapa activa — leída de metadata (0 queries extra)
            let attendanceByStage: StudentProgress['attendanceByStage'] = undefined;
            if (activeStage && stageSessions.length > 0) {
              const attended = softSkills.puntualidad_metadata?.stage_sessions?.[activeStage.id] || 0;
              attendanceByStage = {
                stageName: activeStage.name,
                attended,
                total: stageSessions.length,
                rate: Math.round((attended / stageSessions.length) * 100)
              };
            }

            return { ...prog, softSkills, attendanceByStage };
          } catch (error) {
            console.error(`Error cargando soft skills para ${prog.student.name}:`, error);
            return prog;
          }
        })
      );

      const [valueSettings, valueXPByStudent] = await Promise.all([
        courseValueService.getForCourse(course.id),
        SoftSkillService.getCourseValueXPByStudent(
          course.id,
          progressWithSoftSkills.map(progress => progress.student.id)
        )
      ]);
      setCourseValueSettings(valueSettings);
      const progressWithConfiguredValues = progressWithSoftSkills.map(progress => ({
        ...progress,
        courseValueXP: valueXPByStudent.get(progress.student.id) ?? new Map<string, number>()
      }));

      let thermometerByStudent = new Map<string, ThermometerWindowSummary>();
      if (worldCategory === 'emprendimiento') {
        try {
          thermometerByStudent = await entrepreneurshipThermometerService.getForCourse(
            course.id,
            progressWithConfiguredValues.map(progress => progress.student.id),
            course.thermometer_proactivity_weights
          );
        } catch (thermometerLoadError) {
          console.error('Error loading entrepreneurship thermometer:', thermometerLoadError);
          setThermometerError('No se pudo cargar el Termómetro emprendedor. Se muestran los demás datos del curso.');
        }
      }
      const evaluationByStudent = worldCategory === 'educativo'
        ? await courseEvaluationService.getLatestForCourse(course.id)
        : new Map<string, CourseEvaluationSnapshot>();
      const progressWithThermometer = progressWithConfiguredValues.map(progress => ({
        ...progress,
        thermometer: thermometerByStudent.get(progress.student.id),
        courseEvaluation: evaluationByStudent.get(progress.student.id)
      }));

      // Ordenar por XP total de soft skills (ranking)
      const sortedByXP = [...progressWithThermometer].sort((a, b) => {
        const aXP = a.softSkills?.total_xp || 0;
        const bXP = b.softSkills?.total_xp || 0;
        return bXP - aXP;
      });

      // Asignar rankings
      const withRanks = sortedByXP.map((prog, index) => ({
        ...prog,
        rank: index + 1
      }));

      setStudentProgress(withRanks);
      console.log('✅ Soft skills cargadas');
    } catch (error) {
      console.error('Error loading soft skills:', error);
      setSoftSkillsError('No se pudieron cargar los valores y XP del curso. Vuelve a intentarlo más tarde.');
    } finally {
      setLoadingSoftSkills(false);
    }
  };

  const getTaskStatusIcon = (progress: Progress | null) => {
    if (!progress) {
      return <div className="w-6 h-6 rounded-full border-2 border-gray-300 bg-white" />;
    }

    if (progress.completed_at) {
      return (
        <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center">
          <CheckCircle className="w-4 h-4 text-white" />
        </div>
      );
    }

    if (progress.current_xp && progress.current_xp > 0) {
      return (
        <div className="w-6 h-6 rounded-full bg-yellow-500 flex items-center justify-center">
          <Clock className="w-4 h-4 text-white" />
        </div>
      );
    }

    return <div className="w-6 h-6 rounded-full border-2 border-gray-300 bg-white" />;
  };

  const handleBonusXP = async (studentId: string, amount: number) => {
    // TODO: Implement bonus XP system
    alert(`Bonificar ${amount} XP a estudiante ${studentId}`);
  };

  // const handleGrantBadge = async (studentId: string, badgeId: string) => {
  //   // TODO: Implement badge system
  //   alert(`Otorgar badge ${badgeId} a estudiante ${studentId}`);
  // };

  const exportToCSV = () => {
    const headers = ['Estudiante', 'Email', 'Tareas Completadas', 'Total Tareas', 'Completitud %', 'XP Total'];
    const rows = studentProgress.map(p => [
      p.student.name,
      p.student.email,
      p.completedTasks,
      p.totalTasks,
      p.completionRate,
      p.totalXP
    ]);

    const csv = [
      headers.join(','),
      ...rows.map(r => r.join(','))
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `progreso-${course?.name || 'curso'}.csv`;
    a.click();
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

  const renderStageMissionIds = selectedStage === 'all'
    ? missions.map(m => m.id)
    : missions.filter(m => m.stage_id === selectedStage).map(m => m.id);

  const filteredTasks = selectedMission === 'all'
    ? allTasks.filter(t => renderStageMissionIds.includes(t.mission_id))
    : allTasks.filter(t => t.mission_id === selectedMission);
  const courseValueColumns = getCourseValueDisplaySettings(
    courseValueSettings,
    course.modules?.qrAttendance ?? true
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="flex min-w-0 items-start gap-3 sm:gap-4">
          <button
            onClick={() => navigate(`/docente/cursos/${id}`)}
            aria-label="Volver al curso"
            className="mt-1 shrink-0 rounded-lg p-2 hover:bg-gray-100 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Monitoreo de Progreso</h1>
            <p className="text-gray-600 mt-2 wrap-break-word">Curso: {course.name}</p>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center xl:justify-end">
          {/* View Mode Selector - 3 Tabs */}
          <div role="group" aria-label="Vistas de monitoreo" className="flex max-w-full items-center overflow-x-auto rounded-lg bg-gray-100 p-1">
            <button
              onClick={() => setViewMode('ranking')}
              aria-pressed={viewMode === 'ranking'}
              className={`flex shrink-0 items-center gap-2 rounded-md px-2 py-2 text-sm font-medium transition-colors sm:px-3 ${
                viewMode === 'ranking'
                  ? 'bg-white text-primary-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Trophy className="w-4 h-4" />
              <span>Ranking</span>
            </button>
            <button
              onClick={() => setViewMode('soft-skills')}
              aria-pressed={viewMode === 'soft-skills'}
              className={`flex shrink-0 items-center gap-2 rounded-md px-2 py-2 text-sm font-medium transition-colors sm:px-3 ${
                viewMode === 'soft-skills'
                  ? 'bg-white text-primary-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Award className="w-4 h-4" />
              <span>Soft Skills</span>
            </button>
            <button
              onClick={() => setViewMode('progress')}
              aria-pressed={viewMode === 'progress'}
              className={`flex shrink-0 items-center gap-2 rounded-md px-2 py-2 text-sm font-medium transition-colors sm:px-3 ${
                viewMode === 'progress'
                  ? 'bg-white text-primary-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span className="hidden sm:inline">Progreso de Tareas</span>
              <span className="sm:hidden">Progreso</span>
            </button>
          </div>
          
          <button
            onClick={exportToCSV}
            aria-label="Exportar datos a CSV"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2 text-secondary-600 hover:bg-secondary-50 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Exportar CSV</span>
            <span className="sm:hidden">Exportar</span>
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-6">
        <div className="bg-white rounded-lg shadow p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Estudiantes</p>
              <p className="text-2xl sm:text-3xl font-bold text-gray-900">{students.length}</p>
            </div>
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <Users className="w-6 h-6 text-purple-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Misiones</p>
              <p className="text-2xl sm:text-3xl font-bold text-gray-900">{missions.length}</p>
            </div>
            <div className="w-12 h-12 bg-secondary-100 rounded-lg flex items-center justify-center">
              <Target className="w-6 h-6 text-secondary-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Total Tareas</p>
              <p className="text-2xl sm:text-3xl font-bold text-gray-900">{allTasks.length}</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <Award className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-4 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Promedio</p>
              <p className="text-2xl sm:text-3xl font-bold text-gray-900">
                {studentProgress.length > 0
                  ? Math.round(studentProgress.reduce((sum, p) => sum + p.completionRate, 0) / studentProgress.length)
                  : 0}%
              </p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Filters & Info */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-4 md:space-y-0">
          {/* Mission Filter - Only show in progress view */}
          {viewMode === 'progress' && (
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <Filter className="w-5 h-5 text-gray-500 shrink-0" />
              {/* Stage selector */}
              {stages.length > 0 && (
                <select
                  value={selectedStage}
                  onChange={(e) => setSelectedStage(e.target.value)}
                  className="min-h-11 w-full min-w-0 max-w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent sm:w-auto"
                >
                  <option value="all">Todas las etapas</option>
                  {stages.map(stage => (
                    <option key={stage.id} value={stage.id}>
                      {stage.status === 'active' ? '🟢' : stage.status === 'upcoming' ? '🔵' : '📦'}{' '}
                      {stage.name}
                    </option>
                  ))}
                </select>
              )}
              {/* Mission selector */}
              <select
                value={selectedMission}
                onChange={(e) => setSelectedMission(e.target.value)}
                className="min-h-11 w-full min-w-0 max-w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent sm:w-auto"
              >
                <option value="all">Todas las misiones</option>
                {missions
                  .filter(m => selectedStage === 'all' || m.stage_id === selectedStage)
                  .map(mission => (
                    <option key={mission.id} value={mission.id}>
                      {mission.title}
                    </option>
                  ))}
              </select>
              {/* Stage info badge */}
              {selectedStage !== 'all' && (
                <span className="inline-flex items-center gap-1 px-2 py-1 bg-primary-50 text-primary-700 text-xs rounded-full border border-primary-200">
                  <CalendarRange className="w-3 h-3" />
                  {stages.find(s => s.id === selectedStage)?.name}
                </span>
              )}
            </div>
          )}

          {/* Info text for ranking view */}
          {viewMode === 'ranking' && (
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Trophy className="w-4 h-4 text-yellow-600" />
              <span>Ranking basado en XP de Misiones y Tareas completadas</span>
            </div>
          )}

          {/* Info text for soft skills view */}
          {viewMode === 'soft-skills' && (
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Award className="w-4 h-4 text-primary-600" />
              <span>Insignias: Puntualidad (automático), Innovación, Resiliencia, Responsabilidad (maestría) y Pro-actividad (ranking)</span>
            </div>
          )}

          {/* Status Filter - Only for progress view */}
          {viewMode === 'progress' && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setFilter('all')}
                aria-pressed={filter === 'all'}
                className={`min-h-11 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  filter === 'all'
                    ? 'bg-primary-500 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Todos
              </button>
              <button
                onClick={() => setFilter('completed')}
                aria-pressed={filter === 'completed'}
                className={`min-h-11 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  filter === 'completed'
                    ? 'bg-primary-500 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Completados
              </button>
              <button
                onClick={() => setFilter('in-progress')}
                aria-pressed={filter === 'in-progress'}
                className={`min-h-11 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  filter === 'in-progress'
                    ? 'bg-primary-500 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                En Progreso
              </button>
              <button
                onClick={() => setFilter('not-started')}
                aria-pressed={filter === 'not-started'}
                className={`min-h-11 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  filter === 'not-started'
                    ? 'bg-primary-500 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Sin Empezar
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Edge-case banners — progress view only */}
      {viewMode === 'progress' && stages.length > 0 && !stages.some(s => s.status === 'active') && (
        <div className="flex items-center gap-2 p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-sm text-yellow-800">
          <AlertTriangle className="w-4 h-4 shrink-0 text-yellow-500" />
          <span>No hay ninguna etapa activa actualmente. Los datos muestran el curso completo.</span>
          <button
            onClick={() => navigate(`/docente/cursos/${id}`)}
            className="ml-auto shrink-0 text-yellow-700 underline hover:text-yellow-900 transition-colors"
          >
            Gestionar etapas
          </button>
        </div>
      )}
      {viewMode === 'progress' && selectedStage !== 'all' &&
        missions.filter(m => m.stage_id === selectedStage).length === 0 && (
        <div className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
          <Info className="w-4 h-4 shrink-0 text-blue-500" />
          <span>Esta etapa no tiene misiones asignadas.</span>
          <button
            onClick={() => navigate(`/docente/cursos/${id}/misiones?stage=${selectedStage}`)}
            className="ml-auto shrink-0 text-blue-700 underline hover:text-blue-900 transition-colors"
          >
            Añadir misiones
          </button>
        </div>
      )}

      {viewMode === 'ranking' && (
        <MonitoreoRankingTab studentProgress={studentProgress} />
      )}

      {viewMode === 'soft-skills' && (
        <MonitoreoSoftSkillsTab
          studentProgress={studentProgress}
          loadingSoftSkills={loadingSoftSkills}
          softSkillsError={softSkillsError}
          thermometerError={thermometerError}
          worldCategory={worldCategory}
          courseValueColumns={courseValueColumns}
          courseValueSettings={courseValueSettings}
          stages={stages}
        />
      )}

      {viewMode === 'progress' && (
        <MonitoreoProgressTab
          studentProgress={studentProgress}
          filter={filter}
          studentsCount={students.length}
          missions={missions}
          allTasks={allTasks}
          filteredTasks={filteredTasks}
          selectedMission={selectedMission}
          getTaskStatusIcon={getTaskStatusIcon}
          showActions={showActions}
          selectedStudent={selectedStudent}
          onOpenActions={(student) => {
            setSelectedStudent(student);
            setShowActions(true);
          }}
          onCloseActions={() => {
            setShowActions(false);
            setSelectedStudent(null);
          }}
          onBonusXP={handleBonusXP}
          onNavigateProfile={(studentId) => navigate(`/docente/estudiantes/${studentId}/perfil`)}
        />
      )}
    </div>
  );
}

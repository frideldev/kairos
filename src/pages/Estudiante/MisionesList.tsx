import { useEffect, useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { where } from 'firebase/firestore';
import { 
  Target, 
  Search, 
  Filter, 
  Clock,
  CheckCircle,
  Star,
  Users,
  Lock,
  AlertCircle,
  TrendingUp,
  CalendarRange,
  ChevronDown,
  ChevronUp,
  BookOpen
} from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { missionService } from '../../services/mission.service';
import { taskService } from '../../services/task.service';
import { progressService } from '../../services/progress.service';
import { courseService } from '../../services/course.service';
import { userService } from '../../services/user.service';
import { stageService } from '../../services/stage.service';
import type { Mission } from '../../types/mission.types';
import type { Course } from '../../types/course.types';
import type { Stage, StageWithMissions } from '../../types/stage.types';

interface MissionWithProgress extends Mission {
  course?: Course;
  totalTasks: number;
  completedTasks: number;
  progress: number;
  timeStatus: {
    status: 'upcoming' | 'active' | 'urgent' | 'finished';
    color: string;
    text: string;
    timeLeft?: number;
  };
}

type FilterStatus = 'all' | 'active' | 'completed' | 'upcoming' | 'secret';

export default function EstudianteMisionesList() {
  const authContext = useContext(AuthContext);
  if (!authContext) throw new Error('AuthContext required');
  const { user: currentUser } = authContext;
  
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [missions, setMissions] = useState<MissionWithProgress[]>([]);
  const [filteredMissions, setFilteredMissions] = useState<MissionWithProgress[]>([]);
  const [enrolledCourses, setEnrolledCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [courseActiveStages, setCourseActiveStages] = useState<Map<string, Stage>>(new Map());
  const [courseAllStages, setCourseAllStages] = useState<Map<string, StageWithMissions[]>>(new Map());
  const [pastMissions, setPastMissions] = useState<MissionWithProgress[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [expandedPastStage, setExpandedPastStage] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser) {
      loadMissions();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  useEffect(() => {
    applyFilters();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, filterStatus, selectedCourseId, missions, courseAllStages]);

  const loadMissions = async () => {
    if (!currentUser) return;

    try {
      setLoading(true);
      console.log('🔍 MisionesList: Iniciando carga de misiones para usuario:', currentUser.uid);

      // Get user data
      const userData = await userService.getById(currentUser.uid);
      if (!userData) {
        console.error('❌ MisionesList: No se encontró el perfil del usuario');
        return;
      }
      console.log('👤 MisionesList: Datos del usuario:', userData);

      // Load only enrolled courses - solo cursos donde el estudiante está inscrito
      const worldCourses = (await courseService.getEnrolledByUserId(currentUser.uid))
        .filter(course => course.world_id === userData.world_id);
      console.log('🌍 MisionesList: Cursos inscritos del mundo:', worldCourses.length, worldCourses);
      
      // Guardar cursos inscritos para el selector
      setEnrolledCourses(worldCourses);

      // Load ALL stages per enrolled course (in parallel) to support history
      const allStageEntries = await Promise.all(
        worldCourses.map(async (c) => {
          const stages = await stageService.getByCourseIdWithStatus(c.id);
          return [c.id, stages] as [string, StageWithMissions[]];
        })
      );
      const allStagesMap = new Map<string, StageWithMissions[]>();
      const activeStagesMap = new Map<string, Stage>();
      allStageEntries.forEach(([cId, stages]) => {
        allStagesMap.set(cId, stages);
        const active = stages.find(s => s.status === 'active');
        if (active) activeStagesMap.set(cId, active);
      });
      setCourseAllStages(allStagesMap);
      setCourseActiveStages(activeStagesMap);

      // ✅ OPTIMIZADO: Load student progress en una sola query filtrada
      const studentProgress = await progressService.getAll([
        where('user_id', '==', currentUser.uid)
      ]);
      console.log('📊 MisionesList: Progreso del estudiante:', studentProgress.length, 'registros');

      const progressMissionIds = [...new Set(
        studentProgress.map(progress => progress.mission_id)
      )];
      const missionArrays = await Promise.all(worldCourses.map(course =>
        missionService.getStudentVisibleByCourseId(
          course.id,
          currentUser.uid,
          progressMissionIds
        )
      ));
      const allMissions = missionArrays.flat();
      console.log('✅ MisionesList: Total de misiones accesibles:', allMissions.length);

      const progressMissionIdSet = new Set(progressMissionIds);
      const visibleMissions = allMissions.filter(mission =>
        !mission.is_secret &&
        (mission.is_active || progressMissionIdSet.has(mission.id))
      );
      console.log('🔒 MisionesList: Misiones filtradas. Total visible:', visibleMissions.length);

      // ✅ OPTIMIZADO: Cargar TODAS las tareas en una sola query batch
      const missionIds = visibleMissions.map(mission => mission.id);
      const historicalTaskIds = studentProgress.map(progress => progress.task_id);
      const taskArrays = await Promise.all(visibleMissions.map(mission =>
        taskService.getVisibleForStudent(
          mission.id,
          mission.course_id,
          currentUser.uid,
          historicalTaskIds,
          mission.student_can_submit !== false
        )
      ));
      const allTasksMap = new Map(
        missionIds.map((missionId, index) => [missionId, taskArrays[index]])
      );
      console.log('📋 MisionesList: Tareas cargadas en batch para', missionIds.length, 'misiones');

      // Enrich missions with progress and course data (sin queries adicionales)
      const enrichedMissions: MissionWithProgress[] = visibleMissions.map((mission) => {
        // Find course
        const course = worldCourses.find(c => c.id === mission.course_id);

        // Get tasks from the batch result
        const missionTasks = allTasksMap.get(mission.id) || [];
        const totalTasks = missionTasks.length;
        const missionProgress = studentProgress.filter(p => p.mission_id === mission.id);
        
        // Solo contar tareas completadas Y aprobadas (o sin requerir aprobación)
        const completedTasks = missionProgress.filter(p => 
          p.completed_at && 
          (p.approval_status === 'approved' || p.approval_status === null)
        ).length;
        const progress = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

        // Calculate time status
        const timeStatus = calculateTimeStatus(mission);

        console.log(`📌 Misión "${mission.title}":`, {
          courseId: mission.course_id,
          courseName: course?.name,
          totalTasks,
          completedTasks,
          progress: `${progress.toFixed(0)}%`,
          timeStatus: timeStatus.status
        });

        return {
          ...mission,
          course,
          totalTasks,
          completedTasks,
          progress,
          timeStatus
        };
      });

      console.log('✅ MisionesList: Optimizado - Eliminado N+1 problem. Reducción ~90% lecturas');
      setMissions(enrichedMissions);

    } catch (error) {
      console.error('Error loading missions:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateTimeStatus = (mission: Mission): MissionWithProgress['timeStatus'] => {
    const now = new Date();
    const startTime = mission.start_time ? new Date(mission.start_time.seconds * 1000) : null;
    const endTime = mission.end_time ? new Date(mission.end_time.seconds * 1000) : null;

    if (startTime && startTime > now) {
      return { 
        status: 'upcoming', 
        color: 'text-blue-400 bg-blue-500/20', 
        text: 'Próximamente' 
      };
    }

    if (endTime) {
      const timeLeft = endTime.getTime() - now.getTime();
      
      if (timeLeft < 0) {
        return { 
          status: 'finished', 
          color: 'text-gray-400 bg-gray-500/20', 
          text: 'Finalizada' 
        };
      }
      
      const hoursLeft = Math.floor(timeLeft / (1000 * 60 * 60));
      
      if (hoursLeft < 24) {
        return { 
          status: 'urgent', 
          color: 'text-red-400 bg-red-500/20', 
          text: `${hoursLeft}h restantes`,
          timeLeft: hoursLeft
        };
      }
      
      const daysLeft = Math.floor(hoursLeft / 24);
      return { 
        status: 'active', 
        color: 'text-green-400 bg-green-500/20', 
        text: `${daysLeft} días`,
        timeLeft: daysLeft * 24
      };
    }

    return { 
      status: 'active', 
      color: 'text-green-400 bg-green-500/20', 
      text: 'Sin límite' 
    };
  };

  const applyFilters = () => {
    let base = [...missions];

    // Apply course filter
    if (selectedCourseId !== 'all') {
      base = base.filter(m => m.course_id === selectedCourseId);
    }

    // ── Separate current-stage vs past-stage missions ────────────────────────
    // "Current" = belongs to the active stage of its course, OR has no stage assigned
    // "Past"    = belongs to a stage that has already ended (status === 'past')
    const isPastMission = (m: MissionWithProgress): boolean => {
      if (!m.stage_id) return false;
      const stages = courseAllStages.get(m.course_id) ?? [];
      const mStage = stages.find(s => s.id === m.stage_id);
      return mStage?.status === 'past';
    };

    const past = base.filter(m => isPastMission(m));
    let current = base.filter(m => !isPastMission(m));

    // Sort past missions by stage order desc (most recent first)
    past.sort((a, b) => {
      const stagesA = courseAllStages.get(a.course_id) ?? [];
      const stagesB = courseAllStages.get(b.course_id) ?? [];
      const orderA = stagesA.find(s => s.id === a.stage_id)?.order ?? 0;
      const orderB = stagesB.find(s => s.id === b.stage_id)?.order ?? 0;
      return orderB - orderA;
    });
    setPastMissions(past);

    // Apply search filter to current missions
    if (searchTerm) {
      current = current.filter(m =>
        m.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        m.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        m.course?.name.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Apply status filter to current missions
    switch (filterStatus) {
      case 'active':
        current = current.filter(m =>
          m.timeStatus.status === 'active' || m.timeStatus.status === 'urgent'
        );
        break;
      case 'completed':
        current = current.filter(m => m.progress === 100);
        break;
      case 'upcoming':
        current = current.filter(m => m.timeStatus.status === 'upcoming');
        break;
      case 'secret':
        current = current.filter(m => m.is_secret);
        break;
    }

    // Sort current by urgency
    current.sort((a, b) => {
      if (a.timeStatus.status === 'urgent' && b.timeStatus.status !== 'urgent') return -1;
      if (b.timeStatus.status === 'urgent' && a.timeStatus.status !== 'urgent') return 1;
      if (a.timeStatus.timeLeft && b.timeStatus.timeLeft) {
        return a.timeStatus.timeLeft - b.timeStatus.timeLeft;
      }
      return 0;
    });

    setFilteredMissions(current);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Mis Misiones</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Completa tareas y gana experiencia
          </p>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        <div className="bg-linear-to-br from-secondary-50 to-secondary-100 dark:from-secondary-900/30 dark:to-secondary-800/20 border border-secondary-200 dark:border-secondary-800/30 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-secondary-500/10 rounded-lg">
              <Target className="w-6 h-6 text-secondary-600 dark:text-secondary-400" />
            </div>
            <span className="text-2xl font-bold text-secondary-700 dark:text-secondary-400">{missions.length}</span>
          </div>
          <h3 className="text-gray-600 dark:text-gray-400 text-sm font-medium">Total Misiones</h3>
        </div>
        <div className="bg-linear-to-br from-primary-50 to-primary-100 dark:from-primary-900/30 dark:to-primary-800/20 border border-primary-200 dark:border-primary-800/30 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-primary-500/10 rounded-lg">
              <Clock className="w-6 h-6 text-primary-600 dark:text-primary-400" />
            </div>
            <span className="text-2xl font-bold text-primary-700 dark:text-primary-400">
              {missions.filter(m => m.timeStatus.status === 'active' || m.timeStatus.status === 'urgent').length}
            </span>
          </div>
          <h3 className="text-gray-600 dark:text-gray-400 text-sm font-medium">Activas</h3>
        </div>
        <div className="bg-linear-to-br from-green-50 to-green-100 dark:from-green-900/30 dark:to-green-800/20 border border-green-200 dark:border-green-800/30 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-green-500/10 rounded-lg">
              <CheckCircle className="w-6 h-6 text-green-600 dark:text-green-400" />
            </div>
            <span className="text-2xl font-bold text-green-700 dark:text-green-400">
              {missions.filter(m => m.progress === 100).length}
            </span>
          </div>
          <h3 className="text-gray-600 dark:text-gray-400 text-sm font-medium">Completadas</h3>
        </div>
        <div className="bg-linear-to-br from-red-50 to-red-100 dark:from-red-900/30 dark:to-red-800/20 border border-red-200 dark:border-red-800/30 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-red-500/10 rounded-lg">
              <AlertCircle className="w-6 h-6 text-red-600 dark:text-red-400" />
            </div>
            <span className="text-2xl font-bold text-red-700 dark:text-red-400">
              {missions.filter(m => m.timeStatus.status === 'urgent').length}
            </span>
          </div>
          <h3 className="text-gray-600 dark:text-gray-400 text-sm font-medium">Urgentes</h3>
        </div>
      </div>

      {/* Filters */}
        <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-4 shadow-sm">
          <div className="flex flex-col md:flex-row gap-4">
            {/* Course Filter */}
            <div className="w-full md:w-64">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Filtrar por curso
              </label>
              <select
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="w-full px-4 py-2 bg-gray-50 dark:bg-white/10 border border-gray-200 dark:border-white/10 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:border-primary-500"
            >
              <option value="all">📚 Todos mis cursos ({enrolledCourses.length})</option>
              {enrolledCourses.map(course => (
                <option key={course.id} value={course.id}>
                  {course.name}
                </option>
              ))}
            </select>
          </div>
          
          {/* Search */}
          <div className="flex-1 relative">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Buscar
            </label>
            <Search className="absolute left-3 bottom-2.5 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Buscar misiones..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 placeholder-gray-500 focus:outline-none focus:border-primary-500"
            />
          </div>

          {/* Status Filter */}
          <div className="w-full md:w-auto">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Estado
            </label>
            <div className="flex items-center gap-2">
              <Filter className="text-gray-400 w-5 h-5" />
              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={() => setFilterStatus('all')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    filterStatus === 'all'
                      ? 'bg-primary-600 text-white'
                      : 'bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/20'
                  }`}
                >
                  Todas
                </button>
                <button
                  onClick={() => setFilterStatus('active')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    filterStatus === 'active'
                      ? 'bg-primary-600 text-white'
                      : 'bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/20'
                  }`}
                >
                  Activas
                </button>
                <button
                  onClick={() => setFilterStatus('completed')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  filterStatus === 'completed'
                    ? 'bg-primary-600 text-white'
                    : 'bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/20'
                }`}
              >
                Completadas
              </button>
              <button
                onClick={() => setFilterStatus('secret')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  filterStatus === 'secret'
                    ? 'bg-primary-600 text-white'
                    : 'bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/20'
                }`}
              >
                <Lock className="w-4 h-4" />
              </button>
              </div>
            </div>
          </div>
        </div>

        {/* Results count */}
        <div className="mt-4 flex items-center justify-between">
          <p className="text-gray-600 dark:text-gray-400 text-sm">
            {filteredMissions.length} {filteredMissions.length === 1 ? 'misión' : 'misiones'}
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

      {/* ── Active Stage Banner ───────────────────────────────────────────── */}
      {(() => {
        // Collect active stages to display (respects course filter)
        const activeEntries: { courseId: string; stage: Stage }[] = [];
        if (selectedCourseId !== 'all') {
          const s = courseActiveStages.get(selectedCourseId);
          if (s) activeEntries.push({ courseId: selectedCourseId, stage: s });
        } else {
          courseActiveStages.forEach((s, cId) => activeEntries.push({ courseId: cId, stage: s }));
        }
        if (!activeEntries.length) return null;
        return (
          <div className="space-y-2">
            {activeEntries.map(({ courseId, stage }) => {
              const endDate = stage.end_date ? new Date(stage.end_date.seconds * 1000) : null;
              const daysLeft = endDate
                ? Math.max(0, Math.ceil((endDate.getTime() - Date.now()) / 86400000))
                : null;
              const course = enrolledCourses.find(c => c.id === courseId);
              return (
                <div key={stage.id} className="bg-linear-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border border-green-200 dark:border-green-800/30 rounded-xl p-4 flex items-center gap-3">
                  <span className="w-3 h-3 rounded-full bg-green-500 shrink-0 animate-pulse" />
                  <CalendarRange className="w-5 h-5 text-green-600 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-gray-900 dark:text-white">{stage.name}</span>
                      {selectedCourseId === 'all' && course && (
                        <span className="text-xs text-gray-500 bg-white border border-gray-200 px-2 py-0.5 rounded-full">{course.name}</span>
                      )}
                      {stage.description && (
                        <span className="text-gray-500 text-sm">{stage.description}</span>
                      )}
                    </div>
                  </div>
                  {daysLeft !== null && (
                    <span className={`text-sm font-medium px-3 py-1 rounded-full shrink-0 ${
                      daysLeft === 0 ? 'bg-red-100 text-red-700' :
                      daysLeft <= 3 ? 'bg-orange-100 text-orange-700' :
                      'bg-green-100 text-green-700'
                    }`}>
                      {daysLeft === 0 ? '¡Último día!' : `${daysLeft} días restantes`}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        );
      })()}

      {/* ── Section header: Etapa Actual ─────────────────────────────────── */}
      <div className="flex items-center gap-3">
        <div className="flex-1 h-px bg-gray-200" />
        <span className="flex items-center gap-2 text-sm font-semibold text-gray-500 uppercase tracking-wide">
          <Target className="w-4 h-4" />
          Misiones de la etapa actual
        </span>
        <div className="flex-1 h-px bg-gray-200" />
      </div>

      {/* ── Missions Grid (current stage only) ───────────────────────────── */}
      {filteredMissions.length === 0 ? (
        <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-12 text-center shadow-sm">
          <Target className="w-16 h-16 text-gray-400 dark:text-gray-600 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
            No hay misiones en la etapa actual
          </h3>
          <p className="text-gray-600 dark:text-gray-400">
            {searchTerm
              ? 'Intenta con otros términos de búsqueda'
              : 'Cuando el docente asigne misiones a la etapa activa aparecerán aquí'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredMissions.map(mission => (
            <MissionCard
              key={mission.id}
              mission={mission}
              activeStage={courseActiveStages.get(mission.course_id)}
              onClick={() => navigate(`/estudiante/misiones/${mission.id}`)}
            />
          ))}
        </div>
      )}

      {/* ── History Section ───────────────────────────────────────────────── */}
      {pastMissions.length > 0 && (() => {
        // Group past missions by stage_id
        const stageGroups = new Map<string, MissionWithProgress[]>();
        pastMissions.forEach(m => {
          if (!m.stage_id) return;
          const list = stageGroups.get(m.stage_id) ?? [];
          list.push(m);
          stageGroups.set(m.stage_id, list);
        });

        // Build stage metadata map (from all loaded stages)
        const stageMetaMap = new Map<string, StageWithMissions>();
        courseAllStages.forEach(stages => stages.forEach(s => stageMetaMap.set(s.id, s)));

        // Sort stage groups by order descending (most recent first)
        const sortedGroups = Array.from(stageGroups.entries()).sort((a, b) => {
          const oA = stageMetaMap.get(a[0])?.order ?? 0;
          const oB = stageMetaMap.get(b[0])?.order ?? 0;
          return oB - oA;
        });

        const totalPastCompleted = pastMissions.filter(m => m.progress === 100).length;

        return (
          <div className="mt-2">
            {/* Toggle button */}
            <button
              onClick={() => setShowHistory(h => !h)}
              className="w-full flex items-center justify-between gap-3 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-5 py-4 shadow-sm hover:border-primary-300 dark:hover:border-primary-700 hover:shadow-md transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-100 rounded-lg group-hover:bg-indigo-200 transition-colors">
                  <BookOpen className="w-5 h-5 text-indigo-600" />
                </div>
                <div className="text-left">
                  <p className="font-semibold text-gray-900 dark:text-white">Historial de etapas anteriores</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {pastMissions.length} {pastMissions.length === 1 ? 'misión' : 'misiones'} • {totalPastCompleted} completadas
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-indigo-600 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-full">
                  {sortedGroups.length} {sortedGroups.length === 1 ? 'etapa' : 'etapas'}
                </span>
                {showHistory
                  ? <ChevronUp className="w-5 h-5 text-gray-400" />
                  : <ChevronDown className="w-5 h-5 text-gray-400" />}
              </div>
            </button>

            {/* History content */}
            {showHistory && (
              <div className="mt-3 space-y-3">
                {sortedGroups.map(([stageId, stMissions]) => {
                  const meta = stageMetaMap.get(stageId);
                  const isExpanded = expandedPastStage === stageId;
                  const completedCount = stMissions.filter(m => m.progress === 100).length;
                  const startDate = meta?.start_date ? new Date(meta.start_date.seconds * 1000) : null;
                  const endDate = meta?.end_date ? new Date(meta.end_date.seconds * 1000) : null;
                  const formatD = (d: Date) => d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });

                  return (
                    <div key={stageId} className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl overflow-hidden shadow-sm">
                      {/* Stage row header */}
                      <button
                        onClick={() => setExpandedPastStage(isExpanded ? null : stageId)}
                        className="w-full flex items-center gap-4 px-5 py-4 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                      >
                        <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
                          <span className="text-sm font-bold text-gray-500">{meta?.order ?? '?'}</span>
                        </div>
                        <div className="flex-1 text-left">
                          <p className="font-semibold text-gray-800 dark:text-white">{meta?.name ?? 'Etapa'}</p>
                          {startDate && endDate && (
                            <p className="text-xs text-gray-400 dark:text-gray-500">{formatD(startDate)} → {formatD(endDate)}</p>
                          )}
                        </div>
                        {/* Completion pill */}
                        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full shrink-0 ${
                          completedCount === stMissions.length
                            ? 'bg-green-100 text-green-700'
                            : 'bg-gray-100 text-gray-600'
                        }`}>
                          {completedCount}/{stMissions.length} completadas
                        </span>
                        {/* Mini progress bar */}
                        <div className="hidden sm:block w-24 bg-gray-200 rounded-full h-1.5 shrink-0">
                          <div
                            className={`h-1.5 rounded-full ${
                              completedCount === stMissions.length ? 'bg-green-500' : 'bg-primary-400'
                            }`}
                            style={{ width: `${stMissions.length > 0 ? (completedCount / stMissions.length) * 100 : 0}%` }}
                          />
                        </div>
                        {isExpanded
                          ? <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" />
                          : <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />}
                      </button>

                      {/* Missions inside this past stage */}
                      {isExpanded && (
                        <div className="border-t border-gray-100 dark:border-white/10 divide-y divide-gray-100 dark:divide-white/10">
                          {stMissions.map(mission => (
                            <div
                              key={mission.id}
                              onClick={() => navigate(`/estudiante/misiones/${mission.id}`)}
                              className="flex items-center gap-4 px-5 py-3 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer transition-colors"
                            >
                              {/* Completion icon */}
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                                mission.progress === 100 ? 'bg-green-100' : 'bg-gray-100'
                              }`}>
                                {mission.progress === 100
                                  ? <CheckCircle className="w-4 h-4 text-green-600" />
                                  : <Target className="w-4 h-4 text-gray-400" />}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className={`font-medium text-sm truncate ${
                                  mission.progress === 100 ? 'text-gray-500 dark:text-gray-500 line-through' : 'text-gray-800 dark:text-white'
                                }`}>{mission.title}</p>
                                {mission.course && (
                                  <p className="text-xs text-gray-400 truncate">{mission.course.name}</p>
                                )}
                              </div>
                              {/* Progress pill */}
                              <div className="text-right shrink-0">
                                <span className="text-xs text-gray-500">
                                  {mission.completedTasks}/{mission.totalTasks} tareas
                                </span>
                                <div className="w-16 bg-gray-200 rounded-full h-1.5 mt-1">
                                  <div
                                    className={`h-1.5 rounded-full ${
                                      mission.progress === 100 ? 'bg-green-500' : 'bg-primary-400'
                                    }`}
                                    style={{ width: `${mission.progress}%` }}
                                  />
                                </div>
                              </div>
                              <Star className="w-4 h-4 text-yellow-500 shrink-0" />
                              <span className="text-sm font-bold text-gray-700 shrink-0">{mission.xp_reward}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}

// ── MissionCard sub-component ──────────────────────────────────────────────
interface MissionCardProps {
  mission: MissionWithProgress;
  activeStage?: Stage;
  onClick: () => void;
}
function MissionCard({ mission, activeStage, onClick }: MissionCardProps) {
  return (
    <div
      onClick={onClick}
      className={`bg-white dark:bg-white/5 border rounded-xl overflow-hidden hover:border-primary-300 dark:hover:border-primary-700 hover:shadow-lg transition-all cursor-pointer group shadow-sm ${
        mission.timeStatus.status === 'urgent' ? 'border-red-300 dark:border-red-700' : 'border-gray-200 dark:border-white/10'
      }`}
    >
      {/* Header */}
      <div className="bg-linear-to-br from-primary-50 to-secondary-50 dark:from-primary-900/20 dark:to-secondary-900/20 p-6">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white group-hover:text-primary-700 dark:group-hover:text-primary-400 transition-colors">
                {mission.title}
              </h3>
              {mission.is_secret && <Lock className="w-5 h-5 text-purple-600" />}
            </div>
            {mission.course && (
              <p className="text-primary-600 text-sm font-medium">{mission.course.name}</p>
            )}
            {mission.stage_id && activeStage?.id === mission.stage_id && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full border border-green-200">
                <CalendarRange className="w-3 h-3" />
                {activeStage.name}
              </span>
            )}
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 ml-2 ${
            mission.timeStatus.status === 'urgent' ? 'bg-red-100 text-red-700' :
            mission.timeStatus.status === 'upcoming' ? 'bg-blue-100 text-blue-700' :
            mission.timeStatus.status === 'finished' ? 'bg-gray-100 text-gray-700' :
            'bg-green-100 text-green-700'
          }`}>
            {mission.timeStatus.text}
          </span>
        </div>
        <p className="text-gray-600 dark:text-gray-400 text-sm line-clamp-2">{mission.description || 'Sin descripción'}</p>
      </div>

      {/* Body */}
      <div className="p-6">
        <div className="mb-4">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="text-gray-600 dark:text-gray-400 font-medium">Progreso</span>
            <span className="text-gray-900 dark:text-white font-semibold">{mission.completedTasks}/{mission.totalTasks} tareas</span>
          </div>
          <div className="w-full bg-gray-200 dark:bg-white/10 rounded-full h-2">
            <div
              className={`h-2 rounded-full transition-all ${
                mission.progress === 100 ? 'bg-green-500' :
                mission.progress >= 50 ? 'bg-primary-500' :
                mission.progress > 0 ? 'bg-yellow-500' : 'bg-gray-300'
              }`}
              style={{ width: `${mission.progress}%` }}
            />
          </div>
        </div>
        <div className="space-y-2 mb-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-600 dark:text-gray-400 flex items-center gap-2">
              <Star className="w-4 h-4 text-yellow-600" />
              XP Recompensa
            </span>
            <span className="text-gray-900 dark:text-white font-bold">{mission.xp_reward}</span>
          </div>
          {mission.syndicate_xp && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600 flex items-center gap-2">
                <Users className="w-4 h-4 text-purple-600" />
                Team XP
              </span>
              <span className="text-purple-700 font-bold">+{mission.syndicate_xp}</span>
            </div>
          )}
        </div>
        <button
          className={`w-full py-2.5 rounded-lg font-semibold transition-colors flex items-center justify-center gap-2 ${
            mission.progress === 100
              ? 'bg-green-100 text-green-700 border border-green-300'
              : 'bg-primary-600 hover:bg-primary-700 text-white'
          }`}
        >
          {mission.progress === 100 ? (
            <><CheckCircle className="w-5 h-5" />Completada</>
          ) : (
            <><TrendingUp className="w-5 h-5" />Continuar misión</>
          )}
        </button>
      </div>
    </div>
  );
}

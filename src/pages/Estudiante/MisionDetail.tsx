import { useEffect, useState, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { where } from 'firebase/firestore';
import { 
  ArrowLeft,
  Target,
  Clock,
  Star,
  Users,
  CheckCircle,
  Circle,
  Lock,
  Calendar,
  Award,
  AlertCircle,
  Zap,
  XCircle,
  HourglassIcon,
  CalendarRange
} from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { missionService } from '../../services/mission.service';
import { taskService } from '../../services/task.service';
import { progressService } from '../../services/progress.service';
import type { ResponsabilidadCtx } from '../../services/progress.service';
import { courseTeamMembershipService } from '../../services/course-team-membership.service';
import { courseService } from '../../services/course.service';
import { badgeService } from '../../services/badge.service';
import { stageService } from '../../services/stage.service';
import { cachedFetch, CACHE_TTL } from '../../utils/sessionCache';
import AdrenalineTimer from '../../components/AdrenalineTimer';
import type { Mission } from '../../types/mission.types';
import type { Task } from '../../types/task.types';
import type { Progress } from '../../types/progress.types';
import type { Course } from '../../types/course.types';
import type { Stage } from '../../types/stage.types';

interface TaskWithProgress extends Task {
  progress?: Progress;
  isCompleted: boolean;
  canComplete: boolean;
}

export default function EstudianteMisionDetail() {
  const { id } = useParams<{ id: string }>();
  const authContext = useContext(AuthContext);
  if (!authContext) throw new Error('AuthContext required');
  const { user: currentUser, userProfile } = authContext;
  
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [mission, setMission] = useState<Mission | null>(null);
  const [course, setCourse] = useState<Course | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [tasks, setTasks] = useState<TaskWithProgress[]>([]);
  const [completingTask, setCompletingTask] = useState<string | null>(null);
  const [courseTeamId, setCourseTeamId] = useState<string | null>(null);

  useEffect(() => {
    if (id && currentUser) {
      loadMissionData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, currentUser]);

  const loadMissionData = async () => {
    if (!id || !currentUser) return;

    try {
      setLoading(true);

      // Load mission — caché 5 min (definición estática; el progreso se carga por separado sin caché)
      const missionData = await missionService.getForStudent(id, currentUser.uid);
      if (!missionData) {
        navigate('/estudiante/misiones');
        return;
      }
      
      // Bloquear acceso a misiones secretas
      if (missionData.is_secret) {
        console.warn('⛔ Intento de acceso a misión secreta bloqueado');
        navigate('/estudiante/misiones');
        return;
      }
      
      setMission(missionData);
      const teamMembership = missionData.syndicate_xp
        ? await courseTeamMembershipService.getForStudent(currentUser.uid, missionData.course_id)
        : null;
      setCourseTeamId(teamMembership?.syndicate_id || null);

      // Load course — caché 5 min
      const courseData = await cachedFetch(`course_${missionData.course_id}`, CACHE_TTL.CONTENT, () => courseService.getById(missionData.course_id));
      setCourse(courseData);

      // Load stage if mission belongs to one
      if (missionData.stage_id) {
        const stageData = await cachedFetch(`stage_${missionData.stage_id}`, CACHE_TTL.CONTENT, () => stageService.getById(missionData.stage_id!));
        setStage(stageData);
      } else {
        setStage(null);
      }

      // Load student progress - ✅ SEGURO: Filtrar solo propio progreso — SIN CACHÉ (aprobaciones en tiempo real)
      const studentProgress = await progressService.getAll([
        where('user_id', '==', currentUser.uid),
        where('mission_id', '==', id)
      ]);

      const missionTasks = await taskService.getVisibleForStudent(
        id,
        missionData.course_id,
        currentUser.uid,
        studentProgress.map(progress => progress.task_id),
        missionData.student_can_submit !== false
      );

      // Enrich tasks with progress
      const tasksWithProgress: TaskWithProgress[] = missionTasks.map(task => {
        const taskProgress = studentProgress.find(p => p.task_id === task.id);
        
        // Una tarea está completada (aprobada) si:
        // 1. Tiene completed_at Y
        // 2. Está aprobada (approved) O no requiere aprobación (null)
        const isCompleted = !!taskProgress?.completed_at && 
          (taskProgress?.approval_status === 'approved' || taskProgress?.approval_status === null);
        
        // Una tarea se puede completar si:
        // 1. NO tiene completed_at (nunca se completó), O
        // 2. Está rechazada (puede reintentar)
        // Y además debe estar activa
        const canComplete = (!taskProgress?.completed_at || taskProgress?.approval_status === 'rejected') 
          && task.is_active
          && task.student_can_submit !== false
          && missionData.student_can_submit !== false;

        return {
          ...task,
          progress: taskProgress,
          isCompleted,
          canComplete
        };
      });

      setTasks(tasksWithProgress);

    } catch (error) {
      console.error('Error loading mission:', error);
    } finally {
      setLoading(false);
    }
  };

  // Check and award badges after completing a task
  const checkAndAwardBadges = async () => {
    if (!currentUser || !userProfile) return;

    try {
      console.log('🏆 Verificando badges para otorgar...');

      // Get all missions progress to check for first mission - ✅ SEGURO: Filtrar solo propio progreso
      const userProgress = await progressService.getAll([
        where('user_id', '==', currentUser.uid),
        where('status', '==', 'completed')
      ]);
      
      // Get unique completed missions
      const completedMissions = new Set(userProgress.map(p => p.mission_id));
      console.log('✅ Misiones completadas:', completedMissions.size);

      // Check for "First Mission" badge
      if (completedMissions.size === 1) {
        const hasFirstMissionBadge = await badgeService.hasUserBadge(currentUser.uid, 'first_mission');
        if (!hasFirstMissionBadge) {
          console.log('🎯 ¡Otorgando badge de Primera Misión!');
          await badgeService.awardBadge(
            userProfile.world_id || '',
            currentUser.uid,
            'first_mission',
            { mission_id: mission?.id, timestamp: new Date().toISOString() }
          );
          alert('🎉 ¡Felicitaciones! Has desbloqueado el badge "Primera Misión"');
        }
      }

      // Check for XP milestones
      const userXP = userProfile.xp_total || 0;
      
      if (userXP >= 1000 && !(await badgeService.hasUserBadge(currentUser.uid, 'xp_milestone_1000'))) {
        console.log('🎯 ¡Otorgando badge de 1000 XP!');
        await badgeService.awardBadge(
          userProfile.world_id || '',
          currentUser.uid,
          'xp_milestone_1000',
          { xp: userXP }
        );
        alert('🎉 ¡Felicitaciones! Has alcanzado 1000 XP');
      } else if (userXP >= 500 && !(await badgeService.hasUserBadge(currentUser.uid, 'xp_milestone_500'))) {
        console.log('🎯 ¡Otorgando badge de 500 XP!');
        await badgeService.awardBadge(
          userProfile.world_id || '',
          currentUser.uid,
          'xp_milestone_500',
          { xp: userXP }
        );
        alert('🎉 ¡Felicitaciones! Has alcanzado 500 XP');
      } else if (userXP >= 100 && !(await badgeService.hasUserBadge(currentUser.uid, 'xp_milestone_100'))) {
        console.log('🎯 ¡Otorgando badge de 100 XP!');
        await badgeService.awardBadge(
          userProfile.world_id || '',
          currentUser.uid,
          'xp_milestone_100',
          { xp: userXP }
        );
        alert('🎉 ¡Felicitaciones! Has alcanzado 100 XP');
      }

      // Check for "Perfect Mission" badge (all tasks completed in one mission)
      if (mission) {
        const missionTasks = tasks.filter(t => t.mission_id === mission.id);
        const allTasksCompleted = missionTasks.length > 0 && missionTasks.every(t => t.isCompleted);
        
        if (allTasksCompleted && !(await badgeService.hasUserBadge(currentUser.uid, 'perfect_mission'))) {
          console.log('🎯 ¡Otorgando badge de Misión Perfecta!');
          await badgeService.awardBadge(
            userProfile.world_id || '',
            currentUser.uid,
            'perfect_mission',
            { mission_id: mission.id, mission_title: mission.title }
          );
          alert('🎉 ¡Felicitaciones! Has completado una misión perfecta (todas las tareas)');
        }
      }

    } catch (error) {
      console.error('Error checking badges:', error);
      // No mostramos error al usuario, solo en consola
    }
  };

  const handleCompleteTask = async (taskId: string) => {
    if (!currentUser || !mission || !userProfile) return;

    try {
      setCompletingTask(taskId);

      const task = tasks.find(t => t.id === taskId);
      if (!task) return;
      const teamMembership = mission.syndicate_xp
        ? await courseTeamMembershipService.getForStudent(currentUser.uid, mission.course_id)
        : null;
      const teamId = teamMembership?.syndicate_id || null;
      setCourseTeamId(teamId);

      // Check if progress already exists
      const existingProgress = task.progress;

      if (existingProgress) {
        // Complete the task
        if (mission.requires_approval) {
          // Solo marcar como completado, pendiente de aprobaci\u00f3n (NO otorgar XP todav\u00eda)
          await progressService.completeTaskWithApproval(
            existingProgress.id,
            task.xp_value,
            mission.end_time ? {
              missionId: mission.id,
              missionEndTime: mission.end_time,
              courseId: mission.course_id,
              worldId: mission.world_id,
              stageId: mission.stage_id ?? null
            } as ResponsabilidadCtx : undefined
          );
        } else {
          // Completar y otorgar XP inmediatamente
          await progressService.completeTask(
            existingProgress.id,
            currentUser.uid,
            task.xp_value,
            teamId,
            !!mission.syndicate_xp,
            mission.end_time ? {
              missionId: mission.id,
              missionEndTime: mission.end_time,
              courseId: mission.course_id,
              worldId: mission.world_id,
              stageId: mission.stage_id ?? null
            } as ResponsabilidadCtx : undefined
          );
        }
      } else {
        // Create new progress
        const progressId = await progressService.create({
          world_id: userProfile.world_id || '',
          user_id: currentUser.uid,
          task_id: taskId,
          mission_id: mission.id,
          status: 'pending',
          xp_earned: 0
        });

        if (mission.requires_approval) {
          // Solo marcar como completado, pendiente de aprobaci\u00f3n (NO otorgar XP todav\u00eda)
          await progressService.completeTaskWithApproval(
            progressId,
            task.xp_value,
            mission.end_time ? {
              missionId: mission.id,
              missionEndTime: mission.end_time,
              courseId: mission.course_id,
              worldId: mission.world_id,
              stageId: mission.stage_id ?? null
            } as ResponsabilidadCtx : undefined
          );
        } else {
          // Completar y otorgar XP inmediatamente
          await progressService.completeTask(
            progressId,
            currentUser.uid,
            task.xp_value,
            teamId,
            !!mission.syndicate_xp,
            mission.end_time ? {
              missionId: mission.id,
              missionEndTime: mission.end_time,
              courseId: mission.course_id,
              worldId: mission.world_id,
              stageId: mission.stage_id ?? null
            } as ResponsabilidadCtx : undefined
          );
        }
      }

      // Reload mission data
      await loadMissionData();

      // Check and award badges (solo si NO requiere aprobaci\u00f3n)
      if (!mission.requires_approval) {
        await checkAndAwardBadges();
        
        // Nota: El XP de misión ya NO se otorga automáticamente
        // El docente lo otorgará manualmente desde "Recompensas de Misiones"
      }

    } catch (error) {
      console.error('Error completing task:', error);
      alert('Error al completar la tarea');
    } finally {
      setCompletingTask(null);
    }
  };

  // Nota: Esta función ya NO se usa. El XP de misión lo otorga manualmente el docente
  // desde la sección "Recompensas de Misiones"
  /*
  const checkAndAwardMissionReward = async () => {
    if (!currentUser || !mission || !userProfile) return;

    try {
      // Obtener todas las tareas de la misión
      const allTasksOfMission = await taskService.getByMissionId(mission.id);
      
      // Obtener el progreso del usuario en esta misión
      const userMissionProgress = await progressService.getByUserAndMission(
        currentUser.uid,
        mission.id
      );

      // Verificar si todas las tareas están completadas (y aprobadas si requiere aprobación)
      const allTasksCompleted = allTasksOfMission.every(task => {
        const progress = userMissionProgress.find(p => p.task_id === task.id);
        if (!progress) return false;
        
        // Si requiere aprobación, debe estar aprobada
        if (mission.requires_approval) {
          return progress.approval_status === 'approved';
        }
        // Si no requiere aprobación, solo debe estar completada
        return progress.status === 'completed';
      });

      console.log('🎯 Verificando misión completa:', {
        totalTasks: allTasksOfMission.length,
        completedTasks: userMissionProgress.filter(p => p.status === 'completed').length,
        allTasksCompleted
      });

      if (allTasksCompleted && allTasksOfMission.length > 0) {
        // Verificar si ya se otorgó el XP de la misión (evitar duplicados)
        const missionRewardKey = `mission_reward_${mission.id}`;
        const alreadyAwarded = localStorage.getItem(missionRewardKey);

        if (!alreadyAwarded) {
          console.log('🎉 ¡Misión completada! Otorgando XP de recompensa');
          
          // Otorgar XP de recompensa de la misión
          await progressService.awardMissionReward(
            currentUser.uid,
            mission.id,
            mission.xp_reward,
            userProfile.syndicate_id || null,
            !!mission.syndicate_xp
          );

          // Marcar como otorgado
          localStorage.setItem(missionRewardKey, 'true');

          alert(`🎉 ¡Felicitaciones! Has completado la misión "${mission.title}"\n\n¡Ganaste ${mission.xp_reward} XP de recompensa!`);
          
          // Recargar datos
          await loadMissionData();
        }
      }
    } catch (error) {
      console.error('Error checking mission reward:', error);
    }
  };
  */

  const calculateProgress = (): { completed: number; total: number; percentage: number } => {
    const total = tasks.length;
    const completed = tasks.filter(t => t.isCompleted).length;
    const percentage = total > 0 ? (completed / total) * 100 : 0;
    return { completed, total, percentage };
  };

  const calculateTotalXP = (): { earned: number; total: number } => {
    const earned = tasks
      .filter(t => t.isCompleted)
      .reduce((sum, t) => sum + t.xp_value, 0);
    const total = tasks.reduce((sum, t) => sum + t.xp_value, 0);
    return { earned, total };
  };

  const getMissionTimeStatus = (): {
    status: 'upcoming' | 'active' | 'urgent' | 'finished';
    color: string;
    text: string;
    showTimer: boolean;
  } => {
    if (!mission) return { status: 'active', color: 'text-gray-400', text: '', showTimer: false };

    const now = new Date();
    const startTime = mission.start_time ? new Date(mission.start_time.seconds * 1000) : null;
    const endTime = mission.end_time ? new Date(mission.end_time.seconds * 1000) : null;

    if (startTime && startTime > now) {
      return { 
        status: 'upcoming', 
        color: 'text-blue-400', 
        text: 'Próximamente',
        showTimer: false
      };
    }

    if (endTime) {
      const timeLeft = endTime.getTime() - now.getTime();
      
      if (timeLeft < 0) {
        return { 
          status: 'finished', 
          color: 'text-gray-400', 
          text: 'Finalizada',
          showTimer: false
        };
      }
      
      const hoursLeft = Math.floor(timeLeft / (1000 * 60 * 60));
      
      if (hoursLeft < 24) {
        return { 
          status: 'urgent', 
          color: 'text-red-400', 
          text: 'Tiempo crítico',
          showTimer: true
        };
      }
    }

    return { 
      status: 'active', 
      color: 'text-green-400', 
      text: 'Activa',
      showTimer: mission.end_time !== null
    };
  };

  const formatDate = (timestamp: { seconds: number } | null): string => {
    if (!timestamp) return 'Sin fecha';
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(timestamp.seconds * 1000));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!mission) {
    return (
      <div className="text-center py-12">
        <Target className="w-16 h-16 text-gray-600 mx-auto mb-4" />
        <p className="text-gray-400 mb-4">Misión no encontrada</p>
        <button
          onClick={() => navigate('/estudiante/misiones')}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
        >
          Volver a misiones
        </button>
      </div>
    );
  }

  const progress = calculateProgress();
  const xpStats = calculateTotalXP();
  const timeStatus = getMissionTimeStatus();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <button
          onClick={() => navigate('/estudiante/misiones')}
          className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-lg transition-colors mt-1"
        >
          <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-300" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{mission.title}</h1>
            {mission.is_secret && (
              <span className="px-3 py-1 bg-purple-100 text-purple-700 text-sm rounded-full flex items-center gap-2">
                <Lock className="w-4 h-4" />
                Secreta
              </span>
            )}
          </div>
          {course && (
            <p className="text-primary-600 font-medium">{course.name}</p>
          )}
          {stage && (
            <span className="inline-flex items-center gap-1.5 mt-1 px-2.5 py-1 bg-green-50 text-green-700 text-sm rounded-full border border-green-200 w-fit">
              <CalendarRange className="w-3.5 h-3.5" />
              {stage.name}
            </span>
          )}
        </div>
        <span className={`px-4 py-2 rounded-full font-medium ${
          timeStatus.status === 'urgent' ? 'bg-red-100 text-red-700' :
          timeStatus.status === 'upcoming' ? 'bg-blue-100 text-blue-700' :
          timeStatus.status === 'finished' ? 'bg-gray-100 text-gray-700' :
          'bg-green-100 text-green-700'
        }`}>
          {timeStatus.text}
        </span>
      </div>

      {/* Adrenaline Timer */}
      {timeStatus.showTimer && mission.end_time && (
        <AdrenalineTimer endTime={new Date(mission.end_time.seconds * 1000)} />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content - 2 columns */}
        <div className="lg:col-span-2 space-y-6">
          {/* Mission Info */}
          <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Descripción</h2>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              {mission.description || 'Sin descripción disponible'}
            </p>

            {/* Progress Bar */}
            <div className="mb-6">
              <div className="flex items-center justify-between text-sm mb-2">
                <span className="text-gray-600 dark:text-gray-400 font-medium">Progreso general</span>
                <span className="text-gray-900 dark:text-white font-semibold">
                  {progress.completed}/{progress.total} tareas completadas
                </span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-white/10 rounded-full h-3">
                <div
                  className={`h-3 rounded-full transition-all ${
                    progress.percentage === 100 ? 'bg-green-500' : 'bg-primary-500'
                  }`}
                  style={{ width: `${progress.percentage}%` }}
                ></div>
              </div>
            </div>

            {/* Mission Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-linear-to-br from-yellow-50 to-yellow-100 dark:from-yellow-900/30 dark:to-yellow-800/20 border border-yellow-200 dark:border-yellow-800/30 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Star className="w-4 h-4 text-yellow-600" />
                  <span className="text-gray-600 dark:text-gray-400 text-sm font-medium">XP Base</span>
                </div>
                <p className="text-gray-900 dark:text-white font-bold text-xl">{mission.xp_reward}</p>
              </div>
              {mission.syndicate_xp && (
                <div className="bg-linear-to-br from-purple-50 to-purple-100 dark:from-purple-900/30 dark:to-purple-800/20 border border-purple-200 dark:border-purple-800/30 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Users className="w-4 h-4 text-purple-600" />
                    <span className="text-gray-600 dark:text-gray-400 text-sm font-medium">XP Team</span>
                  </div>
                  <p className="text-purple-700 font-bold text-xl">+{mission.syndicate_xp}</p>
                </div>
              )}
              <div className="bg-linear-to-br from-blue-50 to-blue-100 dark:from-blue-900/30 dark:to-blue-800/20 border border-blue-200 dark:border-blue-800/30 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Calendar className="w-4 h-4 text-blue-600" />
                  <span className="text-gray-600 dark:text-gray-400 text-sm font-medium">Inicio</span>
                </div>
                <p className="text-gray-900 dark:text-white font-semibold text-sm">{formatDate(mission.start_time)}</p>
              </div>
              <div className="bg-linear-to-br from-red-50 to-red-100 dark:from-red-900/30 dark:to-red-800/20 border border-red-200 dark:border-red-800/30 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Clock className="w-4 h-4 text-red-600" />
                  <span className="text-gray-600 dark:text-gray-400 text-sm font-medium">Fin</span>
                </div>
                <p className="text-gray-900 dark:text-white font-semibold text-sm">{formatDate(mission.end_time)}</p>
              </div>
            </div>

            {/* Configuration Badges */}
            {mission.requires_approval && (
              <div className="mt-4 flex items-center gap-2 text-sm text-yellow-700 bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                <AlertCircle className="w-5 h-5" />
                <span>Esta misión requiere aprobación del docente para las tareas completadas</span>
              </div>
            )}
          </div>

          {/* Tasks List */}
          <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <Target className="w-5 h-5 text-secondary-600" />
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Tareas</h2>
              <span className="text-sm px-2 py-1 bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300 rounded-full">
                {progress.completed}/{progress.total}
              </span>
            </div>

            {tasks.length === 0 ? (
              <div className="text-center py-8">
                <Target className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-600">No hay tareas disponibles</p>
              </div>
            ) : (
              <div className="space-y-3">
                {tasks.map((task, index) => {
                  const isPendingApproval = task.progress?.approval_status === 'pending_approval';
                  const isRejected = task.progress?.approval_status === 'rejected';
                  const isApproved = task.progress?.approval_status === 'approved';

                  return (
                    <div
                      key={task.id}
                      className={`border rounded-lg p-4 transition-all ${
                        isApproved && task.isCompleted
                          ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800/30'
                          : isPendingApproval
                          ? 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800/30'
                          : isRejected
                          ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800/30'
                          : task.canComplete
                          ? 'bg-gray-50 dark:bg-white/5 border-gray-200 dark:border-white/10 hover:border-primary-300 dark:hover:border-primary-700'
                          : 'bg-gray-50 dark:bg-white/5 border-gray-200 dark:border-white/10 opacity-60'
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        {/* Task Number/Status */}
                        <div className={`shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${
                          isApproved && task.isCompleted
                            ? 'bg-green-100 text-green-600'
                            : isPendingApproval
                            ? 'bg-yellow-100 text-yellow-600'
                            : isRejected
                            ? 'bg-red-100 text-red-600'
                            : 'bg-gray-200 text-gray-600'
                        }`}>
                          {isApproved && task.isCompleted ? (
                            <CheckCircle className="w-6 h-6" />
                          ) : isPendingApproval ? (
                            <HourglassIcon className="w-6 h-6" />
                          ) : isRejected ? (
                            <XCircle className="w-6 h-6" />
                          ) : (
                            <span className="font-bold">{index + 1}</span>
                          )}
                        </div>

                        {/* Task Content */}
                        <div className="flex-1">
                          <h3 className={`font-semibold mb-1 ${
                            isApproved && task.isCompleted ? 'text-green-700 dark:text-green-400' : 'text-gray-900 dark:text-white'
                          }`}>
                            {task.title}
                          </h3>
                          <p className="text-gray-600 dark:text-gray-400 text-sm mb-3">
                            {task.description || 'Sin descripción'}
                          </p>

                          <div className="flex items-center gap-4 text-sm flex-wrap">
                            <span className="flex items-center gap-1 text-yellow-600 font-medium">
                              <Zap className="w-4 h-4" />
                              {task.xp_value} XP
                            </span>

                            {/* Estado de aprobación */}
                            {isPendingApproval && (
                              <span className="flex items-center gap-1 text-yellow-700 bg-yellow-100 px-2 py-1 rounded-full font-medium">
                                <HourglassIcon className="w-4 h-4" />
                                Pendiente de aprobación
                              </span>
                            )}
                            {isApproved && task.isCompleted && task.progress?.completed_at && (
                              <span className="text-green-600">
                                Aprobada el {new Date(task.progress.completed_at.seconds * 1000).toLocaleDateString('es-ES')}
                              </span>
                            )}
                            {isRejected && (
                              <span className="flex items-center gap-1 text-red-700 bg-red-100 px-2 py-1 rounded-full font-medium">
                                <XCircle className="w-4 h-4" />
                                Rechazada
                              </span>
                            )}
                            {!task.is_active && !task.isCompleted && !isPendingApproval && !isRejected && (
                              <span className="flex items-center gap-1 text-gray-500">
                                <XCircle className="w-4 h-4" />
                                Desactivada
                              </span>
                            )}
                          </div>

                          {/* Mostrar razón de rechazo si existe */}
                          {isRejected && task.progress?.rejection_reason && (
                            <div className="mt-3 p-3 bg-red-100 border border-red-200 rounded-lg">
                              <p className="text-sm text-red-800">
                                <strong>Razón del rechazo:</strong> {task.progress.rejection_reason}
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Complete Button */}
                        {(task.canComplete || isRejected) && (
                          <button
                            onClick={() => handleCompleteTask(task.id)}
                            disabled={completingTask === task.id}
                            className="shrink-0 px-4 py-2 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-400 text-white rounded-lg transition-colors flex items-center gap-2 font-medium"
                          >
                            {completingTask === task.id ? (
                              <>
                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                                {isRejected ? 'Reenviando...' : 'Completando...'}
                              </>
                            ) : (
                              <>
                                <CheckCircle className="w-4 h-4" />
                                {isRejected ? 'Reintentar' : 'Completar'}
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar - 1 column */}
        <div className="space-y-6">
          {/* XP Summary */}
          <div className="bg-linear-to-br from-yellow-50 to-yellow-100 dark:from-yellow-900/30 dark:to-yellow-800/20 border border-yellow-200 dark:border-yellow-800/30 rounded-xl p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-yellow-500/10 rounded-lg">
                <Award className="w-6 h-6 text-yellow-600" />
              </div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Recompensas</h2>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-gray-600 dark:text-gray-400 font-medium">XP Ganado</span>
                <span className="text-yellow-600 font-bold text-2xl">{xpStats.earned}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-600 dark:text-gray-400 font-medium">XP Total</span>
                <span className="text-gray-900 dark:text-white font-bold text-2xl">{xpStats.total}</span>
              </div>
              
              {mission.syndicate_xp && courseTeamId && (
                <div className="pt-3 border-t border-yellow-300">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600 flex items-center gap-2 font-medium">
                      <Users className="w-4 h-4" />
                      Bonus Team
                    </span>
                    <span className="text-purple-600 font-bold text-xl">
                      +{mission.syndicate_xp}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Por completar tareas
                  </p>
                </div>
              )}
            </div>

            {progress.percentage === 100 && (
              <div className="mt-4 p-3 bg-green-100 border border-green-200 rounded-lg text-center">
                <CheckCircle className="w-8 h-8 text-green-600 mx-auto mb-2" />
                <p className="text-green-700 font-semibold">¡Misión completada!</p>
              </div>
            )}
          </div>

          {/* Quick Stats */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Estadísticas</h2>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-gray-600 flex items-center gap-2 font-medium">
                  <Target className="w-4 h-4" />
                  Progreso
                </span>
                <span className="text-gray-900 font-bold">{progress.percentage.toFixed(0)}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-600 flex items-center gap-2 font-medium">
                  <CheckCircle className="w-4 h-4" />
                  Completadas
                </span>
                <span className="text-green-600 font-bold">{progress.completed}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-600 flex items-center gap-2 font-medium">
                  <Circle className="w-4 h-4" />
                  Pendientes
                </span>
                <span className="text-primary-600 font-bold">{progress.total - progress.completed}</span>
              </div>
            </div>
          </div>

          {/* Help Card */}
          {mission.requires_approval && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <AlertCircle className="w-5 h-5 text-blue-600" />
                <h3 className="font-semibold text-gray-900">Nota importante</h3>
              </div>
              <p className="text-gray-600 text-sm">
                Las tareas de esta misión requieren aprobación. Una vez completadas, 
                el docente revisará tu trabajo antes de otorgar los puntos.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

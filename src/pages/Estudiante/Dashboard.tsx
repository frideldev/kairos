import { useEffect, useState, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { where } from 'firebase/firestore';
import { 
  BookOpen, 
  Target, 
  Trophy, 
  TrendingUp, 
  Users, 
  Star,
  Clock,
  ArrowRight,
  Zap,
  QrCode,
  Lightbulb,
  Flame,
  Shield,
  FileText,
  Thermometer
} from 'lucide-react';
import KairosGuardian from '../../components/KairosGuardian';
import { GUARDIAN_META, getGuardianPhase } from '../../components/KairosGuardian/utils';
import { AuthContext } from '../../contexts/AuthContext';
import { courseService } from '../../services/course.service';
import { missionService } from '../../services/mission.service';
import { progressService } from '../../services/progress.service';
import { syndicateService } from '../../services/syndicate.service';
import { courseTeamMembershipService } from '../../services/course-team-membership.service';
import { enrollmentService } from '../../services/enrollment.service';
import { userService } from '../../services/user.service';
import { stageService } from '../../services/stage.service';
import { worldService } from '../../services/world.service';
import { entrepreneurshipThermometerService } from '../../services/entrepreneurship-thermometer.service';
import { cachedFetch, CACHE_TTL } from '../../utils/sessionCache';
import { SoftSkillService } from '../../services/soft-skill.service';
import { StreakService } from '../../services/streak.service';
import { isCourseModuleEnabled } from '../../constants/courseModules';
import EntrepreneurshipThermometerCard from '../../components/Courses/EntrepreneurshipThermometerCard';
import type { Course } from '../../types/course.types';
import type { Stage } from '../../types/stage.types';
import type { Mission } from '../../types/mission.types';
import type { Syndicate } from '../../types/syndicate.types';
import type { SoftSkillSummary } from '../../types/soft-skill.types';
import type { StreakData } from '../../types/user.types';
import type { WorldCategory } from '../../types/world.types';
import type { ThermometerWindowSummary } from '../../utils/entrepreneurship-thermometer';

interface StudentStats {
  totalXP: number;
  level: number;
  activeMissions: number;
  completedMissions: number;
  currentRank: number;
  totalStudents: number;
}

export default function EstudianteDashboard() {
  const authContext = useContext(AuthContext);
  if (!authContext) throw new Error('AuthContext required');
  const { user: currentUser, userProfile } = authContext;
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<StudentStats>({
    totalXP: 0,
    level: 1,
    activeMissions: 0,
    completedMissions: 0,
    currentRank: 0,
    totalStudents: 0
  });
  const [enrolledCourses, setEnrolledCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [streak, setStreak] = useState<StreakData | null>(null);
  const [activeMissions, setActiveMissions] = useState<Mission[]>([]);
  const [syndicate, setSyndicate] = useState<Syndicate | null>(null);
  const [teamCourseId, setTeamCourseId] = useState<string | null>(null);
  const [courseActiveStages, setCourseActiveStages] = useState<Map<string, Stage>>(new Map());
  const [softSkillPreview, setSoftSkillPreview] = useState<SoftSkillSummary | null>(null);
  const [courseCategory, setCourseCategory] = useState<WorldCategory | null>(null);
  const [thermometerSummary, setThermometerSummary] = useState<ThermometerWindowSummary | null>(null);
  const [thermometerError, setThermometerError] = useState('');
  const selectedCourse = enrolledCourses.find(course => course.id === selectedCourseId) ??
    enrolledCourses[0] ??
    null;
  const rankingsEnabled = !!selectedCourse &&
    isCourseModuleEnabled(selectedCourse.modules, 'rankings');
  const qrAttendanceEnabled = !!selectedCourse &&
    isCourseModuleEnabled(selectedCourse.modules, 'qrAttendance');
  const softSkillsEnabled = !!selectedCourse &&
    isCourseModuleEnabled(selectedCourse.modules, 'softSkills');
  const justificationsEnabled = !!selectedCourse &&
    isCourseModuleEnabled(selectedCourse.modules, 'justifications');
  const teamsEnabled = !!selectedCourse &&
    isCourseModuleEnabled(selectedCourse.modules, 'teams');

  useEffect(() => {
    if (currentUser) {
      loadDashboardData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  const loadDashboardData = async (preferredCourseId?: string) => {
    if (!currentUser) return;

    try {
      setLoading(true);

      // ✅ OPTIMIZADO: Paralelizar queries independientes
      const [userData, activeCourses] = await Promise.all([
        userService.getById(currentUser.uid),
        courseService.getEnrolledByUserId(currentUser.uid)
      ]);
      const primaryCourse = activeCourses.find(course => course.id === preferredCourseId) ??
        activeCourses[0] ??
        null;
      const displayedCourses = activeCourses.slice(0, 4);
      const coursesWithStages = primaryCourse &&
        !displayedCourses.some(course => course.id === primaryCourse.id)
        ? [...displayedCourses, primaryCourse]
        : displayedCourses;
      setSelectedCourseId(primaryCourse?.id ?? '');
      setEnrolledCourses(activeCourses);

      const totalXP = userData?.xp_total || 0;
      const level = Math.floor(totalXP / 1000) + 1; // 1000 XP por nivel

      console.log('📝 Dashboard: Cursos con matrícula activa:', activeCourses.length, activeCourses);
      setStreak(primaryCourse
        ? await StreakService.getStreakData(currentUser.uid, primaryCourse.id)
        : null);
      const courseRankingsEnabled = !!primaryCourse &&
        isCourseModuleEnabled(primaryCourse.modules, 'rankings');
      const teamCourse = primaryCourse &&
        isCourseModuleEnabled(primaryCourse.modules, 'teams')
        ? primaryCourse
        : null;
      setTeamCourseId(teamCourse?.id || null);
      setSoftSkillPreview(null);
      setCourseCategory(null);
      setThermometerSummary(null);
      setThermometerError('');

      let selectedCourseCategory: WorldCategory | null = null;
      if (primaryCourse) {
        try {
          const world = await worldService.getById(primaryCourse.world_id);
          selectedCourseCategory = world?.category ?? null;
        } catch (error) {
          console.error('Error loading selected course category:', error);
        }
      }
      setCourseCategory(selectedCourseCategory);

      if (primaryCourse && isCourseModuleEnabled(primaryCourse.modules, 'softSkills')) {
        try {
          const preview = await SoftSkillService.getSoftSkillSummary(
            currentUser.uid,
            primaryCourse.id,
            primaryCourse.world_id
          );
          setSoftSkillPreview(preview);
        } catch (error) {
          console.error('Error loading soft skill dashboard preview:', error);
        }
        if (selectedCourseCategory === 'emprendimiento') {
          try {
            const summary = await entrepreneurshipThermometerService.getForStudent(
              primaryCourse.id,
              currentUser.uid,
              primaryCourse.thermometer_proactivity_weights
            );
            setThermometerSummary(summary);
          } catch (error) {
            console.error('Error loading dashboard entrepreneurship thermometer:', error);
            setThermometerError('No se pudo cargar el Termómetro emprendedor.');
          }
        }
      }

      // Load active stage for the visible courses and the selected course.
      const stageEntries = await Promise.all(
        coursesWithStages.map(async (c) => {
          const active = await stageService.getActiveByCourseId(c.id);
          return [c.id, active] as [string, Stage | null];
        })
      );
      const stagesMap = new Map<string, Stage>();
      stageEntries.forEach(([cId, stage]) => { if (stage) stagesMap.set(cId, stage); });
      setCourseActiveStages(stagesMap);

      // Keep dashboard missions scoped to the selected active course.
      const now = new Date();
      const allMissions = primaryCourse
        ? await missionService.getByCourseId(primaryCourse.id)
        : [];

      const activeMissionsList = allMissions.filter(m => {
        const startTime = m.start_time ? new Date(m.start_time.seconds * 1000) : null;
        const endTime = m.end_time ? new Date(m.end_time.seconds * 1000) : null;
        // Filtrar misiones secretas - no deben ser visibles para estudiantes
        return (!startTime || startTime <= now) && (!endTime || endTime >= now) && !m.is_secret;
      });

      setActiveMissions(activeMissionsList.slice(0, 5)); // Show max 5

      const worldId = primaryCourse?.world_id || userData?.world_id || '';
      const [studentProgress, allStudents] = await Promise.all([
        progressService.getAll([where('user_id', '==', currentUser.uid)]),
        courseRankingsEnabled
          ? cachedFetch(`users_role_estudiante_${worldId}`, CACHE_TTL.RANKING, () => userService.getByRole(worldId, 'estudiante'))
          : Promise.resolve([])
      ]);

      const completedMissionsCount = new Set(
        studentProgress.filter(p => 
          p.completed_at && 
          (p.approval_status === 'approved' || p.approval_status === null)
        ).map(p => p.mission_id)
      ).size;

      // Ranking acotado al curso principal (evita contar estudiantes de otros cursos del mundo)
      let rankingStudents = allStudents;
      if (courseRankingsEnabled && primaryCourse) {
        const primaryEnrollments = await enrollmentService.getCourseEnrollments(primaryCourse.id);
        const primaryEnrolledIds = new Set(primaryEnrollments.map(e => e.user_id));
        const courseScoped = allStudents.filter(s => primaryEnrolledIds.has(s.id));
        if (courseScoped.length > 0) rankingStudents = courseScoped;
      }
      const sortedStudents = [...rankingStudents].sort((a, b) => (b.xp_total || 0) - (a.xp_total || 0));
      const currentRank = sortedStudents.findIndex(s => s.id === currentUser.uid) + 1;

      if (teamCourse) {
        const membership = await courseTeamMembershipService.getForStudent(
          currentUser.uid,
          teamCourse.id
        );
        const studentTeam = membership
          ? await syndicateService.getById(membership.syndicate_id)
          : null;
        setSyndicate(studentTeam);
      } else {
        setSyndicate(null);
      }

      setStats({
        totalXP,
        level,
        activeMissions: activeMissionsList.length,
        completedMissions: completedMissionsCount,
        currentRank: courseRankingsEnabled ? currentRank : 0,
        totalStudents: courseRankingsEnabled ? rankingStudents.length : 0
      });

    } catch (error) {
      console.error('Error loading dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const getMissionTimeStatus = (mission: Mission): { status: string; color: string; text: string } => {
    const now = new Date();
    const startTime = mission.start_time ? new Date(mission.start_time.seconds * 1000) : null;
    const endTime = mission.end_time ? new Date(mission.end_time.seconds * 1000) : null;

    if (startTime && startTime > now) {
      return { status: 'upcoming', color: 'text-blue-400', text: 'Próximamente' };
    }

    if (endTime) {
      const timeLeft = endTime.getTime() - now.getTime();
      const hoursLeft = Math.floor(timeLeft / (1000 * 60 * 60));
      
      if (hoursLeft < 0) {
        return { status: 'finished', color: 'text-gray-400', text: 'Finalizada' };
      }
      if (hoursLeft < 24) {
        return { status: 'urgent', color: 'text-red-400', text: `${hoursLeft}h restantes` };
      }
      const daysLeft = Math.floor(hoursLeft / 24);
      return { status: 'active', color: 'text-green-400', text: `${daysLeft} días restantes` };
    }

    return { status: 'active', color: 'text-green-400', text: 'Sin límite' };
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
      {/* ── GREETING ── */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Hola, {userProfile?.name || currentUser?.displayName || 'estudiante'} 👋
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5 capitalize">
          {new Date().toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
      </div>
      {enrolledCourses.length > 0 && (
        <div className="rounded-xl border border-primary-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-white/5">
          <label
            htmlFor="student-dashboard-course"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400"
          >
            Curso activo del dashboard
          </label>
          <select
            id="student-dashboard-course"
            value={selectedCourse?.id ?? ''}
            disabled={enrolledCourses.length === 1}
            onChange={event => {
              const nextCourseId = event.target.value;
              setSelectedCourseId(nextCourseId);
              void loadDashboardData(nextCourseId);
            }}
            className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm font-medium text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-default disabled:opacity-100 dark:border-white/15 dark:bg-gray-900 dark:text-white sm:max-w-md"
          >
            {enrolledCourses.map(course => (
              <option key={course.id} value={course.id}>{course.name}</option>
            ))}
          </select>
        </div>
      )}

      {/* ── STATS ROW ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          onClick={() => navigate(selectedCourse?.id ? `/estudiante/bitacora/${selectedCourse.id}` : '/estudiante/bitacora')}
          className="text-left bg-linear-to-br from-orange-50 to-amber-50 dark:from-orange-950/30 dark:to-amber-900/20 border border-orange-200 dark:border-orange-800/30 rounded-xl p-4 sm:p-5 hover:border-orange-400 dark:hover:border-orange-600 transition-all hover:shadow-sm"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="p-2.5 bg-orange-500/10 rounded-lg">
              <Flame className="w-5 h-5 text-orange-500" />
            </div>
            <span className="text-2xl font-bold text-orange-600 dark:text-orange-400">
              {streak?.current_streak ?? 0}
            </span>
          </div>
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
            Racha{selectedCourse ? ` · ${selectedCourse.name}` : ''}
          </p>
          <p className="text-sm font-semibold text-gray-900 dark:text-white mt-0.5">
            {(streak?.current_streak ?? 0) > 0 ? 'días seguidos 🔥' : 'Empieza hoy'}
          </p>
        </button>

        {/* XP + Nivel — informacional */}
        <div className="bg-linear-to-br from-primary-50 to-primary-100 dark:from-primary-900/30 dark:to-primary-800/20 border border-primary-200 dark:border-primary-800/30 rounded-xl p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="p-2.5 bg-primary-500/10 rounded-lg">
              <Star className="w-5 h-5 text-primary-600 dark:text-primary-400" />
            </div>
            <span className="text-2xl font-bold text-primary-700 dark:text-primary-400">{stats.totalXP}</span>
          </div>
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400">XP Total</p>
          <p className="text-sm font-semibold text-gray-900 dark:text-white mt-0.5">Nivel {stats.level}</p>
        </div>

        {rankingsEnabled && <button
          onClick={() => navigate(
            selectedCourse
              ? `/estudiante/ranking/curso/${selectedCourse.id}`
              : '/estudiante/ranking'
          )}
          className="text-left bg-linear-to-br from-yellow-50 to-yellow-100 dark:from-yellow-950/30 dark:to-yellow-900/20 border border-yellow-200 dark:border-yellow-800/30 rounded-xl p-4 sm:p-5 hover:border-yellow-400 dark:hover:border-yellow-600 transition-all hover:shadow-sm"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="p-2.5 bg-yellow-500/10 rounded-lg">
              <TrendingUp className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
            </div>
            <span className="text-2xl font-bold text-yellow-700 dark:text-yellow-400">
              {stats.currentRank > 0 ? `#${stats.currentRank}` : '—'}
            </span>
          </div>
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400">Ranking</p>
          <p className="text-sm font-semibold text-gray-900 dark:text-white mt-0.5">de {stats.totalStudents}</p>
        </button>}

        {/* Misiones — clickeable → /misiones */}
        <button
          onClick={() => navigate('/estudiante/misiones')}
          className="text-left bg-linear-to-br from-secondary-50 to-secondary-100 dark:from-secondary-900/30 dark:to-secondary-800/20 border border-secondary-200 dark:border-secondary-800/30 rounded-xl p-4 sm:p-5 hover:border-secondary-400 dark:hover:border-secondary-600 transition-all hover:shadow-sm"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="p-2.5 bg-secondary-500/10 rounded-lg">
              <Target className="w-5 h-5 text-secondary-600 dark:text-secondary-400" />
            </div>
            <span className="text-2xl font-bold text-secondary-700 dark:text-secondary-400">{stats.activeMissions}</span>
          </div>
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400">Misiones</p>
          <p className="text-sm font-semibold text-gray-900 dark:text-white mt-0.5">activas</p>
        </button>
      </div>

      {/* ── MAIN GRID ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT 2/3 */}
        <div className="lg:col-span-2 space-y-6">

          {/* QUICK ACTIONS — 3 acciones únicas no representadas en otros elementos */}
          <div className="grid grid-cols-3 gap-3">
            {qrAttendanceEnabled && <button
              onClick={() => navigate('/estudiante/qr-scanner')}
              className="flex flex-col items-center gap-3 p-4 sm:p-5 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800/30 rounded-xl hover:bg-green-100 dark:hover:bg-green-900/40 transition-all hover:shadow-sm"
            >
              <div className="p-3 bg-green-500/15 rounded-xl">
                <QrCode className="w-6 h-6 text-green-600 dark:text-green-400" />
              </div>
              <span className="text-sm font-semibold text-gray-800 dark:text-gray-200 text-center leading-tight">Escanear QR</span>
            </button>}
            {softSkillsEnabled && selectedCourse && (
            <Link
                to={`/estudiante/cursos/${selectedCourse.id}/soft-skills`}
                className="flex flex-col items-center gap-2 p-4 sm:p-5 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800/30 rounded-xl hover:bg-purple-100 dark:hover:bg-purple-900/40 transition-all hover:shadow-sm overflow-hidden"
              >
                {/* Icon / Mastery emoji */}
                <div className="p-2.5 bg-purple-500/15 rounded-xl">
                  {courseCategory === 'emprendimiento'
                    ? <Thermometer className="w-6 h-6 text-orange-600 dark:text-orange-400" />
                    : softSkillPreview
                    ? <span className="text-xl leading-none block">{softSkillPreview.mastery_level_info.icon}</span>
                    : <Lightbulb className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                  }
                </div>
                <span className="text-sm font-semibold text-gray-800 dark:text-gray-200 text-center leading-tight">Soft Skills</span>
                {courseCategory === 'emprendimiento' ? (
                  thermometerError ? (
                    <span role="alert" className="text-center text-[10px] text-red-600 dark:text-red-300">
                      {thermometerError}
                    </span>
                  ) : thermometerSummary ? (
                    <EntrepreneurshipThermometerCard summary={thermometerSummary} compact />
                  ) : (
                    <span className="text-[10px] text-orange-600 dark:text-orange-300">
                      Cargando termómetro…
                    </span>
                  )
                ) : softSkillPreview ? (
                  <>
                    <span className="text-[11px] font-extrabold text-purple-700 dark:text-purple-300 tracking-wide leading-none">
                      {softSkillPreview.mastery_level_info.name}
                    </span>
                    <span className="text-[10px] text-purple-500 dark:text-purple-400 font-medium leading-none">
                      {softSkillPreview.total_xp} XP
                    </span>
                    {/* Progress bar */}
                    <div className="w-full bg-purple-200/60 dark:bg-purple-800/40 rounded-full h-1 mt-0.5">
                      <div
                        className="bg-purple-500 dark:bg-purple-400 h-1 rounded-full transition-all duration-500"
                        style={{
                          width: softSkillPreview.xp_to_next_level !== null
                            ? `${Math.min(100, Math.round(
                                ((softSkillPreview.total_xp - softSkillPreview.mastery_level_info.min_xp) /
                                ((softSkillPreview.mastery_level_info.max_xp! - softSkillPreview.mastery_level_info.min_xp))) * 100
                              ))}%`
                            : '100%'
                        }}
                      />
                    </div>
                  </>
                ) : (
                  <span className="text-[10px] text-purple-400 dark:text-purple-500">Ver progreso →</span>
                )}
              </Link>
            )}
            {enrolledCourses.length === 0 && (
              <button
                onClick={() => navigate('/estudiante/cursos')}
                className="flex flex-col items-center gap-3 p-4 sm:p-5 bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800/30 rounded-xl hover:bg-primary-100 dark:hover:bg-primary-900/40 transition-all hover:shadow-sm"
              >
                <div className="p-3 bg-primary-500/15 rounded-xl">
                  <BookOpen className="w-6 h-6 text-primary-600 dark:text-primary-400" />
                </div>
                <span className="text-sm font-semibold text-gray-800 dark:text-gray-200 text-center leading-tight">Explorar Cursos</span>
              </button>
            )}
            {justificationsEnabled && <button
              onClick={() => navigate('/estudiante/mis-justificaciones')}
              className="flex flex-col items-center gap-3 p-4 sm:p-5 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800/30 rounded-xl hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-all hover:shadow-sm"
            >
              <div className="p-3 bg-blue-500/15 rounded-xl">
                <FileText className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              </div>
              <span className="text-sm font-semibold text-gray-800 dark:text-gray-200 text-center leading-tight">Justificaciones</span>
            </button>}
          </div>

          {/* CURSOS */}
          <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-primary-600" />
                <h2 className="text-base font-semibold text-gray-900 dark:text-white">Mis Cursos</h2>
              </div>
              <Link
                to="/estudiante/cursos"
                aria-label="Ver todos los cursos disponibles"
                className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm font-medium text-primary-600 hover:bg-primary-50 hover:text-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:hover:bg-primary-900/20"
              >
                Ver todos los cursos <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {enrolledCourses.length === 0 ? (
              <div className="text-center py-8">
                <BookOpen className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                <p className="text-gray-500 dark:text-gray-400 text-sm">No estás inscrito en ningún curso</p>
                <button
                  onClick={() => navigate('/estudiante/cursos')}
                  className="mt-3 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm transition-colors"
                >
                  Explorar cursos
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {enrolledCourses.slice(0, 4).map(course => {
                  const activeStage = courseActiveStages.get(course.id);
                  return (
                    <Link
                      key={course.id}
                      to={`/estudiante/cursos/${course.id}`}
                      aria-label={`Ver detalles del curso ${course.name}`}
                      className="group bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-4 hover:border-primary-300 dark:hover:border-primary-700 hover:bg-primary-50/50 dark:hover:bg-primary-900/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 transition-all"
                    >
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <h3 className="text-gray-900 dark:text-white font-semibold text-sm leading-snug">
                          {course.name}
                        </h3>
                        {activeStage && (
                          <span className="shrink-0 flex items-center gap-1 text-[10px] font-medium bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 px-2 py-0.5 rounded-full border border-green-200 dark:border-green-700/30">
                            <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block" />
                            {activeStage.name}
                          </span>
                        )}
                      </div>
                      <p className="text-gray-500 dark:text-gray-400 text-xs line-clamp-2 mb-3">
                        {course.description}
                      </p>
                      <span className="text-xs text-primary-600 dark:text-primary-400 font-medium">
                        Ver detalles →
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* MISIONES ACTIVAS */}
          <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-secondary-600" />
                <h2 className="text-base font-semibold text-gray-900 dark:text-white">Misiones Activas</h2>
              </div>
              <button
                onClick={() => navigate('/estudiante/misiones')}
                className="text-secondary-600 hover:text-secondary-700 text-xs font-medium flex items-center gap-1"
              >
                Ver todas <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {activeMissions.length === 0 ? (
              <div className="text-center py-8">
                <Target className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                <p className="text-gray-500 dark:text-gray-400 text-sm">No hay misiones activas disponibles</p>
              </div>
            ) : (
              <div className="space-y-2">
                {activeMissions.map(mission => {
                  const timeStatus = getMissionTimeStatus(mission);
                  return (
                    <div
                      key={mission.id}
                      onClick={() => navigate(`/estudiante/misiones/${mission.id}`)}
                      className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl hover:border-secondary-300 dark:hover:border-secondary-700 hover:bg-secondary-50/50 dark:hover:bg-secondary-900/10 transition-all cursor-pointer"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <h3 className="text-gray-900 dark:text-white font-medium text-sm truncate">{mission.title}</h3>
                          {mission.is_secret && (
                            <span className="shrink-0 px-1.5 py-0.5 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 text-[10px] rounded">
                              Secreta
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-xs text-gray-500">
                          <span className="flex items-center gap-1 text-yellow-600 dark:text-yellow-400">
                            <Star className="w-3 h-3" />
                            {mission.xp_reward} XP
                          </span>
                          {mission.syndicate_xp && (
                            <span className="flex items-center gap-1 text-purple-600 dark:text-purple-400">
                              <Users className="w-3 h-3" />
                              +{mission.syndicate_xp}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 text-xs shrink-0">
                        <Clock className={`w-3.5 h-3.5 ${timeStatus.color}`} />
                        <span className={timeStatus.color}>{timeStatus.text}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT SIDEBAR 1/3 */}
        <div className="space-y-5">
          {/* � GUARDIÁN + RACHA — card hero personalizado */}
          <div className="bg-linear-to-br from-orange-500 to-amber-500 dark:from-orange-600 dark:to-amber-600 rounded-2xl p-5 text-white shadow-lg shadow-orange-200/60 dark:shadow-orange-900/30">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Flame className="w-5 h-5" />
                <h3 className="font-semibold">
                  {userProfile?.guardian_type
                    ? (userProfile.guardian_nickname || GUARDIAN_META[userProfile.guardian_type].label)
                    : 'Mi Racha'}
                </h3>
              </div>
              {(streak?.streak_shield_count ?? 0) > 0 && (
                <div className="flex items-center gap-1 bg-white/20 rounded-full px-2.5 py-1" title="Escudos disponibles">
                  <Shield className="w-3.5 h-3.5" />
                  <span className="text-xs font-bold">{streak!.streak_shield_count}</span>
                </div>
              )}
            </div>

            {/* Mascota animada */}
            {userProfile?.guardian_type && (
              <div className="flex flex-col items-center mb-3">
                <div className="drop-shadow-lg">
                  <KairosGuardian
                    guardianType={userProfile.guardian_type}
                    xp={stats.totalXP}
                    size={96}
                    animated={true}
                    showBadge={true}
                  />
                </div>
                <p className="text-white/90 text-xs font-semibold mt-2">
                  {GUARDIAN_META[userProfile.guardian_type].phaseNames[getGuardianPhase(stats.totalXP)]}
                </p>
                <p className="text-white/60 text-[10px]">
                  {GUARDIAN_META[userProfile.guardian_type].element} · {GUARDIAN_META[userProfile.guardian_type].description}
                </p>
              </div>
            )}

            {/* Número grande de racha */}
            <div className="text-center py-3">
              <div className="text-7xl font-black tabular-nums leading-none">
                {streak?.current_streak ?? 0}
              </div>
              <p className="text-orange-100 text-sm mt-2">
                {(streak?.current_streak ?? 0) === 1 ? 'día consecutivo' : 'días consecutivos'}
              </p>
              {selectedCourse && (
                <p className="text-orange-100/80 text-xs mt-1">
                  {selectedCourse.name}
                </p>
              )}
            </div>

            {/* Récord */}
            {(streak?.longest_streak ?? 0) > 0 && (
              <div className="flex items-center justify-center gap-2 bg-white/15 rounded-xl p-2.5 mb-4">
                <Trophy className="w-4 h-4 text-yellow-200" />
                <span className="text-sm">
                  Récord: <span className="font-bold">{streak!.longest_streak} días</span>
                </span>
              </div>
            )}

            {/* Mensaje motivacional */}
            <p className="text-center text-orange-100 text-xs leading-relaxed">
              {(streak?.current_streak ?? 0) === 0
                ? '¡Completa una micro-misión hoy para empezar!'
                : (streak?.current_streak ?? 0) < 7
                ? '¡Sigue así, vas construyendo el hábito!'
                : (streak?.current_streak ?? 0) < 30
                ? '¡Impresionante constancia! No la rompas.'
                : '¡Leyenda! Eres una máquina de constancia.'}
            </p>

            <button
              onClick={() => navigate(
                selectedCourse?.id
                  ? `/estudiante/bitacora/${selectedCourse.id}`
                  : '/estudiante/bitacora'
              )}
              className="w-full mt-4 py-2.5 bg-white/20 hover:bg-white/30 rounded-xl text-sm font-semibold transition-colors"
            >
              Ver Bitácora →
            </button>
          </div>

          {/* TEAMS — compacto */}
          {teamsEnabled && <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-3">
              <Users className="w-4 h-4 text-purple-600" />
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm">Mi Team</h3>
            </div>
            {syndicate ? (
              <div>
                <p className="font-bold text-gray-900 dark:text-white mb-3 truncate">{syndicate.name}</p>
                <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mb-3">
                  <span>XP del Team</span>
                  <span className="font-bold text-purple-700 dark:text-purple-400 flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5" />
                    {syndicate.total_xp}
                  </span>
                </div>
                <button
                  onClick={() => navigate(`/estudiante/sindicato?courseId=${teamCourseId || ''}`)}
                  className="w-full px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm transition-colors font-medium"
                >
                  Ver detalles
                </button>
              </div>
            ) : (
              <div className="text-center py-2">
                <p className="text-gray-500 dark:text-gray-400 text-xs mb-3">
                  Aún no perteneces a un Team
                </p>
                <button
                  onClick={() => navigate(`/estudiante/sindicatos?courseId=${teamCourseId || ''}`)}
                  className="w-full px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm transition-colors font-medium"
                >
                  Ver Teams del curso
                </button>
              </div>
            )}
          </div>}
        </div>
      </div>
    </div>
  );
}

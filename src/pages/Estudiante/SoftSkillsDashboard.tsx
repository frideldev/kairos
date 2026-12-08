import React, { useState, useEffect, useContext, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import {
  Trophy, TrendingUp, Clock, Lightbulb, Heart, ChevronRight,
  Zap, Award, CalendarRange, ShieldCheck, Flame
} from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { SoftSkillService } from '../../services/soft-skill.service';
import { courseEvaluationService } from '../../services/course-evaluation.service';
import { stageService } from '../../services/stage.service';
import { ClassSessionService } from '../../services/class-session.service';
import { StreakService } from '../../services/streak.service';
import { courseService } from '../../services/course.service';
import { worldService } from '../../services/world.service';
import { courseValueService } from '../../services/course-value.service';
import { entrepreneurshipThermometerService } from '../../services/entrepreneurship-thermometer.service';
import {
  getCourseValueDisplaySettings,
  getCourseValueLogName
} from '../../utils/course-value-display';
import EntrepreneurshipThermometerCard from '../../components/Courses/EntrepreneurshipThermometerCard';
import type { ThermometerWindowSummary } from '../../utils/entrepreneurship-thermometer';
import type { SoftSkillSummary, SoftSkillLog } from '../../types/soft-skill.types';
import type { CourseEvaluationSnapshot } from '../../types/course-evaluation.types';
import type { CourseValueSetting } from '../../types/course-value.types';
import type { StreakData } from '../../types/user.types';

export const SoftSkillsDashboard: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const authContext = useContext(AuthContext);
  const currentUser = authContext?.user;
  const userProfile = authContext?.userProfile;
  const [summary, setSummary] = useState<SoftSkillSummary | null>(null);
  const [logs, setLogs] = useState<SoftSkillLog[]>([]);
  const [evaluations, setEvaluations] = useState<CourseEvaluationSnapshot[]>([]);
  const [streakData, setStreakData] = useState<StreakData | null>(null);
  const [isEntrepreneurship, setIsEntrepreneurship] = useState(false);
  const [thermometer, setThermometer] = useState<ThermometerWindowSummary | null>(null);
  const [thermometerError, setThermometerError] = useState('');
  const [courseValueSettings, setCourseValueSettings] = useState<CourseValueSetting[]>([]);
  const [courseValueXP, setCourseValueXP] = useState<Map<string, number>>(new Map());
  const [rankingValueId, setRankingValueId] = useState('');
  const [streakValueId, setStreakValueId] = useState('');
  const [qrAttendanceEnabled, setQrAttendanceEnabled] = useState(true);
  const [dashboardError, setDashboardError] = useState('');
  const [loading, setLoading] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [attendanceStats, setAttendanceStats] = useState<{
    stageName: string;
    attended: number;
    total: number;
    rate: number;
  } | null>(null);

  const loadData = useCallback(async () => {
    if (!currentUser || !userProfile?.world_id) {
      console.warn('No hay usuario autenticado o world_id');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setDashboardError('');
      setSummary(null);
      setAttendanceStats(null);
      const studentId = currentUser.uid;
      const worldId = userProfile.world_id;
      const course = await courseService.getById(courseId!);
      setQrAttendanceEnabled(course?.modules?.qrAttendance ?? true);
      setRankingValueId(course?.ranking_value_id ?? '');
      setStreakValueId(course?.streak_value_id ?? '');
      const [valueSettings, valueXPByStudent] = await Promise.all([
        courseValueService.getForCourse(courseId!),
        SoftSkillService.getCourseValueXPByStudent(courseId!, [studentId])
      ]);
      setCourseValueSettings(valueSettings);
      setCourseValueXP(valueXPByStudent.get(studentId) ?? new Map<string, number>());
      const world = await worldService.getById(course?.world_id ?? worldId);
      const entrepreneurship = world?.category === 'emprendimiento';
      setIsEntrepreneurship(entrepreneurship);
      setThermometerError('');
      if (entrepreneurship) {
        try {
          setThermometer(await entrepreneurshipThermometerService.getForStudent(
            courseId!,
            studentId,
            course?.thermometer_proactivity_weights
          ));
        } catch (thermometerLoadError) {
          console.error('Error loading entrepreneurship thermometer:', thermometerLoadError);
          setThermometer(null);
          setThermometerError('No se pudo cargar el Termómetro emprendedor. Los demás datos del curso siguen disponibles.');
        }
      } else {
        setThermometer(null);
      }

      const summaryData = await SoftSkillService.getSoftSkillSummary(
        studentId,
        courseId!,
        worldId
      );
      setSummary(summaryData);

      const logsData = await SoftSkillService.getStudentLogs(
        studentId,
        courseId!
      );
      setLogs(logsData);
      const evaluationData = await courseEvaluationService.getForStudent(
        courseId!,
        studentId
      );
      setEvaluations(evaluationData);
      setStreakData(await StreakService.getStreakData(studentId, courseId!));

      // 🆕 Sprint 2: % asistencia de la etapa activa sin query de attendances
      try {
        const activeStage = await stageService.getActiveByCourseId(courseId!);
        if (activeStage) {
          const allSessions = await ClassSessionService.getSessionsByCourse(courseId!);
          const stageSessions = allSessions.filter(
            s => s.stage_id === activeStage.id && s.status === 'ended'
          );
          if (stageSessions.length > 0) {
            const attended = summaryData.puntualidad_metadata?.stage_sessions?.[activeStage.id] || 0;
            const total = stageSessions.length;
            setAttendanceStats({
              stageName: activeStage.name,
              attended,
              total,
              rate: Math.round((attended / total) * 100)
            });
          }
        }
      } catch (stageError) {
        console.warn('No se pudo cargar asistencia por etapa:', stageError);
      }
    } catch (error) {
      console.error('Error loading soft skills data:', error);
      setDashboardError('No se pudo cargar la información de este curso. Inténtalo de nuevo más tarde.');
    } finally {
      setLoading(false);
    }
  }, [courseId, currentUser, userProfile?.world_id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const getSkillIcon = (skillType: string) => {
    switch (skillType) {
      case 'puntualidad':     return <Clock className="w-5 h-5 text-blue-500" />;
      case 'innovacion':      return <Lightbulb className="w-5 h-5 text-purple-500" />;
      case 'resiliencia':     return <Heart className="w-5 h-5 text-orange-500" />;
      case 'responsabilidad': return <ShieldCheck className="w-5 h-5 text-emerald-500" />;
      case 'proactividad':    return <Zap className="w-5 h-5 text-green-500" />;
      default: return null;
    }
  };

  const getSkillName = (log: SoftSkillLog) => {
    return getCourseValueLogName(log, courseValueSettings);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="w-12 h-12 border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="py-12 text-center text-gray-500 dark:text-gray-400">
        <p role={dashboardError ? 'alert' : undefined}>
          {dashboardError || 'No se pudo cargar la información de soft skills'}
        </p>
      </div>
    );
  }

  const currentStreak = streakData?.current_streak ?? 0;
  const longestStreak = streakData?.longest_streak ?? 0;
  const totalStreakDays = streakData?.total_streak_days ?? 0;
  const milestonesReached = streakData?.milestones_reached ?? [];
  const MILESTONE_XP: Record<number, number> = { 7: 10, 14: 15, 30: 25, 60: 50, 100: 100, 200: 200, 365: 300 };
  const latestEvaluation = evaluations[0];
  const displayValues = getCourseValueDisplaySettings(
    courseValueSettings,
    qrAttendanceEnabled
  );
  const rankingValue = displayValues.find(value => value.value_id === rankingValueId);
  const streakValue = displayValues.find(value => value.value_id === streakValueId);
  const getValueXP = (valueId: string): number => {
    if (courseValueSettings.length > 0) return courseValueXP.get(valueId) ?? 0;
    switch (valueId) {
      case 'puntualidad': return summary.puntualidad_xp;
      case 'innovacion': return summary.innovacion_xp;
      case 'resiliencia': return summary.resiliencia_xp;
      case 'responsabilidad': return summary.responsabilidad_xp;
      default: return courseValueXP.get(valueId) ?? 0;
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">

      {thermometerError && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {thermometerError}
        </p>
      )}
      {isEntrepreneurship && thermometer && (
        <EntrepreneurshipThermometerCard summary={thermometer} />
      )}

      {!isEntrepreneurship && (
        <section className="rounded-2xl bg-linear-to-br from-blue-500 to-purple-600 p-8 text-white shadow-xl">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-blue-100">Maestría educativa del curso</p>
              {latestEvaluation?.mastery_snapshot ? (
                <>
                  <h1 className="mt-1 flex items-center gap-3 text-3xl font-bold">
                    <span>{latestEvaluation.mastery_snapshot.icon}</span>
                    {latestEvaluation.mastery_snapshot.name}
                  </h1>
                  <p className="mt-2 text-blue-100">
                    {latestEvaluation.mastery_snapshot.description}
                  </p>
                  <p className="mt-2 text-sm text-blue-100">
                    {'xp_total' in latestEvaluation.mastery_snapshot
                      ? `${latestEvaluation.mastery_snapshot.xp_total} XP · rango ${latestEvaluation.mastery_snapshot.xp_range}`
                      : `Evaluación histórica basada en ${latestEvaluation.mastery_snapshot.score} puntos`}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-blue-100">
                  Tu docente aún no ha registrado una evaluación educativa para este curso.
                </p>
              )}
            </div>
            <Trophy className="hidden h-20 w-20 shrink-0 opacity-50 sm:block" aria-hidden="true" />
          </div>
          {latestEvaluation && (
            <p className="mt-5 rounded-xl bg-white/20 p-4 text-sm">
              Nota ponderada de la última evaluación: {latestEvaluation.total_score.toFixed(2)} / 100
            </p>
          )}
        </section>
      )}

      {/* ── Separador ── */}
      <div className="flex items-center gap-4">
        <div className="flex-1 border-t-2 border-gray-200 dark:border-white/10" />
        <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
          <Award className="w-5 h-5" />
          <span className="font-semibold text-sm">
            {courseValueSettings.length > 0
              ? 'Valores activos del curso'
              : isEntrepreneurship
                ? 'Valores y XP del curso'
                : 'Soft Skills — Nivel de Maestría'}
          </span>
        </div>
        <div className="flex-1 border-t-2 border-gray-200 dark:border-white/10" />
      </div>

      <p className="text-center text-sm text-gray-500 dark:text-gray-400">
        {courseValueSettings.length > 0
          ? 'Aquí aparecen los valores activos que configuró tu docente. Las etiquetas muestran cuáles se vinculan al ranking y a la racha.'
          : isEntrepreneurship
            ? 'Consulta el XP acumulado de los valores disponibles para este curso.'
            : 'El curso muestra los valores disponibles y la última evaluación educativa.'}
      </p>

      {courseValueSettings.length > 0 && (
        <>
          {displayValues.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {displayValues.map(value => {
                const contributesToRanking = value.value_id === rankingValueId;
                const feedsStreak = value.value_id === streakValueId;
                return (
                  <section
                    key={value.value_id}
                    className={`rounded-2xl border p-6 shadow-sm dark:bg-white/5 ${
                      contributesToRanking
                        ? 'border-amber-300 bg-amber-50/60 dark:border-amber-700'
                        : 'border-gray-200 bg-white dark:border-white/10'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <Award className="mt-1 h-5 w-5 shrink-0 text-primary-600" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-gray-900 dark:text-white">
                            {value.name_snapshot}
                          </h3>
                          {contributesToRanking && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
                              <Trophy className="h-3 w-3" aria-hidden="true" />
                              Ranking
                            </span>
                          )}
                          {feedsStreak && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-900 dark:bg-orange-900/40 dark:text-orange-200">
                              <Flame className="h-3 w-3" aria-hidden="true" />
                              Racha
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                          {value.description_snapshot}
                        </p>
                      </div>
                      <strong className="shrink-0 text-lg text-primary-700 dark:text-primary-300">
                        {getValueXP(value.value_id)} XP
                      </strong>
                    </div>
                    {value.value_id === 'puntualidad' && attendanceStats && (
                      <p className="mt-4 border-t border-gray-100 pt-3 text-sm text-gray-600 dark:border-white/10 dark:text-gray-300">
                        Asistencia de {attendanceStats.stageName}: {attendanceStats.rate}% (
                        {attendanceStats.attended}/{attendanceStats.total} clases)
                      </p>
                    )}
                    {value.value_id === 'responsabilidad' &&
                      summary.responsabilidad_metadata &&
                      (summary.responsabilidad_metadata.total_deliveries ?? 0) > 0 && (
                        <p className="mt-4 border-t border-gray-100 pt-3 text-sm text-gray-600 dark:border-white/10 dark:text-gray-300">
                          Entregas a tiempo: {summary.responsabilidad_metadata.on_time_count ?? 0}/
                          {summary.responsabilidad_metadata.total_deliveries ?? 0} (
                          {summary.responsabilidad_metadata.on_time_rate ?? 0}%)
                        </p>
                      )}
                  </section>
                );
              })}
            </div>
          ) : (
            <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              Este curso todavía no tiene valores activos para mostrar.
            </p>
          )}

          <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600 dark:border-white/10 dark:bg-white/5 dark:text-gray-300">
            {rankingValue ? (
              <p>
                <strong>{rankingValue.name_snapshot}</strong> fue elegido para el ranking.
                Solo el XP nuevo asignado a este valor suma desde que se configuró.
              </p>
            ) : (
              <p>No hay un valor activo de Soft Skills asignado al ranking de este curso.</p>
            )}
            {streakValue && (
              <p className="mt-2">
                <strong>{streakValue.name_snapshot}</strong> alimenta la racha de micro-misiones;
                las entregas y la asistencia también pueden contar según la actividad del curso.
              </p>
            )}
          </div>

          <section className="rounded-2xl border border-orange-200 bg-orange-50 p-5 dark:border-orange-900/50 dark:bg-orange-950/20">
            <h3 className="font-semibold text-gray-900 dark:text-white">Racha del curso</h3>
            <div className="mt-3 grid grid-cols-3 gap-3 text-center">
              <div>
                <p className="text-xl font-bold text-orange-600 dark:text-orange-400">{currentStreak}</p>
                <p className="text-xs text-gray-600 dark:text-gray-400">Actual</p>
              </div>
              <div>
                <p className="text-xl font-bold text-orange-600 dark:text-orange-400">{longestStreak}</p>
                <p className="text-xs text-gray-600 dark:text-gray-400">Mejor</p>
              </div>
              <div>
                <p className="text-xl font-bold text-orange-600 dark:text-orange-400">{totalStreakDays}</p>
                <p className="text-xs text-gray-600 dark:text-gray-400">Días totales</p>
              </div>
            </div>
            {milestonesReached.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {[...milestonesReached].sort((a, b) => a - b).map(milestone => (
                  <span
                    key={milestone}
                    className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-800 dark:bg-orange-900/40 dark:text-orange-200"
                  >
                    {milestone}d{MILESTONE_XP[milestone] ? ` · +${MILESTONE_XP[milestone]} XP` : ''}
                  </span>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {courseValueSettings.length === 0 && (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

        {/* Puntualidad */}
        {qrAttendanceEnabled && (
        <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2.5 bg-blue-100 dark:bg-blue-900/30 rounded-xl">
              <Clock className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white">Puntualidad</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">Asistencia con QR</p>
            </div>
            <span className="ml-auto text-2xl font-extrabold text-blue-600 dark:text-blue-400">
              {summary.puntualidad_xp} XP
            </span>
          </div>

          {attendanceStats && attendanceStats.total > 0 && (
            <div className="pt-4 border-t border-gray-100 dark:border-white/10">
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-2 flex items-center gap-1">
                <CalendarRange className="w-3.5 h-3.5" />
                Asistencia — <strong>{attendanceStats.stageName}</strong>
              </p>
              <div className="flex items-end gap-2 mb-2">
                <span className={`text-2xl font-bold ${
                  attendanceStats.rate >= 90 ? 'text-green-600 dark:text-green-400' :
                  attendanceStats.rate >= 80 ? 'text-yellow-500 dark:text-yellow-400' :
                  'text-red-500 dark:text-red-400'
                }`}>
                  {attendanceStats.rate}%
                </span>
                <span className="text-xs text-gray-400 dark:text-gray-500 mb-0.5">
                  {attendanceStats.attended}/{attendanceStats.total} clases
                </span>
              </div>
              <div className="w-full bg-gray-100 dark:bg-white/10 rounded-full h-2">
                <div
                  className={`h-2 rounded-full transition-all ${
                    attendanceStats.rate >= 90 ? 'bg-green-500' :
                    attendanceStats.rate >= 80 ? 'bg-yellow-400' : 'bg-red-500'
                  }`}
                  style={{ width: `${attendanceStats.rate}%` }}
                />
              </div>
              <p className={`text-xs mt-1 font-medium ${
                attendanceStats.rate >= 90 ? 'text-green-600 dark:text-green-400' :
                attendanceStats.rate >= 80 ? 'text-yellow-600 dark:text-yellow-400' :
                'text-red-600 dark:text-red-400'
              }`}>
                {attendanceStats.rate >= 90 ? '✅ Asistencia excelente' :
                 attendanceStats.rate >= 80 ? '⚠️ Asistencia aceptable' :
                 '❌ Asistencia baja — ¡Mejora!'}
              </p>
            </div>
          )}
        </div>
        )}

        {/* Innovación */}
        <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2.5 bg-purple-100 dark:bg-purple-900/30 rounded-xl">
              <Lightbulb className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white">Innovación</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">Soluciones creativas</p>
            </div>
            <span className="ml-auto text-2xl font-extrabold text-purple-600 dark:text-purple-400">
              {summary.innovacion_xp} XP
            </span>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Tu docente evalúa la calidad y creatividad de tus soluciones.
          </p>
        </div>

        {/* Resiliencia */}
        <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2.5 bg-orange-100 dark:bg-orange-900/30 rounded-xl">
              <Heart className="w-5 h-5 text-orange-600 dark:text-orange-400" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white">Resiliencia</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">Persistencia y esfuerzo</p>
            </div>
            <span className="ml-auto text-2xl font-extrabold text-orange-600 dark:text-orange-400">
              {summary.resiliencia_xp} XP
            </span>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Tu docente reconoce tu persistencia y esfuerzo destacado.
          </p>
        </div>

        {/* Responsabilidad — NUEVA */}
        <div className="bg-linear-to-br from-emerald-50/80 to-teal-50/60 dark:from-emerald-950/30 dark:to-teal-900/20 border border-emerald-200/60 dark:border-emerald-800/30 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2.5 bg-emerald-100 dark:bg-emerald-900/40 rounded-xl">
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white">Responsabilidad</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">Entregas a tiempo + racha</p>
            </div>
            <span className="ml-auto text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
              {summary.responsabilidad_xp} XP
            </span>
          </div>

          {/* Racha global */}
          <div className="grid grid-cols-3 gap-2 mb-4">
            <div className="bg-white/60 dark:bg-white/5 border border-emerald-100 dark:border-emerald-800/30 rounded-xl p-2.5 text-center">
              <div className="flex items-center justify-center gap-1 mb-0.5">
                <Flame className="w-3.5 h-3.5 text-orange-500" />
                <span className="text-lg font-extrabold text-orange-600 dark:text-orange-400">{currentStreak}</span>
              </div>
              <p className="text-[10px] text-gray-500 dark:text-gray-400 font-medium leading-tight">Racha actual</p>
            </div>
            <div className="bg-white/60 dark:bg-white/5 border border-emerald-100 dark:border-emerald-800/30 rounded-xl p-2.5 text-center">
              <span className="text-lg font-extrabold text-emerald-700 dark:text-emerald-400 block">{longestStreak}</span>
              <p className="text-[10px] text-gray-500 dark:text-gray-400 font-medium leading-tight">Mejor racha</p>
            </div>
            <div className="bg-white/60 dark:bg-white/5 border border-emerald-100 dark:border-emerald-800/30 rounded-xl p-2.5 text-center">
              <span className="text-lg font-extrabold text-teal-700 dark:text-teal-400 block">{totalStreakDays}</span>
              <p className="text-[10px] text-gray-500 dark:text-gray-400 font-medium leading-tight">Días totales</p>
            </div>
          </div>

          {/* Stats de entrega */}
          {summary.responsabilidad_metadata && (summary.responsabilidad_metadata.total_deliveries ?? 0) > 0 && (
            <div className="pt-3 border-t border-emerald-100 dark:border-emerald-800/30 space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-gray-500 dark:text-gray-400">Entregas a tiempo</span>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  {summary.responsabilidad_metadata.on_time_count ?? 0} / {summary.responsabilidad_metadata.total_deliveries ?? 0}
                </span>
              </div>
              <div className="w-full bg-gray-100 dark:bg-white/10 rounded-full h-1.5">
                <div
                  className="bg-emerald-500 h-1.5 rounded-full transition-all"
                  style={{ width: `${summary.responsabilidad_metadata.on_time_rate ?? 0}%` }}
                />
              </div>
              <p className="text-xs text-right font-medium text-emerald-700 dark:text-emerald-400">
                {summary.responsabilidad_metadata.on_time_rate ?? 0}% puntual
              </p>
            </div>
          )}

          {/* Hitos de racha creditados */}
          {milestonesReached.length > 0 && (
            <div className="pt-3 border-t border-emerald-100 dark:border-emerald-800/30">
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">Hitos de racha</p>
              <div className="flex flex-wrap gap-1.5">
                {milestonesReached.sort((a, b) => a - b).map(m => (
                  <span
                    key={m}
                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold rounded-full"
                  >
                    🏅 {m}d
                    {MILESTONE_XP[m] && (
                      <span className="text-emerald-600 dark:text-emerald-400">+{MILESTONE_XP[m]}XP</span>
                    )}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      )}

      <section className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-2xl shadow-sm p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-bold text-gray-900 dark:text-white text-lg">
              Evaluaciones del curso
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Cada registro conserva los valores, pesos y metas usados.
            </p>
          </div>
          <span className="text-sm text-gray-400 dark:text-gray-500">
            {evaluations.length} registros
          </span>
        </div>
        {evaluations.length > 0 ? (
          <div className="space-y-3">
            {evaluations.map(evaluation => (
              <details
                key={evaluation.id}
                className="rounded-xl border border-gray-200 dark:border-white/10 p-4"
              >
                <summary className="cursor-pointer flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm text-gray-600 dark:text-gray-300">
                    {evaluation.evaluated_at.toDate().toLocaleString('es-ES')}
                  </span>
                  <strong className="text-lg text-blue-700 dark:text-blue-300">
                    {evaluation.total_score.toFixed(2)} / 100
                  </strong>
                </summary>
                {evaluation.mastery_snapshot && !isEntrepreneurship && (
                  <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
                    Maestría:{' '}
                    {evaluation.mastery_snapshot.icon} {evaluation.mastery_snapshot.name}
                    {' '}{'xp_total' in evaluation.mastery_snapshot
                      ? `(${evaluation.mastery_snapshot.xp_total} XP · ${evaluation.mastery_snapshot.xp_range})`
                      : `(histórica: nota ${evaluation.mastery_snapshot.score} · ${evaluation.mastery_snapshot.score_range})`}
                  </p>
                )}
                <div className="mt-3 divide-y divide-gray-100 dark:divide-white/10">
                  {evaluation.value_results.map(value => (
                    <div
                      key={value.value_id}
                      className="flex flex-wrap justify-between gap-2 py-2 text-sm"
                    >
                      <span className="text-gray-700 dark:text-gray-200">
                        {value.name_snapshot}
                        <span className="ml-2 text-gray-500 dark:text-gray-400">
                          {value.accumulated} / {value.target}
                        </span>
                      </span>
                      <span className="font-semibold text-gray-800 dark:text-gray-100">
                        {value.normalized_score.toFixed(2)} / 100
                      </span>
                    </div>
                  ))}
                </div>
              </details>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Tu docente aún no ha registrado evaluaciones.
          </p>
        )}
      </section>

      {/* ── Historial de XP ── */}
      <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-2xl shadow-sm overflow-hidden">
        <button
          onClick={() => setShowHistory(!showHistory)}
          className="w-full p-6 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
        >
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-gray-500 dark:text-gray-400" />
            <h3 className="font-bold text-gray-900 dark:text-white text-lg">Historial de XP</h3>
            <span className="text-sm text-gray-400 dark:text-gray-500">({logs.length} registros)</span>
          </div>
          <ChevronRight
            className={`w-5 h-5 text-gray-400 transition-transform ${showHistory ? 'rotate-90' : ''}`}
          />
        </button>

        {showHistory && (
          <div className="border-t border-gray-100 dark:border-white/10 max-h-96 overflow-y-auto">
            {logs.length > 0 ? (
              <div className="divide-y divide-gray-100 dark:divide-white/5">
                {logs.map((log) => (
                  <div key={log.id} className="p-4 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        {getSkillIcon(log.skill_type) ?? (
                          <Award className="h-5 w-5 text-primary-500" aria-hidden="true" />
                        )}
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white text-sm">
                            {getSkillName(log)}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {new Date(log.granted_at.toDate()).toLocaleDateString('es-ES', {
                              day: 'numeric', month: 'long', year: 'numeric',
                              hour: '2-digit', minute: '2-digit'
                            })}
                          </p>
                          {log.context.comment && (
                            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 italic">
                              "{log.context.comment}"
                            </p>
                          )}
                          {log.context.recognition_reason && (
                            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 italic">
                              "{log.context.recognition_reason}"
                            </p>
                          )}
                          {log.context.streak_milestone && (
                            <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1 font-medium">
                              🏅 Hito de racha: {log.context.streak_milestone} días consecutivos
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                        +{log.xp_earned} XP
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                <p className="font-medium">Aún no tienes registros de XP</p>
                <p className="text-sm mt-1">¡Comienza completando misiones y asistiendo a clases!</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── ¿Cómo ganar XP? ── */}
      <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/30 rounded-2xl p-6">
        <h3 className="font-bold text-blue-900 dark:text-blue-200 mb-4">¿Cómo ganar XP?</h3>

        <p className="text-sm text-blue-800 dark:text-blue-300 font-semibold mb-3">
          {courseValueSettings.length > 0
            ? 'Valores activos de este curso:'
            : 'Soft Skills (Maestría):'}
        </p>
        {courseValueSettings.length > 0 ? (
          <ul className="text-sm text-blue-800 dark:text-blue-300 space-y-2.5">
            {displayValues.map(value => (
              <li key={value.value_id} className="flex items-start gap-2">
                <Award className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" aria-hidden="true" />
                <span><strong>{value.name_snapshot}:</strong> {value.description_snapshot}</span>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="text-sm text-blue-800 dark:text-blue-300 space-y-2.5">
            {qrAttendanceEnabled && (
              <li className="flex items-start gap-2">
                <Clock className="w-4 h-4 mt-0.5 text-blue-500 shrink-0" />
                <span><strong>Puntualidad (+5 XP):</strong> Escanea el QR en los primeros minutos de clase</span>
              </li>
            )}
            <li className="flex items-start gap-2">
              <Lightbulb className="w-4 h-4 mt-0.5 text-purple-500 shrink-0" />
              <span><strong>Innovación (+5 / +15 XP):</strong> Tu docente evalúa la calidad de tus soluciones</span>
            </li>
            <li className="flex items-start gap-2">
              <Heart className="w-4 h-4 mt-0.5 text-orange-500 shrink-0" />
              <span><strong>Resiliencia (+25 XP):</strong> Tu docente reconoce tu persistencia y esfuerzo</span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 mt-0.5 text-emerald-500 shrink-0" />
              <div>
                <span><strong>Responsabilidad (+5 XP):</strong> Completa misiones de Bitácora y entrega tareas a tiempo</span>
                <div className="mt-1.5 rounded-lg bg-blue-100/60 px-2.5 py-1.5 text-xs text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                  🏅 <strong>Hitos de racha:</strong> 7d→+10XP · 14d→+15XP · 30d→+25XP · 60d→+50XP · 100d→+100XP
                </div>
              </div>
            </li>
          </ul>
        )}
      </div>
    </div>
  );
};

import React, { useState, useEffect, useContext } from 'react';
import { useParams } from 'react-router-dom';
import {
  Trophy, TrendingUp, Clock, Lightbulb, Heart, ChevronRight,
  Zap, Award, CalendarRange, ShieldCheck, Flame
} from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { SoftSkillService } from '../../services/soft-skill.service';
import { stageService } from '../../services/stage.service';
import { ClassSessionService } from '../../services/class-session.service';
import type { SoftSkillSummary, SoftSkillLog } from '../../types/soft-skill.types';

export const SoftSkillsDashboard: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const authContext = useContext(AuthContext);
  const currentUser = authContext?.user;
  const userProfile = authContext?.userProfile;
  const [summary, setSummary] = useState<SoftSkillSummary | null>(null);
  const [logs, setLogs] = useState<SoftSkillLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [attendanceStats, setAttendanceStats] = useState<{
    stageName: string;
    attended: number;
    total: number;
    rate: number;
  } | null>(null);

  useEffect(() => {
    loadData();
  }, [courseId]);

  const loadData = async () => {
    if (!currentUser || !userProfile?.world_id) {
      console.warn('No hay usuario autenticado o world_id');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const studentId = currentUser.uid;
      const worldId = userProfile.world_id;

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
    } finally {
      setLoading(false);
    }
  };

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

  const getSkillName = (skillType: string) => {
    switch (skillType) {
      case 'puntualidad':     return 'Puntualidad';
      case 'innovacion':      return 'Innovación';
      case 'resiliencia':     return 'Resiliencia';
      case 'responsabilidad': return 'Responsabilidad';
      case 'proactividad':    return 'Pro-actividad';
      default: return skillType;
    }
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
      <div className="text-center py-12 text-gray-500 dark:text-gray-400">
        <p>No se pudo cargar la información de soft skills</p>
      </div>
    );
  }

  const streakData = userProfile?.streak_data;
  const currentStreak = streakData?.current_streak ?? 0;
  const longestStreak = streakData?.longest_streak ?? 0;
  const totalStreakDays = streakData?.total_streak_days ?? 0;
  const milestonesReached = streakData?.milestones_reached ?? [];
  const MILESTONE_XP: Record<number, number> = { 7: 10, 14: 15, 30: 25, 60: 50, 100: 100, 200: 200, 365: 300 };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">

      {/* ── Maestría Hero Card ── */}
      <div className="bg-linear-to-br from-blue-500 to-purple-600 rounded-2xl shadow-xl p-8 text-white">
        <div className="flex items-center justify-between mb-6">
          <div>
            <p className="text-blue-100 text-sm mb-1">Tu Nivel de Maestría</p>
            <div className="flex items-center gap-3">
              <span className="text-5xl">{summary.mastery_level_info.icon}</span>
              <h1 className="text-4xl font-bold">{summary.mastery_level_info.name}</h1>
            </div>
            <p className="text-blue-100 mt-2">{summary.mastery_level_info.description}</p>
          </div>
          <Trophy className="w-24 h-24 opacity-50" />
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-white/20 rounded-xl p-4">
            <p className="text-blue-100 text-sm mb-1">XP Total Maestría</p>
            <p className="text-3xl font-bold">{summary.total_xp}</p>
            <p className="text-blue-200 text-xs mt-1">Puntualidad + Innovación + Resiliencia + Responsabilidad</p>
          </div>
          <div className="bg-white/20 rounded-xl p-4">
            <p className="text-blue-100 text-sm mb-1">
              {summary.xp_to_next_level !== null ? 'XP para Siguiente Nivel' : 'Nivel Máximo'}
            </p>
            <p className="text-3xl font-bold">
              {summary.xp_to_next_level !== null ? summary.xp_to_next_level : '🏆'}
            </p>
          </div>
        </div>

        {summary.xp_to_next_level !== null && (
          <div>
            <div className="flex justify-between text-sm text-blue-100 mb-2">
              <span>{summary.mastery_level_info.name}</span>
              <span>
                {summary.mastery_level_info.max_xp !== null
                  ? `${summary.mastery_level_info.max_xp + 1} XP`
                  : 'Máximo'}
              </span>
            </div>
            <div className="w-full bg-white/30 rounded-full h-3">
              <div
                className="bg-white h-3 rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min(
                    100,
                    ((summary.total_xp - summary.mastery_level_info.min_xp) /
                      ((summary.mastery_level_info.max_xp || summary.total_xp) - summary.mastery_level_info.min_xp)) *
                      100
                  )}%`
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* ── Pro-actividad Card (separada, suma al ranking) ── */}
      <div className="bg-linear-to-br from-green-500 to-emerald-600 rounded-2xl shadow-xl p-6 text-white">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <Zap className="w-8 h-8" />
              <h2 className="text-2xl font-bold">⚡ Pro-actividad</h2>
            </div>
            <p className="text-green-100 text-sm mb-4">
              Iniciativa y participación activa — <strong>¡Suma directamente a tu ranking!</strong>
            </p>
            <div className="bg-white/20 rounded-xl p-4 inline-block">
              <p className="text-green-100 text-sm mb-1">XP de Pro-actividad</p>
              <p className="text-4xl font-bold">{summary.proactividad_xp || 0} XP</p>
              <div className="mt-2 pt-2 border-t border-white/30">
                <p className="text-xs text-green-50 flex items-center gap-1">
                  <Trophy className="w-4 h-4" />
                  Este XP aparece en el <strong>Ranking General</strong>
                </p>
              </div>
            </div>
          </div>
          <div className="hidden md:block">
            <div className="bg-white/20 rounded-full p-6">
              <Zap className="w-20 h-20" />
            </div>
          </div>
        </div>
      </div>

      {/* ── Separador ── */}
      <div className="flex items-center gap-4">
        <div className="flex-1 border-t-2 border-gray-200 dark:border-white/10" />
        <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
          <Award className="w-5 h-5" />
          <span className="font-semibold text-sm">Soft Skills — Nivel de Maestría</span>
        </div>
        <div className="flex-1 border-t-2 border-gray-200 dark:border-white/10" />
      </div>

      <p className="text-center text-sm text-gray-500 dark:text-gray-400">
        Estas 4 habilidades determinan tu <strong className="text-gray-700 dark:text-gray-200">Nivel de Maestría</strong> y contribuyen a tu <strong className="text-gray-700 dark:text-gray-200">Nota Final</strong>
      </p>

      {/* ── Soft Skills 2×2 grid ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

        {/* Puntualidad */}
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
                        {getSkillIcon(log.skill_type)}
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white text-sm">
                            {getSkillName(log.skill_type)}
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

        <div className="bg-green-50 dark:bg-green-950/30 border-2 border-green-300 dark:border-green-700 rounded-xl p-4 mb-4">
          <div className="flex items-start gap-2">
            <Zap className="w-5 h-5 mt-0.5 text-green-600 dark:text-green-400" />
            <div>
              <p className="font-bold text-green-900 dark:text-green-200">⚡ Pro-actividad (+5 XP)</p>
              <p className="text-sm text-green-800 dark:text-green-300 mt-1">
                Tu docente reconoce tu iniciativa, participación activa y ayuda a compañeros
              </p>
              <p className="text-xs text-green-700 dark:text-green-400 mt-2 font-semibold">
                ✅ Suma directamente a tu posición en el ranking
              </p>
            </div>
          </div>
        </div>

        <p className="text-sm text-blue-800 dark:text-blue-300 font-semibold mb-3">Soft Skills (Maestría):</p>
        <ul className="text-sm text-blue-800 dark:text-blue-300 space-y-2.5">
          <li className="flex items-start gap-2">
            <Clock className="w-4 h-4 mt-0.5 text-blue-500 shrink-0" />
            <span><strong>Puntualidad (+5 XP):</strong> Escanea el QR en los primeros minutos de clase</span>
          </li>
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
              <div className="mt-1.5 text-xs text-blue-700 dark:text-blue-400 bg-blue-100/60 dark:bg-blue-900/30 rounded-lg px-2.5 py-1.5">
                🏅 <strong>Hitos de racha:</strong> 7d→+10XP · 14d→+15XP · 30d→+25XP · 60d→+50XP · 100d→+100XP
              </div>
            </div>
          </li>
        </ul>
      </div>
    </div>
  );
};

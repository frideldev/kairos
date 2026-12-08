import type { ReactNode } from 'react';
import { Award, ChevronRight, Clock, Heart, Lightbulb, ShieldCheck, TrendingUp } from 'lucide-react';
import type { CourseEvaluationSnapshot } from '../../../types/course-evaluation.types';
import type { CourseValueSetting } from '../../../types/course-value.types';
import type { SoftSkillLog } from '../../../types/soft-skill.types';

interface EvaluationsAndHistorySectionProps {
  evaluations: CourseEvaluationSnapshot[];
  isEntrepreneurship: boolean;
  showHistory: boolean;
  setShowHistory: (show: boolean) => void;
  logs: SoftSkillLog[];
  getSkillIcon: (skillType: SoftSkillLog['skill_type']) => ReactNode;
  getSkillName: (log: SoftSkillLog) => string;
  courseValueSettings: CourseValueSetting[];
  displayValues: { value_id: string; name_snapshot: string; description_snapshot?: string }[];
  qrAttendanceEnabled: boolean;
}

export function EvaluationsAndHistorySection({
  evaluations,
  isEntrepreneurship,
  showHistory,
  setShowHistory,
  logs,
  getSkillIcon,
  getSkillName,
  courseValueSettings,
  displayValues,
  qrAttendanceEnabled,
}: EvaluationsAndHistorySectionProps) {
  return (
    <>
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
            {evaluations.map((evaluation) => (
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
                    Maestría: {evaluation.mastery_snapshot.icon} {evaluation.mastery_snapshot.name}{' '}
                    {'xp_total' in evaluation.mastery_snapshot
                      ? `(${evaluation.mastery_snapshot.xp_total} XP · ${evaluation.mastery_snapshot.xp_range})`
                      : `(histórica: nota ${evaluation.mastery_snapshot.score} · ${evaluation.mastery_snapshot.score_range})`}
                  </p>
                )}
                <div className="mt-3 divide-y divide-gray-100 dark:divide-white/10">
                  {evaluation.value_results.map((value) => (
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

      <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-2xl shadow-sm overflow-hidden">
        <button
          onClick={() => setShowHistory(!showHistory)}
          className="w-full p-6 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
        >
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-gray-500 dark:text-gray-400" />
            <h3 className="font-bold text-gray-900 dark:text-white text-lg">Historial de XP</h3>
            <span className="text-sm text-gray-400 dark:text-gray-500">
              ({logs.length} registros)
            </span>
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
                  <div
                    key={log.id}
                    className="p-4 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                  >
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
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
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
                <p className="text-sm mt-1">
                  ¡Comienza completando misiones y asistiendo a clases!
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/30 rounded-2xl p-6">
        <h3 className="font-bold text-blue-900 dark:text-blue-200 mb-4">¿Cómo ganar XP?</h3>

        <p className="text-sm text-blue-800 dark:text-blue-300 font-semibold mb-3">
          {courseValueSettings.length > 0
            ? 'Valores activos de este curso:'
            : 'Soft Skills (Maestría):'}
        </p>
        {courseValueSettings.length > 0 ? (
          <ul className="text-sm text-blue-800 dark:text-blue-300 space-y-2.5">
            {displayValues.map((value) => (
              <li key={value.value_id} className="flex items-start gap-2">
                <Award className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" aria-hidden="true" />
                <span>
                  <strong>{value.name_snapshot}:</strong> {value.description_snapshot}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="text-sm text-blue-800 dark:text-blue-300 space-y-2.5">
            {qrAttendanceEnabled && (
              <li className="flex items-start gap-2">
                <Clock className="w-4 h-4 mt-0.5 text-blue-500 shrink-0" />
                <span>
                  <strong>Puntualidad (+5 XP):</strong> Escanea el QR en los primeros minutos de
                  clase
                </span>
              </li>
            )}
            <li className="flex items-start gap-2">
              <Lightbulb className="w-4 h-4 mt-0.5 text-purple-500 shrink-0" />
              <span>
                <strong>Innovación (+5 / +15 XP):</strong> Tu docente evalúa la calidad de tus
                soluciones
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Heart className="w-4 h-4 mt-0.5 text-orange-500 shrink-0" />
              <span>
                <strong>Resiliencia (+25 XP):</strong> Tu docente reconoce tu persistencia y
                esfuerzo
              </span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 mt-0.5 text-emerald-500 shrink-0" />
              <div>
                <span>
                  <strong>Responsabilidad (+5 XP):</strong> Completa misiones de Bitácora y entrega
                  tareas a tiempo
                </span>
                <div className="mt-1.5 rounded-lg bg-blue-100/60 px-2.5 py-1.5 text-xs text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                  🏅 <strong>Hitos de racha:</strong> 7d→+10XP · 14d→+15XP · 30d→+25XP · 60d→+50XP ·
                  100d→+100XP
                </div>
              </div>
            </li>
          </ul>
        )}
      </div>
    </>
  );
}

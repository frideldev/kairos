import { useState } from 'react';
import { Award, CalendarRange, Flame, Users, Zap } from 'lucide-react';
import EntrepreneurshipThermometerCard from '../../Courses/EntrepreneurshipThermometerCard';
import { localDateStr } from '../../../utils/dateLocal';
import type { CourseValueSetting } from '../../../types/course-value.types';
import type { StageWithMissions } from '../../../types/stage.types';
import type { WorldCategory } from '../../../types/world.types';
import { HorizontalTableRegion } from './HorizontalTableRegion';
import type { StudentProgress } from './types';

interface MonitoreoSoftSkillsTabProps {
  studentProgress: StudentProgress[];
  loadingSoftSkills: boolean;
  softSkillsError: string;
  thermometerError: string;
  worldCategory?: WorldCategory;
  courseValueColumns: Array<{ value_id: string; name_snapshot: string }>;
  courseValueSettings: CourseValueSetting[];
  stages: StageWithMissions[];
}

export function MonitoreoSoftSkillsTab({
  studentProgress,
  loadingSoftSkills,
  softSkillsError,
  thermometerError,
  worldCategory,
  courseValueColumns,
  courseValueSettings,
  stages,
}: MonitoreoSoftSkillsTabProps) {
  const activeStage = stages.find((s) => s.status === 'active');
  const [{ today, yesterday }] = useState(() => ({
    today: localDateStr(),
    yesterday: localDateStr(new Date(Date.now() - 86_400_000)),
  }));

  return (
    <div className="space-y-4">
      {softSkillsError && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {softSkillsError}
        </p>
      )}
      {thermometerError && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {thermometerError}
        </p>
      )}
      {loadingSoftSkills ? (
        <div className="bg-white rounded-lg shadow p-12">
          <div className="flex flex-col items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mb-4" />
            <p className="text-gray-600">Cargando soft skills...</p>
          </div>
        </div>
      ) : studentProgress.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12">
          <div className="text-center">
            <Users className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              No hay estudiantes para mostrar
            </h3>
            <p className="text-gray-600">No hay estudiantes inscritos en este curso</p>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="bg-gray-50 px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <Award className="w-5 h-5 text-primary-600" />
              {worldCategory === 'emprendimiento'
                ? 'Termómetro emprendedor por estudiante'
                : 'Soft Skills - Niveles de Maestría'}
            </h3>
            <p className="text-sm text-gray-600 mt-1">
              {worldCategory === 'emprendimiento'
                ? 'XP ponderado de los últimos 7 días; calibración con al menos 3 días registrados.'
                : 'XP de los valores activos configurados para este curso.'}
            </p>
          </div>

          <HorizontalTableRegion
            label={
              worldCategory === 'emprendimiento'
                ? 'Termómetro emprendedor por estudiante'
                : 'Matriz de soft skills por estudiante'
            }
            minWidth="1480px"
          >
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Posición / XP Soft Skills
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Estudiante
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {worldCategory === 'emprendimiento'
                      ? 'Termómetro emprendedor'
                      : 'Nivel de Maestría'}
                  </th>
                  {courseValueColumns.map((value) => (
                    <th
                      key={value.value_id}
                      className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider"
                    >
                      {value.name_snapshot}
                    </th>
                  ))}
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <div className="flex items-center justify-center gap-1">
                      <Zap className="w-4 h-4" />
                      <span>Pro-actividad</span>
                    </div>
                    <span className="normal-case font-normal text-green-600 text-xs">
                      → Ranking
                    </span>
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <div className="flex items-center justify-center gap-1">
                      <Flame className="w-4 h-4 text-orange-500" />
                      <span>Racha</span>
                    </div>
                    <span className="normal-case font-normal text-gray-400 text-xs">
                      días consecutivos
                    </span>
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Nota Calculada
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <div className="flex flex-col items-center gap-0.5">
                      <div className="flex items-center gap-1">
                        <CalendarRange className="w-4 h-4" />
                        <span>% Asistencia</span>
                      </div>
                      {activeStage ? (
                        <span className="normal-case font-normal text-blue-600">
                          {activeStage.name}
                        </span>
                      ) : (
                        <span className="normal-case font-normal text-gray-400">
                          sin etapa activa
                        </span>
                      )}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {studentProgress.map((progress) => {
                  const softSkills = progress.softSkills;
                  const grade =
                    progress.courseEvaluation?.total_score ?? softSkills?.calculated_grade ?? 0;
                  const streakData = progress.streakData;
                  const current = streakData?.current_streak ?? 0;
                  const lastDate = streakData?.last_streak_date ?? '';
                  const shieldUntil = streakData?.shield_active_until ?? '';
                  const shieldActive = shieldUntil >= today;
                  const isActive =
                    lastDate === today || lastDate === yesterday || shieldActive;

                  return (
                    <tr key={progress.student.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          {progress.rank && progress.rank <= 3 ? (
                            <div
                              className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-white shrink-0 ${
                                progress.rank === 1
                                  ? 'bg-yellow-500'
                                  : progress.rank === 2
                                  ? 'bg-gray-400'
                                  : 'bg-amber-600'
                              }`}
                            >
                              {progress.rank}
                            </div>
                          ) : (
                            <span className="text-sm font-semibold text-gray-700 shrink-0">
                              #{progress.rank}
                            </span>
                          )}
                          <div className="flex items-center gap-1 text-primary-600 font-semibold">
                            <Zap className="w-4 h-4" />
                            <span>{softSkills?.total_xp || 0} XP</span>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-semibold mr-3">
                            {progress.student.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">
                              {progress.student.name}
                            </p>
                            <p className="text-xs text-gray-500">{progress.student.email}</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        {worldCategory === 'emprendimiento' && progress.thermometer ? (
                          <EntrepreneurshipThermometerCard
                            summary={progress.thermometer}
                            compact
                          />
                        ) : worldCategory === 'emprendimiento' ? (
                          <span className="text-sm text-gray-500">Sin datos</span>
                        ) : (
                          <div className="flex flex-col items-center">
                            {progress.courseEvaluation?.mastery_snapshot ? (
                              <>
                                <div className="px-3 py-1 rounded-full border text-xs font-medium text-primary-800">
                                  <span className="mr-1">
                                    {progress.courseEvaluation.mastery_snapshot.icon}
                                  </span>
                                  {progress.courseEvaluation.mastery_snapshot.name}
                                </div>
                                <span className="mt-1 text-xs text-gray-500">
                                  {'xp_total' in progress.courseEvaluation.mastery_snapshot
                                    ? `${progress.courseEvaluation.mastery_snapshot.xp_total} XP`
                                    : `Evaluación histórica: ${progress.courseEvaluation.mastery_snapshot.score} / 100`}
                                </span>
                              </>
                            ) : (
                              <span className="text-sm text-gray-500">Sin evaluación</span>
                            )}
                          </div>
                        )}
                      </td>

                      {courseValueColumns.map((value) => {
                        let xp = progress.courseValueXP?.get(value.value_id) ?? 0;
                        if (courseValueSettings.length === 0) {
                          switch (value.value_id) {
                            case 'puntualidad':
                              xp = softSkills?.puntualidad_xp ?? 0;
                              break;
                            case 'innovacion':
                              xp = softSkills?.innovacion_xp ?? 0;
                              break;
                            case 'resiliencia':
                              xp = softSkills?.resiliencia_xp ?? 0;
                              break;
                            case 'responsabilidad':
                              xp = softSkills?.responsabilidad_xp ?? 0;
                              break;
                          }
                        }
                        return (
                          <td
                            key={value.value_id}
                            className="px-6 py-4 whitespace-nowrap text-center"
                          >
                            <span className="text-sm font-semibold text-primary-700">
                              {xp} XP
                            </span>
                          </td>
                        );
                      })}

                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <div className="flex flex-col items-center">
                          <span className="text-sm font-bold text-green-700 flex items-center gap-1">
                            <Zap className="w-3 h-3" />
                            {softSkills?.proactividad_xp || 0} XP
                          </span>
                          <span className="text-xs text-green-600">→ Ranking</span>
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <div className="flex flex-col items-center gap-0.5">
                          <span
                            className={`text-lg font-bold flex items-center gap-1 ${
                              current === 0
                                ? 'text-gray-400'
                                : isActive
                                ? 'text-orange-500'
                                : 'text-gray-400'
                            }`}
                          >
                            <Flame className="w-4 h-4" />
                            {current}
                          </span>
                          {shieldActive ? (
                            <span className="text-xs text-blue-500 font-medium">
                              🛡️ Protegida
                            </span>
                          ) : isActive && current > 0 ? (
                            <span className="text-xs text-orange-500 font-medium">Activa</span>
                          ) : current === 0 ? (
                            <span className="text-xs text-gray-400">Sin racha</span>
                          ) : (
                            <span className="text-xs text-red-400">Rota</span>
                          )}
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <div className="flex flex-col items-center">
                          <span
                            className={`text-sm font-bold ${
                              grade >= 85
                                ? 'text-green-600'
                                : grade >= 70
                                ? 'text-blue-600'
                                : grade >= 51
                                ? 'text-yellow-600'
                                : 'text-red-600'
                            }`}
                          >
                            {grade.toFixed(2)} / 100
                          </span>
                        </div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        {progress.attendanceByStage ? (
                          <div className="flex flex-col items-center gap-1">
                            <span
                              className={`text-lg font-bold ${
                                progress.attendanceByStage.rate >= 90
                                  ? 'text-green-600'
                                  : progress.attendanceByStage.rate >= 80
                                  ? 'text-yellow-500'
                                  : 'text-red-500'
                              }`}
                            >
                              {progress.attendanceByStage.rate}%
                            </span>
                            <span className="text-xs text-gray-400">
                              {progress.attendanceByStage.attended}/
                              {progress.attendanceByStage.total}
                            </span>
                            <div className="w-16 bg-gray-100 rounded-full h-1.5">
                              <div
                                className={`h-1.5 rounded-full ${
                                  progress.attendanceByStage.rate >= 90
                                    ? 'bg-green-500'
                                    : progress.attendanceByStage.rate >= 80
                                    ? 'bg-yellow-400'
                                    : 'bg-red-500'
                                }`}
                                style={{ width: `${progress.attendanceByStage.rate}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </HorizontalTableRegion>
        </div>
      )}
    </div>
  );
}

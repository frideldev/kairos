import { Trophy, Users, Zap } from 'lucide-react';
import { HorizontalTableRegion } from './HorizontalTableRegion';
import type { StudentProgress } from './types';

interface MonitoreoRankingTabProps {
  studentProgress: StudentProgress[];
}

export function MonitoreoRankingTab({ studentProgress }: MonitoreoRankingTabProps) {
  return (
    <div className="space-y-4">
      {studentProgress.length === 0 ? (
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
              <Trophy className="w-5 h-5 text-yellow-600" />
              Ranking de Estudiantes por XP
            </h3>
            <p className="text-sm text-gray-600 mt-1">
              Ordenados por XP total obtenido en misiones y tareas
            </p>
          </div>

          <HorizontalTableRegion label="Ranking de estudiantes" minWidth="820px">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Posición
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Estudiante
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <div className="flex items-center justify-center gap-1">
                      <Zap className="w-4 h-4" />
                      <span>XP Total</span>
                    </div>
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Tareas Completadas
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    % Completitud
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {[...studentProgress]
                  .sort((a, b) => (b.student.xp_total || 0) - (a.student.xp_total || 0))
                  .map((progress, index) => {
                    const position = index + 1;
                    return (
                      <tr key={progress.student.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center justify-center">
                            {position <= 3 ? (
                              <div
                                className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-white ${
                                  position === 1
                                    ? 'bg-yellow-500'
                                    : position === 2
                                    ? 'bg-gray-400'
                                    : 'bg-amber-600'
                                }`}
                              >
                                {position}
                              </div>
                            ) : (
                              <span className="text-lg font-semibold text-gray-700">
                                #{position}
                              </span>
                            )}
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

                        <td className="px-6 py-4 whitespace-nowrap text-center">
                          <div className="flex items-center justify-center gap-1 text-primary-600 font-bold text-xl">
                            <Zap className="w-5 h-5" />
                            <span>{progress.student.xp_total || 0}</span>
                          </div>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap text-center">
                          <span className="text-sm font-semibold text-gray-700">
                            {progress.completedTasks} / {progress.totalTasks}
                          </span>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap text-center">
                          <div className="flex flex-col items-center">
                            <div className="w-32 bg-gray-200 rounded-full h-2 mb-1">
                              <div
                                className={`h-2 rounded-full ${
                                  progress.completionRate === 100
                                    ? 'bg-green-500'
                                    : progress.completionRate > 0
                                    ? 'bg-yellow-500'
                                    : 'bg-gray-300'
                                }`}
                                style={{ width: `${progress.completionRate}%` }}
                              />
                            </div>
                            <span
                              className={`text-sm font-semibold ${
                                progress.completionRate === 100
                                  ? 'text-green-600'
                                  : progress.completionRate >= 50
                                  ? 'text-yellow-600'
                                  : 'text-red-600'
                              }`}
                            >
                              {progress.completionRate}%
                            </span>
                          </div>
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

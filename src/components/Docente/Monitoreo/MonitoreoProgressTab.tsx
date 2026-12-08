import type { ReactNode } from 'react';
import { Gift, Medal, Users, XCircle } from 'lucide-react';
import type { Mission } from '../../../types/mission.types';
import type { Progress } from '../../../types/progress.types';
import type { Task } from '../../../types/task.types';
import type { User } from '../../../types/user.types';
import { HorizontalTableRegion } from './HorizontalTableRegion';
import type { FilterType, StudentProgress } from './types';

interface MonitoreoProgressTabProps {
  studentProgress: StudentProgress[];
  filter: FilterType;
  studentsCount: number;
  missions: Mission[];
  allTasks: Task[];
  filteredTasks: Task[];
  selectedMission: string;
  getTaskStatusIcon: (progress: Progress | null) => ReactNode;
  showActions: boolean;
  selectedStudent: User | null;
  onOpenActions: (student: User) => void;
  onCloseActions: () => void;
  onBonusXP: (studentId: string, amount: number) => void;
  onNavigateProfile: (studentId: string) => void;
}

export function MonitoreoProgressTab({
  studentProgress,
  filter,
  studentsCount,
  missions,
  allTasks,
  filteredTasks,
  selectedMission,
  getTaskStatusIcon,
  showActions,
  selectedStudent,
  onOpenActions,
  onCloseActions,
  onBonusXP,
  onNavigateProfile,
}: MonitoreoProgressTabProps) {
  return (
    <>
      {studentProgress.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12">
          <div className="text-center mb-6">
            <Users className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              No hay estudiantes para mostrar
            </h3>
            <p className="text-gray-600 mb-4">
              {filter !== 'all'
                ? 'No hay estudiantes que coincidan con el filtro seleccionado'
                : 'No hay estudiantes con datos de progreso'}
            </p>
          </div>
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-left">
            <p className="text-sm text-gray-700 mb-2">
              <strong>Información de Debug:</strong>
            </p>
            <ul className="text-sm text-gray-600 space-y-1">
              <li>• Estudiantes en el mundo: {studentsCount}</li>
              <li>• Misiones del curso: {missions.length}</li>
              <li>• Total de tareas: {allTasks.length}</li>
              <li>• Tareas filtradas: {filteredTasks.length}</li>
              <li>• Filtro activo: {filter}</li>
              <li>
                • Misión seleccionada:{' '}
                {selectedMission === 'all'
                  ? 'Todas'
                  : missions.find((m) => m.id === selectedMission)?.title || 'Desconocida'}
              </li>
            </ul>
            <p className="text-xs text-gray-500 mt-3">
              Abre la consola del navegador (F12) para ver más detalles.
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <HorizontalTableRegion
            label="Matriz de progreso por estudiante y tarea"
            minWidth={`${Math.max(800, 650 + filteredTasks.length * 56)}px`}
          >
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="sticky left-0 z-20 min-w-[220px] bg-gray-50 px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 sm:px-6">
                    Estudiante
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Progreso
                  </th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    XP Total
                  </th>
                  {filteredTasks.map((task, index) => (
                    <th
                      key={task.id}
                      className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider"
                      title={task.title}
                    >
                      T{index + 1}
                    </th>
                  ))}
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {studentProgress.map((progress) => (
                  <tr key={progress.student.id} className="hover:bg-gray-50">
                    <td className="sticky left-0 z-10 min-w-[220px] whitespace-nowrap bg-white px-4 py-4 sm:px-6">
                      <div className="flex items-center">
                        <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-semibold mr-3">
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
                      <div className="flex items-center justify-center space-x-2">
                        <div className="w-32 bg-gray-200 rounded-full h-2">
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
                        <span className="text-sm font-semibold text-gray-900">
                          {progress.completionRate}%
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        {progress.completedTasks}/{progress.totalTasks} tareas
                      </p>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <span className="text-sm font-semibold text-primary-600">
                        {progress.totalXP} XP
                      </span>
                    </td>
                    {filteredTasks.map((task) => {
                      const taskProgress = progress.taskProgress.get(task.id);
                      return (
                        <td key={task.id} className="px-4 py-4 text-center">
                          <div className="flex justify-center" title={task.title}>
                            {getTaskStatusIcon(taskProgress || null)}
                          </div>
                        </td>
                      );
                    })}
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <button
                        onClick={() => onOpenActions(progress.student)}
                        className="text-secondary-600 hover:text-secondary-700 font-medium text-sm"
                      >
                        Acciones
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </HorizontalTableRegion>
        </div>
      )}

      {showActions && selectedStudent && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-semibold text-gray-900">Acciones Manuales</h3>
              <button
                onClick={onCloseActions}
                className="text-gray-400 hover:text-gray-600"
              >
                <XCircle className="w-6 h-6" />
              </button>
            </div>

            <div className="mb-4 p-4 bg-gray-50 rounded-lg">
              <p className="text-sm text-gray-600">Estudiante:</p>
              <p className="font-semibold text-gray-900">{selectedStudent.name}</p>
              <p className="text-sm text-gray-500">{selectedStudent.email}</p>
            </div>

            <div className="space-y-3">
              <button
                onClick={() => {
                  const amount = prompt('¿Cuánto XP deseas bonificar?');
                  if (amount && !isNaN(Number(amount))) {
                    onBonusXP(selectedStudent.id, Number(amount));
                    onCloseActions();
                  }
                }}
                className="w-full flex items-center space-x-3 p-4 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors"
              >
                <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
                  <Gift className="w-5 h-5 text-primary-600" />
                </div>
                <div className="text-left">
                  <p className="font-semibold text-gray-900">Bonificar XP</p>
                  <p className="text-sm text-gray-600">Otorgar XP adicional</p>
                </div>
              </button>

              <button
                onClick={() => {
                  alert('Función de badges en desarrollo');
                }}
                className="w-full flex items-center space-x-3 p-4 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors"
              >
                <div className="w-10 h-10 bg-yellow-100 rounded-lg flex items-center justify-center">
                  <Medal className="w-5 h-5 text-yellow-600" />
                </div>
                <div className="text-left">
                  <p className="font-semibold text-gray-900">Otorgar Badge</p>
                  <p className="text-sm text-gray-600">Reconocimiento especial</p>
                </div>
              </button>

              <button
                onClick={() => onNavigateProfile(selectedStudent.id)}
                className="w-full flex items-center space-x-3 p-4 border border-gray-200 rounded-lg hover:border-primary-300 hover:bg-primary-50 transition-colors"
              >
                <div className="w-10 h-10 bg-secondary-100 rounded-lg flex items-center justify-center">
                  <Users className="w-5 h-5 text-secondary-600" />
                </div>
                <div className="text-left">
                  <p className="font-semibold text-gray-900">Ver Perfil</p>
                  <p className="text-sm text-gray-600">Detalles del estudiante</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

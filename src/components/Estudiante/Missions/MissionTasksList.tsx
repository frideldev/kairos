import { CheckCircle, HourglassIcon, Target, XCircle, Zap } from 'lucide-react';
import type { Progress } from '../../../types/progress.types';
import type { Task } from '../../../types/task.types';

export interface TaskWithProgressItem extends Task {
  progress?: Progress;
  isCompleted: boolean;
  canComplete: boolean;
}

interface MissionTasksListProps {
  tasks: TaskWithProgressItem[];
  completedCount: number;
  totalCount: number;
  completingTaskId: string | null;
  onCompleteTask: (taskId: string) => void;
}

export function MissionTasksList({
  tasks,
  completedCount,
  totalCount,
  completingTaskId,
  onCompleteTask,
}: MissionTasksListProps) {
  return (
    <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-6 shadow-sm">
      <div className="flex items-center gap-3 mb-6">
        <Target className="w-5 h-5 text-secondary-600" />
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Tareas</h2>
        <span className="text-sm px-2 py-1 bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300 rounded-full">
          {completedCount}/{totalCount}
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
                  <div
                    className={`shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${
                      isApproved && task.isCompleted
                        ? 'bg-green-100 text-green-600'
                        : isPendingApproval
                        ? 'bg-yellow-100 text-yellow-600'
                        : isRejected
                        ? 'bg-red-100 text-red-600'
                        : 'bg-gray-200 text-gray-600'
                    }`}
                  >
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

                  <div className="flex-1">
                    <h3
                      className={`font-semibold mb-1 ${
                        isApproved && task.isCompleted
                          ? 'text-green-700 dark:text-green-400'
                          : 'text-gray-900 dark:text-white'
                      }`}
                    >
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

                      {isPendingApproval && (
                        <span className="flex items-center gap-1 text-yellow-700 bg-yellow-100 px-2 py-1 rounded-full font-medium">
                          <HourglassIcon className="w-4 h-4" />
                          Pendiente de aprobación
                        </span>
                      )}
                      {isApproved && task.isCompleted && task.progress?.completed_at && (
                        <span className="text-green-600">
                          Aprobada el{' '}
                          {new Date(task.progress.completed_at.seconds * 1000).toLocaleDateString(
                            'es-ES'
                          )}
                        </span>
                      )}
                      {isRejected && (
                        <span className="flex items-center gap-1 text-red-700 bg-red-100 px-2 py-1 rounded-full font-medium">
                          <XCircle className="w-4 h-4" />
                          Rechazada
                        </span>
                      )}
                      {!task.is_active &&
                        !task.isCompleted &&
                        !isPendingApproval &&
                        !isRejected && (
                          <span className="flex items-center gap-1 text-gray-500">
                            <XCircle className="w-4 h-4" />
                            Desactivada
                          </span>
                        )}
                    </div>

                    {isRejected && task.progress?.rejection_reason && (
                      <div className="mt-3 p-3 bg-red-100 border border-red-200 rounded-lg">
                        <p className="text-sm text-red-800">
                          <strong>Razón del rechazo:</strong> {task.progress.rejection_reason}
                        </p>
                      </div>
                    )}
                  </div>

                  {(task.canComplete || isRejected) && (
                    <button
                      onClick={() => onCompleteTask(task.id)}
                      disabled={completingTaskId === task.id}
                      className="shrink-0 px-4 py-2 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-400 text-white rounded-lg transition-colors flex items-center gap-2 font-medium"
                    >
                      {completingTaskId === task.id ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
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
  );
}

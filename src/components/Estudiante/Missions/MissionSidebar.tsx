import { AlertCircle, Award, CheckCircle, Circle, Target, Users } from 'lucide-react';
import type { Mission } from '../../../types/mission.types';

interface MissionSidebarProps {
  mission: Mission;
  xpEarned: number;
  xpTotal: number;
  courseTeamId: string | null;
  progress: {
    completed: number;
    total: number;
    percentage: number;
  };
}

export function MissionSidebar({
  mission,
  xpEarned,
  xpTotal,
  courseTeamId,
  progress,
}: MissionSidebarProps) {
  return (
    <div className="space-y-6">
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
            <span className="text-yellow-600 font-bold text-2xl">{xpEarned}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-gray-600 dark:text-gray-400 font-medium">XP Total</span>
            <span className="text-gray-900 dark:text-white font-bold text-2xl">{xpTotal}</span>
          </div>

          {mission.syndicate_xp && courseTeamId && (
            <div className="pt-3 border-t border-yellow-300">
              <div className="flex items-center justify-between">
                <span className="text-gray-600 flex items-center gap-2 font-medium">
                  <Users className="w-4 h-4" />
                  Bonus Team
                </span>
                <span className="text-purple-600 font-bold text-xl">+{mission.syndicate_xp}</span>
              </div>
              <p className="text-xs text-gray-500 mt-1">Por completar tareas</p>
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
            <span className="text-primary-600 font-bold">
              {progress.total - progress.completed}
            </span>
          </div>
        </div>
      </div>

      {mission.requires_approval && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <AlertCircle className="w-5 h-5 text-blue-600" />
            <h3 className="font-semibold text-gray-900">Nota importante</h3>
          </div>
          <p className="text-gray-600 text-sm">
            Las tareas de esta misión requieren aprobación. Una vez completadas, el docente revisará
            tu trabajo antes de otorgar los puntos.
          </p>
        </div>
      )}
    </div>
  );
}

import { CalendarRange, CheckCircle, Lock, Star, TrendingUp, Users } from 'lucide-react';
import type { Course } from '../../../types/course.types';
import type { Mission } from '../../../types/mission.types';
import type { Stage } from '../../../types/stage.types';

export interface StudentMissionWithProgress extends Mission {
  course?: Course;
  totalTasks: number;
  completedTasks: number;
  progress: number;
  timeStatus: {
    status: 'upcoming' | 'active' | 'urgent' | 'finished';
    color: string;
    text: string;
    timeLeft?: number;
  };
}

interface StudentMissionCardProps {
  mission: StudentMissionWithProgress;
  activeStage?: Stage;
  onClick: () => void;
}

export function StudentMissionCard({
  mission,
  activeStage,
  onClick,
}: StudentMissionCardProps) {
  return (
    <div
      onClick={onClick}
      className={`bg-white dark:bg-white/5 border rounded-xl overflow-hidden hover:border-primary-300 dark:hover:border-primary-700 hover:shadow-lg transition-all cursor-pointer group shadow-sm ${
        mission.timeStatus.status === 'urgent'
          ? 'border-red-300 dark:border-red-700'
          : 'border-gray-200 dark:border-white/10'
      }`}
    >
      <div className="bg-linear-to-br from-primary-50 to-secondary-50 dark:from-primary-900/20 dark:to-secondary-900/20 p-6">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white group-hover:text-primary-700 dark:group-hover:text-primary-400 transition-colors">
                {mission.title}
              </h3>
              {mission.is_secret && <Lock className="w-5 h-5 text-purple-600" />}
            </div>
            {mission.course && (
              <p className="text-primary-600 text-sm font-medium">{mission.course.name}</p>
            )}
            {mission.stage_id && activeStage?.id === mission.stage_id && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full border border-green-200">
                <CalendarRange className="w-3 h-3" />
                {activeStage.name}
              </span>
            )}
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 ml-2 ${
              mission.timeStatus.status === 'urgent'
                ? 'bg-red-100 text-red-700'
                : mission.timeStatus.status === 'upcoming'
                ? 'bg-blue-100 text-blue-700'
                : mission.timeStatus.status === 'finished'
                ? 'bg-gray-100 text-gray-700'
                : 'bg-green-100 text-green-700'
            }`}
          >
            {mission.timeStatus.text}
          </span>
        </div>
        <p className="text-gray-600 dark:text-gray-400 text-sm line-clamp-2">
          {mission.description || 'Sin descripción'}
        </p>
      </div>

      <div className="p-6">
        <div className="mb-4">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="text-gray-600 dark:text-gray-400 font-medium">Progreso</span>
            <span className="text-gray-900 dark:text-white font-semibold">
              {mission.completedTasks}/{mission.totalTasks} tareas
            </span>
          </div>
          <div className="w-full bg-gray-200 dark:bg-white/10 rounded-full h-2">
            <div
              className={`h-2 rounded-full transition-all ${
                mission.progress === 100
                  ? 'bg-green-500'
                  : mission.progress >= 50
                  ? 'bg-primary-500'
                  : mission.progress > 0
                  ? 'bg-yellow-500'
                  : 'bg-gray-300'
              }`}
              style={{ width: `${mission.progress}%` }}
            />
          </div>
        </div>
        <div className="space-y-2 mb-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-600 dark:text-gray-400 flex items-center gap-2">
              <Star className="w-4 h-4 text-yellow-600" />
              XP Recompensa
            </span>
            <span className="text-gray-900 dark:text-white font-bold">{mission.xp_reward}</span>
          </div>
          {mission.syndicate_xp && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600 flex items-center gap-2">
                <Users className="w-4 h-4 text-purple-600" />
                Team XP
              </span>
              <span className="text-purple-700 font-bold">+{mission.syndicate_xp}</span>
            </div>
          )}
        </div>
        <button
          className={`w-full py-2.5 rounded-lg font-semibold transition-colors flex items-center justify-center gap-2 ${
            mission.progress === 100
              ? 'bg-green-100 text-green-700 border border-green-300'
              : 'bg-primary-600 hover:bg-primary-700 text-white'
          }`}
        >
          {mission.progress === 100 ? (
            <>
              <CheckCircle className="w-5 h-5" />
              Completada
            </>
          ) : (
            <>
              <TrendingUp className="w-5 h-5" />
              Continuar misión
            </>
          )}
        </button>
      </div>
    </div>
  );
}

import { CheckCircle, ChevronDown, ChevronUp, Star, Target } from 'lucide-react';
import type { StageWithMissions } from '../../../types/stage.types';
import type { StudentMissionWithProgress } from './StudentMissionCard';

interface PastStagesHistoryListProps {
  sortedGroups: [string, StudentMissionWithProgress[]][];
  stageMetaMap: Map<string, StageWithMissions>;
  expandedPastStage: string | null;
  onToggleStage: (stageId: string) => void;
  onSelectMission: (missionId: string) => void;
}

export function PastStagesHistoryList({
  sortedGroups,
  stageMetaMap,
  expandedPastStage,
  onToggleStage,
  onSelectMission,
}: PastStagesHistoryListProps) {
  const formatD = (d: Date) =>
    d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });

  return (
    <div className="mt-3 space-y-3">
      {sortedGroups.map(([stageId, stMissions]) => {
        const meta = stageMetaMap.get(stageId);
        const isExpanded = expandedPastStage === stageId;
        const completedCount = stMissions.filter((m) => m.progress === 100).length;
        const startDate = meta?.start_date ? new Date(meta.start_date.seconds * 1000) : null;
        const endDate = meta?.end_date ? new Date(meta.end_date.seconds * 1000) : null;

        return (
          <div
            key={stageId}
            className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl overflow-hidden shadow-sm"
          >
            <button
              onClick={() => onToggleStage(stageId)}
              className="w-full flex items-center gap-4 px-5 py-4 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
                <span className="text-sm font-bold text-gray-500">{meta?.order ?? '?'}</span>
              </div>
              <div className="flex-1 text-left">
                <p className="font-semibold text-gray-800 dark:text-white">
                  {meta?.name ?? 'Etapa'}
                </p>
                {startDate && endDate && (
                  <p className="text-xs text-gray-400 dark:text-gray-500">
                    {formatD(startDate)} → {formatD(endDate)}
                  </p>
                )}
              </div>
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full shrink-0 ${
                  completedCount === stMissions.length
                    ? 'bg-green-100 text-green-700'
                    : 'bg-gray-100 text-gray-600'
                }`}
              >
                {completedCount}/{stMissions.length} completadas
              </span>
              <div className="hidden sm:block w-24 bg-gray-200 rounded-full h-1.5 shrink-0">
                <div
                  className={`h-1.5 rounded-full ${
                    completedCount === stMissions.length ? 'bg-green-500' : 'bg-primary-400'
                  }`}
                  style={{
                    width: `${stMissions.length > 0 ? (completedCount / stMissions.length) * 100 : 0}%`,
                  }}
                />
              </div>
              {isExpanded ? (
                <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
              )}
            </button>

            {isExpanded && (
              <div className="border-t border-gray-100 dark:border-white/10 divide-y divide-gray-100 dark:divide-white/10">
                {stMissions.map((mission) => (
                  <div
                    key={mission.id}
                    onClick={() => onSelectMission(mission.id)}
                    className="flex items-center gap-4 px-5 py-3 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer transition-colors"
                  >
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        mission.progress === 100 ? 'bg-green-100' : 'bg-gray-100'
                      }`}
                    >
                      {mission.progress === 100 ? (
                        <CheckCircle className="w-4 h-4 text-green-600" />
                      ) : (
                        <Target className="w-4 h-4 text-gray-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className={`font-medium text-sm truncate ${
                          mission.progress === 100
                            ? 'text-gray-500 dark:text-gray-500 line-through'
                            : 'text-gray-800 dark:text-white'
                        }`}
                      >
                        {mission.title}
                      </p>
                      {mission.course && (
                        <p className="text-xs text-gray-400 truncate">{mission.course.name}</p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xs text-gray-500">
                        {mission.completedTasks}/{mission.totalTasks} tareas
                      </span>
                      <div className="w-16 bg-gray-200 rounded-full h-1.5 mt-1">
                        <div
                          className={`h-1.5 rounded-full ${
                            mission.progress === 100 ? 'bg-green-500' : 'bg-primary-400'
                          }`}
                          style={{ width: `${mission.progress}%` }}
                        />
                      </div>
                    </div>
                    <Star className="w-4 h-4 text-yellow-500 shrink-0" />
                    <span className="text-sm font-bold text-gray-700 shrink-0">
                      {mission.xp_reward}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

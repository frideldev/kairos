import React, { useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flame, BookOpen, CheckCircle, ChevronRight } from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { DailyMissionService } from '../../services/daily-mission.service';
import { StreakService } from '../../services/streak.service';
import StreakHeatmap from './StreakHeatmap';
import type { DailyMission, DailyMissionCompletion } from '../../types/daily-mission.types';

interface Props {
  courseId?: string;
}

const BitacoraWidget: React.FC<Props> = ({ courseId }) => {
  const authContext = useContext(AuthContext);
  const navigate = useNavigate();
  const currentUser = authContext?.user;
  const currentUserId = currentUser?.uid;

  const [todayMissions, setTodayMissions] = useState<DailyMission[]>([]);
  const [completions, setCompletions] = useState<DailyMissionCompletion[]>([]);
  const [loading, setLoading] = useState(false);
  const [streak, setStreak] = useState<Awaited<ReturnType<typeof StreakService.getStreakData>> | null>(null);

  const loadMissions = useCallback(async () => {
    if (!courseId || !currentUserId) return;
    try {
      setLoading(true);
      const [missions, comps] = await Promise.all([
        DailyMissionService.getTodayMissions(courseId),
        DailyMissionService.getCompletionsByUser(currentUserId, courseId)
      ]);
      setTodayMissions(missions);
      setCompletions(comps);
    } catch {
      // Widget no crítico.
    } finally {
      setLoading(false);
    }
  }, [courseId, currentUserId]);

  useEffect(() => {
    void loadMissions();
  }, [loadMissions]);

  useEffect(() => {
    let active = true;
    if (!courseId || !currentUserId) {
      setStreak(null);
      return;
    }

    void StreakService.getStreakData(currentUserId, courseId)
      .then(data => {
        if (active) setStreak(data);
      })
      .catch(error => {
        console.error('Error loading course streak:', error);
      });

    return () => {
      active = false;
    };
  }, [courseId, currentUserId]);

  const completedCount = todayMissions.filter(m =>
    completions.some(c => c.daily_mission_id === m.id && c.approval_status !== 'rejected')
  ).length;
  const pendingCount = todayMissions.length - completedCount;

  const targetPath = courseId
    ? `/estudiante/bitacora/${courseId}`
    : '/estudiante/bitacora';

  return (
    <div className="bg-linear-to-br from-orange-50 to-amber-50 border border-orange-200 rounded-xl p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Flame className="w-5 h-5 text-orange-500" />
          <h3 className="font-semibold text-gray-900">Bitácora del Héroe</h3>
        </div>
        {streak && streak.current_streak > 0 && (
          <div className="flex items-center gap-1 bg-orange-100 rounded-full px-2.5 py-0.5">
            <Flame className="w-3.5 h-3.5 text-orange-500" />
            <span className="text-base font-bold text-orange-700 leading-none">
              {streak.current_streak}
            </span>
          </div>
        )}
      </div>

      {/* Streak label */}
      <p className="text-xs text-gray-500 mb-3">
        {!streak || streak.current_streak === 0
          ? '¡Empieza tu racha hoy!'
          : `${streak.current_streak} día${streak.current_streak !== 1 ? 's' : ''} consecutivos 🔥`}
      </p>

      {/* Mini 7-day heatmap */}
      {streak && (
        <div className="mb-4">
          <StreakHeatmap activityLog={streak.activity_log} days={7} />
        </div>
      )}

      {/* Today's missions counter */}
      {courseId && (
        <div className="flex items-center gap-2 text-sm mb-4">
          <CheckCircle className="w-4 h-4 text-green-500 shrink-0" />
          <span className="text-gray-700">
            {loading ? '...' : `${completedCount}/${todayMissions.length} misiones hoy`}
          </span>
          {pendingCount > 0 && (
            <span className="ml-auto bg-orange-500 text-white text-xs font-semibold rounded-full px-2 py-0.5">
              {pendingCount}
            </span>
          )}
        </div>
      )}

      {/* CTA */}
      <button
        onClick={() => navigate(targetPath)}
        className="w-full px-3 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition-colors text-sm font-medium flex items-center gap-2"
      >
        <BookOpen className="w-4 h-4" />
        Abrir Bitácora
        <ChevronRight className="w-4 h-4 ml-auto" />
      </button>
    </div>
  );
};

export default BitacoraWidget;

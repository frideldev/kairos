import { Flame, Shield, Trophy, Users, Zap } from 'lucide-react';
import KairosGuardian from '../../KairosGuardian';
import { GUARDIAN_META, getGuardianPhase } from '../../KairosGuardian/utils';
import type { Course } from '../../../types/course.types';
import type { Syndicate } from '../../../types/syndicate.types';
import type { StreakData, User } from '../../../types/user.types';

interface GuardianStreakSidebarCardProps {
  userProfile: User | null | undefined;
  totalXP: number;
  streak: StreakData | null;
  selectedCourse?: Course;
  teamsEnabled: boolean;
  syndicate: Syndicate | null;
  teamCourseId?: string | null;
  onNavigate: (path: string) => void;
}

export function GuardianStreakSidebarCard({
  userProfile,
  totalXP,
  streak,
  selectedCourse,
  teamsEnabled,
  syndicate,
  teamCourseId,
  onNavigate,
}: GuardianStreakSidebarCardProps) {
  return (
    <div className="space-y-5">
      <div className="bg-linear-to-br from-orange-500 to-amber-500 dark:from-orange-600 dark:to-amber-600 rounded-2xl p-5 text-white shadow-lg shadow-orange-200/60 dark:shadow-orange-900/30">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5" />
            <h3 className="font-semibold">
              {userProfile?.guardian_type
                ? userProfile.guardian_nickname || GUARDIAN_META[userProfile.guardian_type].label
                : 'Mi Racha'}
            </h3>
          </div>
          {(streak?.streak_shield_count ?? 0) > 0 && (
            <div
              className="flex items-center gap-1 bg-white/20 rounded-full px-2.5 py-1"
              title="Escudos disponibles"
            >
              <Shield className="w-3.5 h-3.5" />
              <span className="text-xs font-bold">{streak!.streak_shield_count}</span>
            </div>
          )}
        </div>

        {userProfile?.guardian_type && (
          <div className="flex flex-col items-center mb-3">
            <div className="drop-shadow-lg">
              <KairosGuardian
                guardianType={userProfile.guardian_type}
                xp={totalXP}
                size={96}
                animated={true}
                showBadge={true}
              />
            </div>
            <p className="text-white/90 text-xs font-semibold mt-2">
              {GUARDIAN_META[userProfile.guardian_type].phaseNames[getGuardianPhase(totalXP)]}
            </p>
            <p className="text-white/60 text-[10px]">
              {GUARDIAN_META[userProfile.guardian_type].element} ·{' '}
              {GUARDIAN_META[userProfile.guardian_type].description}
            </p>
          </div>
        )}

        <div className="text-center py-3">
          <div className="text-7xl font-black tabular-nums leading-none">
            {streak?.current_streak ?? 0}
          </div>
          <p className="text-orange-100 text-sm mt-2">
            {(streak?.current_streak ?? 0) === 1 ? 'día consecutivo' : 'días consecutivos'}
          </p>
          {selectedCourse && (
            <p className="text-orange-100/80 text-xs mt-1">{selectedCourse.name}</p>
          )}
        </div>

        {(streak?.longest_streak ?? 0) > 0 && (
          <div className="flex items-center justify-center gap-2 bg-white/15 rounded-xl p-2.5 mb-4">
            <Trophy className="w-4 h-4 text-yellow-200" />
            <span className="text-sm">
              Récord: <span className="font-bold">{streak!.longest_streak} días</span>
            </span>
          </div>
        )}

        <p className="text-center text-orange-100 text-xs leading-relaxed">
          {(streak?.current_streak ?? 0) === 0
            ? '¡Completa una micro-misión hoy para empezar!'
            : (streak?.current_streak ?? 0) < 7
            ? '¡Sigue así, vas construyendo el hábito!'
            : (streak?.current_streak ?? 0) < 30
            ? '¡Impresionante constancia! No la rompas.'
            : '¡Leyenda! Eres una máquina de constancia.'}
        </p>

        <button
          onClick={() =>
            onNavigate(
              selectedCourse?.id ? `/estudiante/bitacora/${selectedCourse.id}` : '/estudiante/bitacora'
            )
          }
          className="w-full mt-4 py-2.5 bg-white/20 hover:bg-white/30 rounded-xl text-sm font-semibold transition-colors"
        >
          Ver Bitácora →
        </button>
      </div>

      {teamsEnabled && (
        <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-4 h-4 text-purple-600" />
            <h3 className="font-semibold text-gray-900 dark:text-white text-sm">Mi Team</h3>
          </div>
          {syndicate ? (
            <div>
              <p className="font-bold text-gray-900 dark:text-white mb-3 truncate">
                {syndicate.name}
              </p>
              <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mb-3">
                <span>XP del Team</span>
                <span className="font-bold text-purple-700 dark:text-purple-400 flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5" />
                  {syndicate.total_xp}
                </span>
              </div>
              <button
                onClick={() => onNavigate(`/estudiante/sindicato?courseId=${teamCourseId || ''}`)}
                className="w-full px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm transition-colors font-medium"
              >
                Ver detalles
              </button>
            </div>
          ) : (
            <div className="text-center py-2">
              <p className="text-gray-500 dark:text-gray-400 text-xs mb-3">
                Aún no perteneces a un Team
              </p>
              <button
                onClick={() => onNavigate(`/estudiante/sindicatos?courseId=${teamCourseId || ''}`)}
                className="w-full px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm transition-colors font-medium"
              >
                Ver Teams del curso
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { enrollmentService } from '../services/enrollment.service';
import { courseTeamMembershipService } from '../services/course-team-membership.service';
import { syndicateService } from '../services/syndicate.service';
import { userService } from '../services/user.service';
import type { CourseTeamMembership } from '../types/team.types';
import type { Syndicate } from '../types/syndicate.types';

interface TeamLeaderboardProps {
  courseId: string;
  worldId: string;
  currentUserId: string;
  enabled: boolean;
}

interface TeamRankingEntry {
  team: Syndicate;
  rank: number;
  memberCount: number;
  isMine: boolean;
}

export default function TeamLeaderboard({
  courseId,
  worldId,
  currentUserId,
  enabled
}: TeamLeaderboardProps) {
  const [entries, setEntries] = useState<TeamRankingEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    if (!enabled) {
      setEntries([]);
      setError('');
      setLoading(false);
      return () => {
        active = false;
      };
    }

    const loadRanking = async () => {
      try {
        setLoading(true);
        setError('');
        const [teams, memberships, enrollments, worldUsers] = await Promise.all([
          syndicateService.getByCourseId(courseId),
          courseTeamMembershipService.getForCourse(courseId),
          enrollmentService.getCourseEnrollments(courseId),
          userService.getByWorldId(worldId)
        ]);
        if (!active) return;

        const enrolledIds = new Set(enrollments.map(enrollment => enrollment.user_id));
        const students = worldUsers.filter(
          user => user.role === 'estudiante' && user.is_active && enrolledIds.has(user.id)
        );
        const membershipByUser = new Map<string, CourseTeamMembership>(
          memberships.map(membership => [membership.user_id, membership])
        );
        const canonicalUserIds = new Set(memberships.map(membership => membership.user_id));
        const currentMembership = membershipByUser.get(currentUserId);
        const currentUser = students.find(user => user.id === currentUserId);
        const myTeamId = currentMembership
          ? currentMembership.is_active ? currentMembership.syndicate_id : undefined
          : currentUser?.syndicate_id;

        setEntries(teams
          .map(team => {
            const courseMembers = memberships.filter(
              membership =>
                enrolledIds.has(membership.user_id) &&
                membership.is_active &&
                membership.syndicate_id === team.id
            );
            const legacyMembers = students.filter(
              user =>
                !canonicalUserIds.has(user.id) &&
                user.syndicate_id === team.id
            );
            return {
              team,
              memberCount: courseMembers.length + legacyMembers.length,
              isMine: team.id === myTeamId
            };
          })
          .sort((left, right) => right.team.total_xp - left.team.total_xp)
          .map((entry, index) => ({ ...entry, rank: index + 1 })));
      } catch (loadError) {
        console.error('Error loading course Team ranking:', loadError);
        if (active) {
          setError('No se pudo cargar el ranking de Teams de este curso.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadRanking();
    return () => {
      active = false;
    };
  }, [courseId, worldId, currentUserId, enabled]);

  if (!enabled) return null;

  return (
    <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-white/10 dark:bg-white/5">
      <header className="flex items-center gap-3 border-b border-gray-200 p-6 dark:border-white/10">
        <Trophy className="h-6 w-6 text-yellow-600" />
        <div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Ranking de Teams</h2>
          <p className="text-sm text-gray-600 dark:text-gray-400">XP y miembros activos de este curso</p>
        </div>
      </header>

      {loading ? (
        <p className="p-8 text-center text-sm text-gray-600 dark:text-gray-300" role="status">
          Cargando ranking de Teams…
        </p>
      ) : error ? (
        <p className="p-6 text-sm text-red-700 dark:text-red-300" role="alert">{error}</p>
      ) : entries.length === 0 ? (
        <p className="p-8 text-center text-sm text-gray-600 dark:text-gray-300">
          Aún no hay Teams en este curso.
        </p>
      ) : (
        <ol className="divide-y divide-gray-100 dark:divide-white/10">
          {entries.map(entry => (
            <li
              key={entry.team.id}
              className={`flex items-center justify-between gap-4 px-6 py-4 ${
                entry.isMine ? 'bg-primary-50 dark:bg-primary-900/20' : ''
              }`}
            >
              <div className="flex min-w-0 items-center gap-4">
                <span className="w-8 shrink-0 text-center font-bold text-gray-500 dark:text-gray-400">
                  #{entry.rank}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-gray-900 dark:text-white">
                    {entry.team.name}{entry.isMine ? ' · Mi Team' : ''}
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {entry.memberCount} / {entry.team.max_members} miembros
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-bold text-primary-700 dark:text-primary-300">
                {entry.team.total_xp.toLocaleString()} XP
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

import { useState, useEffect, useMemo } from 'react';
import { where, orderBy } from 'firebase/firestore';
import type { User } from '../types/user.types';
import type { Syndicate } from '../types/syndicate.types';
import type { CourseTeamMembership } from '../types/team.types';
import { useFirestore } from './useFirestore';
import { courseTeamMembershipService } from '../services/course-team-membership.service';

export interface UserRanking {
  rank: number;
  user_id: string;
  name: string;
  xp_total: number;
  is_me: boolean;
}

export interface SyndicateRanking {
  rank: number;
  syndicate_id: string;
  syndicate_name: string;
  total_xp: number;
  member_count: number;
  is_mine: boolean;
}

export function useRankings(worldId: string, currentUserId?: string, courseId?: string) {
  const [teamMembershipState, setTeamMembershipState] = useState<{
    courseId: string;
    memberships: CourseTeamMembership[];
    error: Error | null;
  } | null>(null);
  
  // Get users from the world
  const userConstraints = useMemo(
    () => [
      where('world_id', '==', worldId),
      where('is_active', '==', true),
      orderBy('xp_total', 'desc')
    ],
    [worldId]
  );
  const { data: users, loading: usersLoading } = useFirestore<User>('users', userConstraints);

  // Get syndicates
  const syndicateConstraints = useMemo(
    () => courseId
      ? [where('course_id', '==', courseId), orderBy('total_xp', 'desc')]
      : [where('world_id', '==', worldId), orderBy('total_xp', 'desc')],
    [courseId, worldId]
  );
    
  const { data: syndicates, loading: syndicatesLoading } = useFirestore<Syndicate>(
    'syndicates',
    syndicateConstraints
  );

  useEffect(() => {
    let active = true;

    if (!courseId) {
      return () => {
        active = false;
      };
    }

    courseTeamMembershipService.getForCourse(courseId)
      .then(memberships => {
        if (active) {
          setTeamMembershipState({ courseId, memberships, error: null });
        }
      })
      .catch(error => {
        console.error('Error loading course team memberships:', error);
        if (active) {
          setTeamMembershipState({
            courseId,
            memberships: [],
            error: error instanceof Error
              ? error
              : new Error('Error loading course team memberships')
          });
        }
      });

    return () => {
      active = false;
    };
  }, [courseId]);

  const hasLoadedTeamMemberships = teamMembershipState !== null &&
    teamMembershipState.courseId === courseId;
  const teamMemberships = hasLoadedTeamMemberships
    ? teamMembershipState.memberships
    : [];
  const userRankings: UserRanking[] = (users || []).map((user, index) => ({
    rank: index + 1,
    user_id: user.id,
    name: user.name,
    xp_total: user.xp_total || 0,
    is_me: user.id === currentUserId
  }));
  const currentUser = users?.find(user => user.id === currentUserId);
  const membershipByUserId = new Map(
    teamMemberships.map(membership => [membership.user_id, membership])
  );
  const currentMembership = currentUserId
    ? membershipByUserId.get(currentUserId)
    : undefined;
  const mySyndicateId = currentMembership
    ? currentMembership.is_active ? currentMembership.syndicate_id : undefined
    : currentUser?.syndicate_id;
  const canonicalUserIds = new Set(teamMemberships.map(membership => membership.user_id));
  const syndicateRankings: SyndicateRanking[] = (syndicates || []).map((syndicate, index) => {
    const courseMembers = teamMemberships.filter(
      membership => membership.is_active && membership.syndicate_id === syndicate.id
    );
    const legacyMembers = (users || []).filter(
      user => !canonicalUserIds.has(user.id) && user.syndicate_id === syndicate.id
    );
    return {
      rank: index + 1,
      syndicate_id: syndicate.id,
      syndicate_name: syndicate.name,
      total_xp: syndicate.total_xp,
      member_count: courseMembers.length + legacyMembers.length,
      is_mine: syndicate.id === mySyndicateId
    };
  });

  return {
    userRankings,
    syndicateRankings,
    loading: usersLoading || syndicatesLoading ||
      (!!courseId && !hasLoadedTeamMemberships),
    error: hasLoadedTeamMemberships ? teamMembershipState.error : null
  };
}

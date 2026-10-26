import { useState, useEffect } from 'react';
import { where, orderBy } from 'firebase/firestore';
import type { User } from '../types/user.types';
import type { Syndicate } from '../types/syndicate.types';
import { useFirestore } from './useFirestore';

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
  const [userRankings, setUserRankings] = useState<UserRanking[]>([]);
  const [syndicateRankings, setSyndicateRankings] = useState<SyndicateRanking[]>([]);
  
  // Get users from the world
  const { data: users, loading: usersLoading } = useFirestore<User>(
    'users',
    [
      where('world_id', '==', worldId),
      where('is_active', '==', true),
      orderBy('xp_total', 'desc')
    ]
  );

  // Get syndicates
  const syndicateConstraints = courseId
    ? [where('course_id', '==', courseId), orderBy('total_xp', 'desc')]
    : [where('world_id', '==', worldId), orderBy('total_xp', 'desc')];
    
  const { data: syndicates, loading: syndicatesLoading } = useFirestore<Syndicate>(
    'syndicates',
    syndicateConstraints
  );

  useEffect(() => {
    if (users && users.length > 0) {
      const rankings: UserRanking[] = users.map((user, index) => ({
        rank: index + 1,
        user_id: user.id,
        name: user.name,
        xp_total: user.xp_total || 0,
        is_me: user.id === currentUserId
      }));
      setUserRankings(rankings);
    }
  }, [users, currentUserId]);

  useEffect(() => {
    if (syndicates && syndicates.length > 0) {
      // Get current user's syndicate
      const currentUser = users?.find(u => u.id === currentUserId);
      const mySyndicateId = currentUser?.syndicate_id;

      const rankings: SyndicateRanking[] = syndicates.map((syndicate, index) => {
        const memberCount = users?.filter(u => u.syndicate_id === syndicate.id).length || 0;
        return {
          rank: index + 1,
          syndicate_id: syndicate.id,
          syndicate_name: syndicate.name,
          total_xp: syndicate.total_xp,
          member_count: memberCount,
          is_mine: syndicate.id === mySyndicateId
        };
      });
      setSyndicateRankings(rankings);
    }
  }, [syndicates, users, currentUserId]);

  return {
    userRankings,
    syndicateRankings,
    loading: usersLoading || syndicatesLoading
  };
}

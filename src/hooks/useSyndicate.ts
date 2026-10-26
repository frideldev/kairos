import { useState, useEffect } from 'react';
import type { SyndicateWithMembers } from '../types/syndicate.types';
import { syndicateService } from '../services/syndicate.service';
import { userService } from '../services/user.service';

export function useSyndicate(syndicateId: string | null | undefined) {
  const [syndicate, setSyndicate] = useState<SyndicateWithMembers | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!syndicateId) {
      setSyndicate(null);
      setLoading(false);
      return;
    }

    const fetchSyndicateData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Get syndicate info
        const syndicateData = await syndicateService.getById(syndicateId);
        if (!syndicateData) {
          throw new Error('Syndicate not found');
        }

        // Get members
        const allUsers = await userService.getAll([]);
        const members = allUsers
          .filter(u => u.syndicate_id === syndicateId)
          .map(u => ({
            id: u.id,
            name: u.name,
            xp_total: u.xp_total || 0
          }))
          .sort((a, b) => b.xp_total - a.xp_total);

        const syndicateWithMembers: SyndicateWithMembers = {
          ...syndicateData,
          members,
          member_count: members.length
        };

        setSyndicate(syndicateWithMembers);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al cargar syndicate');
        console.error('Error loading syndicate:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchSyndicateData();
  }, [syndicateId]);

  return { syndicate, loading, error };
}

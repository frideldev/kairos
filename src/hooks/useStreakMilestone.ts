import { useEffect, useRef } from 'react';
import { useAuth } from './useAuth';
import { useNotifications } from '../contexts/NotificationContext';

/**
 * Detects new streak milestones by comparing the last-seen milestone list
 * (stored in localStorage) to the current userProfile.streak_data.milestones_reached.
 *
 * Fires a toast notification for each newly reached milestone.
 * Designed to be mounted once in Layout — safe to call multiple times.
 */
export function useStreakMilestone() {
  const { userProfile } = useAuth();
  const { showStreakMilestone } = useNotifications();
  const initializedRef = useRef(false);

  useEffect(() => {
    if (!userProfile?.id) return;

    const milestones: number[] = userProfile.streak_data?.milestones_reached ?? [];
    const storageKey = `kstreak_milestones_${userProfile.id}`;
    const stored = localStorage.getItem(storageKey);
    const seenMilestones: number[] = stored ? (JSON.parse(stored) as number[]) : [];

    if (!initializedRef.current) {
      initializedRef.current = true;
      // Persist current state silently on first load
      if (stored === null) {
        localStorage.setItem(storageKey, JSON.stringify(milestones));
      }
      return;
    }

    // Find milestones that are new since last check
    const newMilestones = milestones.filter(m => !seenMilestones.includes(m));
    if (newMilestones.length > 0) {
      localStorage.setItem(storageKey, JSON.stringify(milestones));
      // Fire notification for the highest new milestone only (avoid spam)
      const highest = Math.max(...newMilestones);
      showStreakMilestone(highest);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile?.streak_data?.milestones_reached?.length]);
}

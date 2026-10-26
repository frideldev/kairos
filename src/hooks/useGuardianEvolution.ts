import { useEffect, useRef, useState } from 'react';
import { useAuth } from './useAuth';
import { getGuardianPhase, GUARDIAN_META } from '../components/KairosGuardian/utils';
import { useNotifications } from '../contexts/NotificationContext';
import type { GuardianType } from '../types/user.types';
import type { EvolutionEvent } from '../components/GuardianEvolutionModal';

/**
 * Detects when a student's guardian evolves to a new phase by comparing
 * the last-seen phase (stored in localStorage) to the current phase
 * computed from userProfile.xp_total.
 *
 * Returns an EvolutionEvent when a phase-up occurs.
 * Call clearEvolution() once the modal is dismissed.
 */
export function useGuardianEvolution() {
  const { userProfile } = useAuth();
  const { showGuardianEvolution } = useNotifications();
  const [evolutionEvent, setEvolutionEvent] = useState<EvolutionEvent | null>(null);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (!userProfile?.id || !userProfile.guardian_type) return;

    const xp = userProfile.xp_total ?? 0;
    const currentPhase = getGuardianPhase(xp);
    const storageKey = `kguardian_phase_${userProfile.id}`;
    const stored = localStorage.getItem(storageKey);

    if (stored === null) {
      // First load — persist current phase without triggering modal
      localStorage.setItem(storageKey, String(currentPhase));
      initializedRef.current = true;
      return;
    }

    const storedPhase = parseInt(stored, 10);

    if (!initializedRef.current) {
      initializedRef.current = true;
      // Skip first render comparison — only react to future XP changes
      return;
    }

    if (currentPhase > storedPhase) {
      const meta = GUARDIAN_META[userProfile.guardian_type as GuardianType];
      const phaseName = meta.phaseNames[currentPhase] ?? `Fase ${currentPhase}`;

      // Update stored phase
      localStorage.setItem(storageKey, String(currentPhase));

      // Fire modal
      setEvolutionEvent({
        guardianType: userProfile.guardian_type,
        newPhase: currentPhase,
        phaseName,
      });

      // Fire notification
      showGuardianEvolution(meta.label, phaseName);
    } else if (currentPhase !== storedPhase) {
      // Phase decreased (e.g. admin reset) — silently sync
      localStorage.setItem(storageKey, String(currentPhase));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile?.xp_total]);

  const clearEvolution = () => setEvolutionEvent(null);

  return { evolutionEvent, clearEvolution };
}

import { doc, onSnapshot, type Unsubscribe } from 'firebase/firestore';
import { useEffect } from 'react';
import { db } from '../config/firebase';
import { courseService } from '../services/course.service';
import { useAuth } from './useAuth';
import { useNotifications } from '../contexts/NotificationContext';

function readMilestones(storageKey: string, currentMilestones: number[]): number[] {
  const stored = localStorage.getItem(storageKey);
  if (stored === null) {
    localStorage.setItem(storageKey, JSON.stringify(currentMilestones));
    return currentMilestones;
  }

  try {
    return JSON.parse(stored) as number[];
  } catch (error) {
    console.warn('Invalid saved streak milestone state:', error);
    localStorage.setItem(storageKey, JSON.stringify(currentMilestones));
    return currentMilestones;
  }
}

export function useStreakMilestone() {
  const { userProfile } = useAuth();
  const { showStreakMilestone } = useNotifications();

  useEffect(() => {
    if (!userProfile?.id) return;

    let active = true;
    const subscriptions: Unsubscribe[] = [];

    const subscribeToCourseStreaks = async () => {
      try {
        const courses = await courseService.getEnrolledByUserId(userProfile.id);
        if (!active) return;

        for (const course of courses) {
          const storageKey = `kstreak_milestones_${userProfile.id}_${course.id}`;
          subscriptions.push(onSnapshot(
            doc(db, 'user_streaks', `${userProfile.id}_${course.id}`),
            snapshot => {
              const milestones = snapshot.exists()
                ? (snapshot.data().milestones_reached as number[] | undefined) ?? []
                : [];
              const seenMilestones = readMilestones(storageKey, milestones);
              const newMilestones = milestones.filter(
                milestone => !seenMilestones.includes(milestone)
              );
              if (newMilestones.length === 0) return;

              localStorage.setItem(storageKey, JSON.stringify(milestones));
              showStreakMilestone(Math.max(...newMilestones));
            },
            error => {
              console.error(`Error listening to streak for course ${course.id}:`, error);
            }
          ));
        }
      } catch (error) {
        console.error('Error loading courses for streak notifications:', error);
      }
    };

    void subscribeToCourseStreaks();
    return () => {
      active = false;
      subscriptions.forEach(unsubscribe => unsubscribe());
    };
  }, [showStreakMilestone, userProfile?.id]);
}

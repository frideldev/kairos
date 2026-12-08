import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  where
} from 'firebase/firestore';
import { db } from '../config/firebase';
import type { Enrollment } from '../types/enrollment.types';

const membershipCollection = (userId: string) =>
  collection(db, 'course_memberships', userId, 'courses');

export const courseMembershipService = {
  async get(userId: string, courseId: string): Promise<Enrollment | null> {
    const membershipRef = doc(membershipCollection(userId), courseId);
    const snapshot = await getDoc(membershipRef);
    return snapshot.exists()
      ? { ...snapshot.data(), id: snapshot.id } as Enrollment
      : null;
  },

  async getActiveForUser(userId: string): Promise<Enrollment[]> {
    const snapshot = await getDocs(query(
      membershipCollection(userId),
      where('is_active', '==', true)
    ));
    return snapshot.docs.map(enrollment => ({
      ...enrollment.data(),
      id: enrollment.id
    } as Enrollment));
  },

  async getActiveForCourse(courseId: string): Promise<Enrollment[]> {
    const snapshot = await getDocs(query(
      collectionGroup(db, 'courses'),
      where('course_id', '==', courseId),
      where('is_active', '==', true)
    ));
    return snapshot.docs.map(enrollment => ({
      ...enrollment.data(),
      id: enrollment.id
    } as Enrollment));
  },

  async setActive(userId: string, courseId: string, isActive: boolean): Promise<void> {
    const membershipRef = doc(membershipCollection(userId), courseId);
    await runTransaction(db, async transaction => {
      const membership = await transaction.get(membershipRef);
      if (!membership.exists()) {
        if (!isActive) {
          return;
        }
        transaction.set(membershipRef, {
          user_id: userId,
          course_id: courseId,
          is_active: true,
          enrolled_at: serverTimestamp(),
          updated_at: serverTimestamp()
        });
        return;
      }

      if (membership.data().is_active !== isActive) {
        transaction.update(membershipRef, {
          is_active: isActive,
          updated_at: serverTimestamp()
        });
      }
    });
  }
};

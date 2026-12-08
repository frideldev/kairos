import {
  writeBatch,
  doc,
  getDocs,
  getDoc,
  query,
  runTransaction,
  where,
  QueryConstraint
} from 'firebase/firestore';
import { db, serverTimestamp } from '../config/firebase';
import { collection } from 'firebase/firestore';
import type { Enrollment, CreateEnrollmentData } from '../types/enrollment.types';
import { courseMembershipService } from './course-membership.service';

// Collection reference
const enrollmentsCollection = collection(db, 'enrollments');

export const enrollmentService = {
  // Create enrollment
  async enroll(data: CreateEnrollmentData): Promise<string> {
    const membershipRef = doc(
      db,
      'course_memberships',
      data.user_id,
      'courses',
      data.course_id
    );
    const enrollmentRef = doc(enrollmentsCollection);

    return runTransaction(db, async transaction => {
      const membership = await transaction.get(membershipRef);
      if (membership.exists() && membership.data().is_active === true) {
        return membership.id;
      }

      const now = serverTimestamp();
      const enrollmentData = {
        user_id: data.user_id,
        course_id: data.course_id,
        is_active: data.is_active ?? true,
        enrolled_at: membership.data()?.enrolled_at ?? now,
        updated_at: now
      };
      if (membership.exists()) {
        transaction.update(membershipRef, enrollmentData);
      } else {
        transaction.set(membershipRef, enrollmentData);
      }
      transaction.set(enrollmentRef, enrollmentData);
      return membershipRef.id;
    });
  },

  // Check if user is enrolled in course
  async isEnrolled(userId: string, courseId: string): Promise<boolean> {
    const membership = await courseMembershipService.get(userId, courseId);
    if (membership) {
      return membership.is_active;
    }

    const q = query(
      enrollmentsCollection,
      where('user_id', '==', userId),
      where('course_id', '==', courseId),
      where('is_active', '==', true)
    );
    const querySnapshot = await getDocs(q);
    return !querySnapshot.empty;
  },

  // Get enrollment
  async getEnrollment(userId: string, courseId: string): Promise<Enrollment | null> {
    const membership = await courseMembershipService.get(userId, courseId);
    if (membership?.is_active) {
      return membership;
    }

    const q = query(
      enrollmentsCollection,
      where('user_id', '==', userId),
      where('course_id', '==', courseId),
      where('is_active', '==', true)
    );
    const querySnapshot = await getDocs(q);
    if (!querySnapshot.empty) {
      const doc = querySnapshot.docs[0];
      return { id: doc.id, ...doc.data() } as Enrollment;
    }
    return null;
  },

  // Get all enrollments for a user
  async getUserEnrollments(userId: string): Promise<Enrollment[]> {
    const [canonical, legacy] = await Promise.all([
      courseMembershipService.getActiveForUser(userId),
      getDocs(query(
      enrollmentsCollection,
      where('user_id', '==', userId),
      where('is_active', '==', true)
      ))
    ]);
    return this.deduplicate([...canonical, ...legacy.docs.map(enrollment => ({
      id: enrollment.id,
      ...enrollment.data()
    } as Enrollment))]);
  },

  // Get all enrollments for a course
  async getCourseEnrollments(courseId: string): Promise<Enrollment[]> {
    const [canonical, legacySnapshot] = await Promise.all([
      courseMembershipService.getActiveForCourse(courseId),
      getDocs(query(
        enrollmentsCollection,
        where('course_id', '==', courseId),
        where('is_active', '==', true)
      ))
    ]);
    const legacy = legacySnapshot.docs.map(enrollment => ({
      id: enrollment.id,
      ...enrollment.data()
    } as Enrollment));
    return this.deduplicate([...canonical, ...legacy]);
  },

  async getCourseRosterEnrollments(courseId: string): Promise<Enrollment[]> {
    return this.getCourseEnrollments(courseId);
  },

  deduplicate(enrollments: Enrollment[]): Enrollment[] {
    const byUserAndCourse = new Map<string, Enrollment>();
    for (const enrollment of enrollments) {
      const key = `${enrollment.user_id}/${enrollment.course_id}`;
      const existing = byUserAndCourse.get(key);
      const isCanonical = enrollment.id === enrollment.course_id;
      const existingIsCanonical = existing?.id === existing?.course_id;
      if (!existing || (isCanonical && !existingIsCanonical)) {
        byUserAndCourse.set(key, enrollment);
      }
    }
    return [...byUserAndCourse.values()];
  },

  // Count students in a course
  async countStudentsInCourse(courseId: string): Promise<number> {
    const enrollments = await this.getCourseEnrollments(courseId);
    return enrollments.length;
  },

  // Get all courses for a user
  async getUserCourseIds(userId: string): Promise<string[]> {
    const enrollments = await this.getUserEnrollments(userId);
    return enrollments.map(e => e.course_id);
  },

  // Unenroll (soft delete)
  async unenroll(userId: string, courseId: string): Promise<void> {
    const membershipRef = doc(db, 'course_memberships', userId, 'courses', courseId);
    const [membership, enrollments] = await Promise.all([
      getDoc(membershipRef),
      getDocs(query(
      enrollmentsCollection,
      where('user_id', '==', userId),
      where('course_id', '==', courseId),
      where('is_active', '==', true)
      ))
    ]);
    if (!membership.exists() && enrollments.empty) {
      return;
    }

    const batch = writeBatch(db);
    batch.set(membershipRef, {
      user_id: userId,
      course_id: courseId,
      is_active: false,
      enrolled_at: membership.data()?.enrolled_at ?? serverTimestamp(),
      updated_at: serverTimestamp()
    }, { merge: true });
    enrollments.docs.forEach(enrollment => {
      batch.update(enrollment.ref, {
        is_active: false,
        updated_at: serverTimestamp()
      });
    });
    await batch.commit();
  },

  // Bulk enroll students to a course
  async bulkEnroll(userIds: string[], courseId: string): Promise<void> {
    const uniqueUserIds = [...new Set(userIds)];
    for (let offset = 0; offset < uniqueUserIds.length; offset += 200) {
      const userBatch = uniqueUserIds.slice(offset, offset + 200);
      await Promise.all(userBatch.map(userId =>
        this.enroll({ user_id: userId, course_id: courseId })
      ));
    }
  },

  // Get all enrollments with constraints
  async getAll(constraints: QueryConstraint[] = []): Promise<Enrollment[]> {
    const q = query(enrollmentsCollection, ...constraints);
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Enrollment));
  }
};

import type { DocumentData, DocumentReference } from 'firebase-admin/firestore';
import {
  DEFAULT_ATTENDANCE_TIMEZONE,
  getSoftSkillXPDocumentId,
  type StreakData
} from '../../../shared/domain';
import { AppError } from './errors';
import { db } from './firebase-admin';

export const DEFAULT_STREAK_DATA: StreakData = {
  current_streak: 0,
  longest_streak: 0,
  last_streak_date: '',
  streak_shield_count: 0,
  shield_purchases_total: 0,
  shield_used_dates: [],
  milestones_reached: [],
  total_streak_days: 0,
  activity_log: []
};

export function asTimestampMillis(value: unknown): number | null {
  if (!value) return null;
  if (typeof (value as { toMillis?: () => number }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  return null;
}

export async function resolveCourseTimeZone(
  courseData: DocumentData | undefined,
  worldId: unknown
): Promise<string> {
  const courseTz = typeof courseData?.timezone === 'string' ? courseData.timezone.trim() : '';
  if (courseTz) return courseTz;

  if (typeof worldId === 'string' && worldId.trim().length > 0) {
    const worldSnap = await db.collection('worlds').doc(worldId).get();
    const worldTz = typeof worldSnap.data()?.timezone === 'string'
      ? worldSnap.data()?.timezone.trim()
      : '';
    if (worldTz) return worldTz;
  }

  return DEFAULT_ATTENDANCE_TIMEZONE;
}

export async function findSoftSkillXpRef(
  studentId: string,
  courseId: string,
  skillType: string
): Promise<DocumentReference<DocumentData>> {
  const existingSnap = await db
    .collection('soft_skills_xp')
    .where('student_id', '==', studentId)
    .where('course_id', '==', courseId)
    .where('skill_type', '==', skillType)
    .limit(1)
    .get();

  if (!existingSnap.empty) {
    return existingSnap.docs[0].ref;
  }

  return db
    .collection('soft_skills_xp')
    .doc(getSoftSkillXPDocumentId(studentId, courseId, skillType));
}

export async function findActiveCourseTeamId(
  studentId: string,
  courseId: string
): Promise<string | null> {
  const teamSnap = await db
    .collection('course_team_memberships')
    .doc(studentId)
    .collection('course_teams')
    .doc(courseId)
    .get();

  if (teamSnap.exists && teamSnap.data()?.is_active === true) {
    const syndicateId = teamSnap.data()?.syndicate_id;
    return typeof syndicateId === 'string' && syndicateId.length > 0 ? syndicateId : null;
  }

  return null;
}

export async function assertCourseManagementPermission(
  callerUid: string,
  callerRole: string,
  courseId: string,
  fallbackOwnerUid?: unknown
): Promise<DocumentData> {
  const courseSnap = await db.collection('courses').doc(courseId).get();
  if (!courseSnap.exists) {
    throw new AppError('not-found', 'No se encontró el curso asociado');
  }

  const courseData = courseSnap.data() ?? {};
  if (
    callerRole !== 'admin' &&
    courseData.docente_id !== callerUid &&
    fallbackOwnerUid !== callerUid
  ) {
    throw new AppError('permission-denied', 'No tienes permisos para gestionar este curso');
  }

  return courseData;
}

export async function isStudentEnrolledInCourse(
  studentId: string,
  courseId: string
): Promise<boolean> {
  const canonicalSnap = await db
    .collection('course_memberships')
    .doc(studentId)
    .collection('courses')
    .doc(courseId)
    .get();

  if (canonicalSnap.exists) {
    return canonicalSnap.data()?.is_active === true;
  }

  const legacySnap = await db
    .collection('enrollments')
    .where('user_id', '==', studentId)
    .where('course_id', '==', courseId)
    .where('status', '==', 'active')
    .limit(1)
    .get();

  return !legacySnap.empty;
}

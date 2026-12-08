import {
  collection,
  collectionGroup,
  doc,
  getDocs,
  increment,
  query,
  where,
  serverTimestamp,
  type FieldValue,
  type Timestamp,
  type Transaction
} from 'firebase/firestore';
import { db } from '../config/firebase';
import {
  aggregateCourseXPByUser,
  type CourseGamingRewardRecord,
  type CourseProgressRecord,
  type CourseSoftSkillRecord,
  type CourseXPRecord
} from '../utils/course-xp-ranking';

export type CourseXPSource =
  | 'task'
  | 'daily_mission'
  | 'mission_reward'
  | 'manual_mission'
  | 'proactivity'
  | 'configured_value'
  | 'streak_shield'
  | 'gaming_audit'
  | 'asertiva';

export interface CourseXPEntry {
  student_id: string;
  course_id: string;
  delta: number;
  source_type: CourseXPSource;
  source_id: string;
  actor_id: string;
  created_at: FieldValue;
  instance_id?: string;
  participant_id?: string;
  external_event_id?: string;
  activity_id?: string;
  occurred_at?: Timestamp;
  import_batch_id?: string;
}

export function courseXPEntry(
  studentId: string,
  courseId: string,
  delta: number,
  sourceType: Exclude<CourseXPSource, 'asertiva'>,
  sourceId: string,
  actorId: string,
  sourceContext?: Pick<CourseXPEntry, 'instance_id' | 'participant_id'>
): CourseXPEntry {
  return {
    student_id: studentId,
    course_id: courseId,
    delta,
    source_type: sourceType,
    source_id: sourceId,
    actor_id: actorId,
    created_at: serverTimestamp(),
    ...sourceContext
  };
}

export async function getCourseXPByUser(
  courseId: string,
  missionIds: string[]
): Promise<Map<string, number>> {
  const missionChunks: string[][] = [];
  for (let index = 0; index < missionIds.length; index += 30) {
    missionChunks.push(missionIds.slice(index, index + 30));
  }
  const [ledger, rewards, progressSnapshots, softSkillLogs] = await Promise.all([
    getDocs(query(
      collection(db, 'course_xp_ledger'),
      where('course_id', '==', courseId)
    )),
    getDocs(query(
      collectionGroup(db, 'rewards'),
      where('course_id', '==', courseId)
    )),
    Promise.all(missionChunks.map(chunk => getDocs(query(
      collection(db, 'progress'),
      where('mission_id', 'in', chunk)
    )))),
    getDocs(query(
      collection(db, 'soft_skills_log'),
      where('course_id', '==', courseId)
    ))
  ]);
  return aggregateCourseXPByUser(
    ledger.docs.map(entry => ({ ...entry.data() } as CourseXPRecord)),
    progressSnapshots.flatMap(snapshot => snapshot.docs.map(record => ({
      ...record.data(),
      id: record.id
    } as CourseProgressRecord))),
    softSkillLogs.docs.map(log => ({
      ...log.data(),
      id: log.id
    } as CourseSoftSkillRecord)),
    rewards.docs.map(reward => ({ ...reward.data() } as CourseGamingRewardRecord))
  );
}

export function courseXPEntryRef(entryId: string) {
  return doc(db, 'course_xp_ledger', entryId);
}

export interface ConfiguredValueRankingAward {
  userRef: ReturnType<typeof doc>;
  entryRef: ReturnType<typeof courseXPEntryRef>;
  entry: CourseXPEntry;
}

export async function prepareConfiguredValueRankingAward(
  transaction: Transaction,
  studentId: string,
  courseId: string,
  valueId: string,
  delta: number,
  sourceId: string,
  actorId: string,
  entryId = `configured_value_${sourceId}`
): Promise<ConfiguredValueRankingAward | null> {
  if (!Number.isSafeInteger(delta) || delta === 0) {
    throw new Error('El ajuste de XP para el ranking debe ser un entero distinto de cero.');
  }

  const courseRef = doc(db, 'courses', courseId);
  const courseSnapshot = await transaction.get(courseRef);
  if (!courseSnapshot.exists()) {
    throw new Error('No se encontró el curso para registrar XP en el ranking.');
  }
  if (courseSnapshot.data().ranking_value_id !== valueId) return null;
  if (!actorId) {
    throw new Error('Se requiere un usuario autenticado para registrar XP en el ranking.');
  }

  const settingRef = doc(db, 'courses', courseId, 'value_settings', valueId);
  const [settingSnapshot, userSnapshot, entrySnapshot] = await Promise.all([
    transaction.get(settingRef),
    transaction.get(doc(db, 'users', studentId)),
    transaction.get(courseXPEntryRef(entryId))
  ]);
  if (!settingSnapshot.exists() || settingSnapshot.data().is_active !== true) {
    throw new Error('El valor seleccionado para el ranking ya no está activo.');
  }
  if (!userSnapshot.exists()) {
    throw new Error('No se encontró el perfil del estudiante para actualizar el ranking.');
  }
  if (entrySnapshot.exists()) {
    throw new Error('El evento de XP ya fue registrado en el ranking.');
  }

  const entryRef = courseXPEntryRef(entryId);
  return {
    userRef: doc(db, 'users', studentId),
    entryRef,
    entry: courseXPEntry(
      studentId,
      courseId,
      delta,
      'configured_value',
      sourceId,
      actorId
    )
  };
}

export async function prepareConfiguredValueRankingReversal(
  transaction: Transaction,
  studentId: string,
  courseId: string,
  delta: number,
  sourceId: string,
  actorId: string,
  originalEntryId: string,
  reversalEntryId: string
): Promise<ConfiguredValueRankingAward | null> {
  if (!Number.isSafeInteger(delta) || delta >= 0) {
    throw new Error('La reversión de XP debe ser un entero negativo.');
  }
  if (!actorId) {
    throw new Error('Se requiere un usuario autenticado para revertir XP del ranking.');
  }

  const [originalSnapshot, userSnapshot, reversalSnapshot] = await Promise.all([
    transaction.get(courseXPEntryRef(originalEntryId)),
    transaction.get(doc(db, 'users', studentId)),
    transaction.get(courseXPEntryRef(reversalEntryId))
  ]);
  if (!originalSnapshot.exists()) return null;
  const original = originalSnapshot.data();
  if (
    original.source_type !== 'configured_value' ||
    original.student_id !== studentId ||
    original.course_id !== courseId ||
    original.delta !== -delta
  ) {
    throw new Error('El evento original de XP no coincide con la reversión solicitada.');
  }
  if (!userSnapshot.exists()) {
    throw new Error('No se encontró el perfil del estudiante para revertir su ranking.');
  }
  const currentXP = userSnapshot.data().xp_total ?? 0;
  if (typeof currentXP !== 'number' || !Number.isSafeInteger(currentXP) ||
      currentXP + delta < 0) {
    throw new Error(
      'No se puede anular esta asistencia porque el XP global acreditado ya fue utilizado.'
    );
  }
  if (reversalSnapshot.exists()) {
    throw new Error('La reversión de XP ya fue registrada en el ranking.');
  }

  const entryRef = courseXPEntryRef(reversalEntryId);
  return {
    userRef: doc(db, 'users', studentId),
    entryRef,
    entry: courseXPEntry(
      studentId,
      courseId,
      delta,
      'configured_value',
      sourceId,
      actorId
    )
  };
}

export function applyConfiguredValueRankingAward(
  transaction: Transaction,
  award: ConfiguredValueRankingAward | null,
  delta: number
): void {
  if (!award) return;
  transaction.update(award.userRef, {
    xp_total: increment(delta),
    last_course_xp_event_id: award.entryRef.id,
    updated_at: serverTimestamp()
  });
  transaction.set(award.entryRef, award.entry);
}

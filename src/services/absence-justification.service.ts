import {
  collection,
  doc,
  addDoc,
  updateDoc,
  getDocs,
  query,
  where,
  orderBy,
  Timestamp,
} from 'firebase/firestore';
import { FEATURE_FLAGS } from '../config/features';
import { db } from '../config/firebase';
import { streaksCfService } from './streaks-cf.service';
import type {
  AbsenceJustification,
  CreateAbsenceJustification,
} from '../types/absence-justification.types';
import { StreakService } from './streak.service';

const COLL = 'absence_justifications';

export class AbsenceJustificationService {
  /**
   * Crea una nueva justificación de ausencia.
   * Solo docentes/admin pueden llamar esto (verificado por Firestore rules).
   * Si protects_streak es true, marca el día como justified en el activity_log del estudiante.
   */
  static async create(
    data: CreateAbsenceJustification,
    grantedBy: string
  ): Promise<string> {
    if (FEATURE_FLAGS.USE_CF_JUSTIFICATIONS || FEATURE_FLAGS.USE_CF_STREAKS) {
      return streaksCfService.createJustification(data);
    }

    const ref = await addDoc(collection(db, COLL), {
      ...data,
      granted_by: grantedBy,
      status: 'active',
      created_at: Timestamp.now(),
      updated_at: Timestamp.now(),
    });

    if (data.protects_streak) {
      await AbsenceJustificationService._markDayJustified(
        data.student_id,
        data.course_id,
        data.absence_date
      );
    }

    return ref.id;
  }

  /**
   * Revoca una justificación existente.
   * No se elimina, solo cambia status a 'revoked'.
   */
  static async revoke(
    justId: string,
    revokedBy: string,
    revokeReason: string
  ): Promise<void> {
    if (FEATURE_FLAGS.USE_CF_JUSTIFICATIONS || FEATURE_FLAGS.USE_CF_STREAKS) {
      await streaksCfService.revokeJustification(justId, revokeReason);
      return;
    }

    await updateDoc(doc(db, COLL, justId), {
      status: 'revoked',
      revoked_by: revokedBy,
      revoke_reason: revokeReason,
      updated_at: Timestamp.now(),
    });
  }

  /**
   * Obtiene justificaciones de un estudiante, opcionalmente filtradas por curso.
   */
  static async getByStudent(
    studentId: string,
    courseId?: string
  ): Promise<AbsenceJustification[]> {
    const constraints = [
      where('student_id', '==', studentId),
      ...(courseId ? [where('course_id', '==', courseId)] : []),
    ];
    const q = query(collection(db, COLL), ...constraints);
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as AbsenceJustification));
  }

  /**
   * Obtiene todas las justificaciones de un curso (para panel docente).
   */
  static async getByCourse(courseId: string): Promise<AbsenceJustification[]> {
    const q = query(
      collection(db, COLL),
      where('course_id', '==', courseId),
      orderBy('absence_date', 'desc')
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as AbsenceJustification));
  }

  /**
   * Obtiene justificaciones de un estudiante en un curso específico,
   * incluyendo solo las de estado 'active'.
   */
  static async getActiveForStudent(
    studentId: string,
    courseId: string
  ): Promise<AbsenceJustification[]> {
    const q = query(
      collection(db, COLL),
      where('student_id', '==', studentId),
      where('course_id', '==', courseId),
      where('status', '==', 'active')
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as AbsenceJustification));
  }

  /**
   * Marca un día concreto como justified: true en el activity_log del usuario.
   * Si el día no existe en el log, lo inserta como entrada sin triggers.
   */
  private static async _markDayJustified(
    studentId: string,
    courseId: string,
    date: string
  ): Promise<void> {
    await StreakService.markDayJustified(studentId, courseId, date);
  }
}

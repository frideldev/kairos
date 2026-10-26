import {
  collection,
  doc,
  addDoc,
  updateDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import type {
  AbsenceJustification,
  CreateAbsenceJustification,
} from '../types/absence-justification.types';

const COLL = 'absence_justifications';
const USERS = 'users';
const ACTIVITY_LOG_MAX = 60;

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
    date: string
  ): Promise<void> {
    const userRef = doc(db, USERS, studentId);
    const snap = await getDoc(userRef);
    if (!snap.exists()) return;

    const userData = snap.data();
    const log: Array<{
      date: string;
      triggers: string[];
      justified: boolean;
      shield_used: boolean;
    }> = [...(userData.streak_data?.activity_log ?? [])];

    const idx = log.findIndex(e => e.date === date);
    if (idx >= 0) {
      log[idx] = { ...log[idx], justified: true };
    } else {
      log.push({ date, triggers: [], justified: true, shield_used: false });
    }

    const sorted = log
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, ACTIVITY_LOG_MAX);

    await updateDoc(userRef, {
      'streak_data.activity_log': sorted,
      updated_at: Timestamp.now(),
    });
  }
}

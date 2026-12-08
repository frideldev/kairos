import { 
  collection, 
  doc,
  deleteField,
  getDoc,
  getDocs, 
  query, 
  where, 
  orderBy,
  runTransaction,
  Timestamp,
  documentId
} from 'firebase/firestore';
import { db } from '../config/firebase';
import {
  applyConfiguredValueRankingAward,
  prepareConfiguredValueRankingAward,
  prepareConfiguredValueRankingReversal
} from './course-xp.service';
import type {
  AttendanceAdjustmentAction,
  AttendanceRecord,
  AttendanceWithStudent
} from '../types/class-session.types';
import { FEATURE_FLAGS } from '../config/features';
import { attendanceCfService } from './attendance-cf.service';
import { ClassSessionService } from './class-session.service';
import { SoftSkillService } from '../services/soft-skill.service';
import { StreakService } from '../services/streak.service';
import type { User } from '../types/user.types';

/**
 * Servicio para gestionar registros de asistencia
 */
export class AttendanceService {
  private static COLLECTION = 'attendance_records';

  /**
   * Registrar asistencia mediante escaneo de QR
   * Incluye validación de duplicados y actualización atómica de XP
   */
  static async recordAttendance(
    qrToken: string,
    studentId: string
  ): Promise<{
    success: boolean;
    is_punctual: boolean;
    xp_earned: number;
    message: string;
    attendance?: AttendanceRecord;
    debugInfo?: Record<string, unknown> | null;
  }> {
    try {
      if (FEATURE_FLAGS.USE_CF_ATTENDANCE) {
        return await attendanceCfService.recordAttendance({ qrToken });
      }

      // Validar QR y obtener sesión
      const validation = await ClassSessionService.validateQRToken(qrToken, studentId);
      
      if (!validation.success) {
        return {
          success: false,
          is_punctual: false,
          xp_earned: 0,
          message: validation.message
        };
      }

      // Obtener la sesión completa
      const sessionId = validation.session_info?.session_id;
      const session = sessionId
        ? await ClassSessionService.getSessionById(sessionId)
        : null;
      if (!session) {
        return {
          success: false,
          is_punctual: false,
          xp_earned: 0,
          message: 'Sesión no encontrada'
        };
      }

      // Verificar si el estudiante ya escaneó para esta sesión
      // (consulta para compatibilidad con registros anteriores de ID aleatorio)
      const existingAttendance = await this.getAttendanceBySessionAndStudent(
        session.id,
        studentId
      );

      if (existingAttendance && existingAttendance.status !== 'voided') {
        return {
          success: false,
          is_punctual: existingAttendance.is_punctual,
          xp_earned: 0,
          message: 'Ya registraste tu asistencia para esta clase'
        };
      }

      // Crear registro con ID determinístico (sessionId_studentId) para prevenir
      // duplicados por condición de carrera en escaneos simultáneos
      const attendanceDocId = `${session.id}_${studentId}`;
      const attendanceRef = doc(db, this.COLLECTION, attendanceDocId);

      const attendanceData: Omit<AttendanceRecord, 'id'> = {
        session_id: session.id,
        student_id: studentId,
        course_id: session.course_id,
        world_id: session.world_id,
        scanned_at: Timestamp.now(),
        is_punctual: validation.is_punctual,
        xp_earned: validation.xp_earned,
        status: 'active',
        created_at: Timestamp.now()
      };

      let alreadyRegistered = false;
      await runTransaction(db, async (transaction) => {
        const existingDoc = await transaction.get(attendanceRef);
        if (existingDoc.exists()) {
          if (existingDoc.data().status !== 'voided') {
            alreadyRegistered = true;
            return;
          }
          transaction.update(attendanceRef, {
            scanned_at: attendanceData.scanned_at,
            is_punctual: attendanceData.is_punctual,
            xp_earned: attendanceData.xp_earned,
            status: 'active',
            created_at: attendanceData.created_at,
            last_adjustment_id: deleteField(),
            last_adjustment_reason: deleteField(),
            last_adjusted_by: deleteField()
          });
          return;
        }
        transaction.set(attendanceRef, attendanceData);
      });

      if (alreadyRegistered) {
        return {
          success: false,
          is_punctual: false,
          xp_earned: 0,
          message: 'Ya registraste tu asistencia para esta clase'
        };
      }

      const attendance: AttendanceRecord = {
        id: attendanceDocId,
        ...attendanceData
      };

      // Actualizar XP de puntualidad del estudiante (efecto secundario, no bloquea el éxito)
      try {
        if (validation.xp_earned > 0) {
          await SoftSkillService.updatePuntualidadXP(
            studentId,
            session.course_id,
            session.world_id,
            session.id,
            validation.is_punctual,
            session.stage_id ?? undefined,
            attendanceDocId
          );
        } else {
          await SoftSkillService.updatePuntualidadStats(
            studentId,
            session.course_id,
            session.world_id,
            session.stage_id ?? undefined // 🆕 Sprint 2
          );
        }
      } catch (xpError) {
        console.error('Error actualizando XP (no crítico, asistencia ya guardada):', xpError);
      }

      // Actualizar contadores de la sesión (efecto secundario, no bloquea el éxito)
      try {
        if (validation.is_punctual) {
          await ClassSessionService.incrementPunctualCount(session.id);
        } else {
          await ClassSessionService.incrementLateCount(session.id);
        }
      } catch (counterError) {
        console.error('Error actualizando contadores (no crítico, asistencia ya guardada):', counterError);
      }

      // Registrar actividad en la racha del estudiante + milestones de responsabilidad
      try {
        const { newMilestones } = await StreakService.registerActivity('qr', studentId, session.course_id);
        for (const milestone of newMilestones) {
          await SoftSkillService.awardStreakMilestoneXP(
            studentId, session.course_id, session.world_id, milestone
          );
        }
      } catch (streakError) {
        console.error('Error registrando racha (no crítico):', streakError);
      }

      return {
        success: true,
        is_punctual: validation.is_punctual,
        xp_earned: validation.xp_earned,
        message: validation.message,
        attendance,
        // 🐛 Pasar debug info
        debugInfo: validation.debugInfo
      };
    } catch (error) {
      console.error('Error recording attendance:', error);
      return {
        success: false,
        is_punctual: false,
        xp_earned: 0,
        message: 'Error al registrar asistencia. Intenta nuevamente.'
      };
    }
  }

  static async recordAttendanceByCode(
    sessionCode: string,
    studentId: string
  ): Promise<{
    success: boolean;
    is_punctual: boolean;
    xp_earned: number;
    message: string;
    attendance?: AttendanceRecord;
    debugInfo?: Record<string, unknown> | null;
  }> {
    if (FEATURE_FLAGS.USE_CF_ATTENDANCE) {
      return attendanceCfService.recordAttendance({ sessionCode });
    }

    const session = await ClassSessionService.getSessionByCode(sessionCode, studentId);
    if (!session) {
      return {
        success: false,
        is_punctual: false,
        xp_earned: 0,
        message: 'Código inválido o la sesión no está activa. Verifica con tu docente.'
      };
    }
    return this.recordAttendance(session.qr_token, studentId);
  }

  /**
   * Obtener asistencia de un estudiante en una sesión específica
   */
  static async getAttendanceBySessionAndStudent(
    sessionId: string,
    studentId: string
  ): Promise<AttendanceRecord | null> {
    try {
      const q = query(
        collection(db, this.COLLECTION),
        where('session_id', '==', sessionId),
        where('student_id', '==', studentId)
      );

      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        return null;
      }

      const doc = querySnapshot.docs.find(item => item.data().status !== 'voided') ??
        querySnapshot.docs[0];
      return {
        id: doc.id,
        ...doc.data()
      } as AttendanceRecord;
    } catch (error) {
      console.error('Error getting attendance:', error);
      throw new Error('No se pudo verificar si ya registraste la asistencia');
    }
  }

  /**
   * Obtener todas las asistencias de un estudiante en un curso
   */
  static async getAttendancesByStudent(
    studentId: string,
    courseId: string
  ): Promise<AttendanceRecord[]> {
    try {
      const q = query(
        collection(db, this.COLLECTION),
        where('student_id', '==', studentId),
        where('course_id', '==', courseId),
        orderBy('scanned_at', 'desc')
      );

      const querySnapshot = await getDocs(q);

      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as AttendanceRecord)).filter(record => record.status !== 'voided');
    } catch (error) {
      console.error('Error getting student attendances:', error);
      throw new Error('No se pudieron obtener las asistencias');
    }
  }

  /**
   * Obtener todas las asistencias de una sesión
   */
  static async getAttendancesBySession(sessionId: string): Promise<AttendanceRecord[]> {
    try {
      const q = query(
        collection(db, this.COLLECTION),
        where('session_id', '==', sessionId),
        orderBy('scanned_at', 'asc')
      );

      const querySnapshot = await getDocs(q);

      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as AttendanceRecord[];
    } catch (error) {
      console.error('Error getting session attendances:', error);
      throw new Error('No se pudieron obtener las asistencias de la sesión');
    }
  }

  /**
   * 🆕 Obtener asistencias de una sesión CON información de los estudiantes
   */
  static async getAttendancesWithStudentInfo(sessionId: string): Promise<AttendanceWithStudent[]> {
    try {
      // Obtener todas las asistencias
      const attendances = await this.getAttendancesBySession(sessionId);
      
      if (attendances.length === 0) {
        return [];
      }

      // Obtener IDs únicos de estudiantes
      const studentIds = [...new Set(attendances.map(a => a.student_id))];
      
      // Firestore tiene límite de 10 IDs en query "in", dividir en chunks si es necesario
      const studentsMap = new Map<string, User>();
      
      for (let i = 0; i < studentIds.length; i += 10) {
        const chunk = studentIds.slice(i, i + 10);
        
        const usersQuery = query(
          collection(db, 'users'),
          where(documentId(), 'in', chunk)
        );
        
        const usersSnap = await getDocs(usersQuery);
        usersSnap.docs.forEach(doc => {
          studentsMap.set(doc.id, doc.data() as User);
        });
      }
      
      // Combinar asistencias con datos de estudiantes
      return attendances.map(attendance => {
        const student = studentsMap.get(attendance.student_id);
        
        return {
          ...attendance,
          student_name: student?.name || 'Estudiante Desconocido',
          student_email: student?.email,
          student_avatar: undefined // User no tiene avatar_url por ahora
        } as AttendanceWithStudent;
      });
    } catch (error) {
      console.error('Error getting attendances with student info:', error);
      throw new Error('No se pudieron obtener las asistencias con información de estudiantes');
    }
  }

  /**
   * Obtener estadísticas de asistencia de un estudiante
   */
  static async getAttendanceStats(
    studentId: string,
    courseId: string
  ): Promise<{
    total_sessions: number;
    punctual_count: number;
    late_count: number;
    punctuality_rate: number;
    total_xp: number;
  }> {
    try {
      const attendances = await this.getAttendancesByStudent(studentId, courseId);

      const punctualCount = attendances.filter(a => a.is_punctual).length;
      const lateCount = attendances.filter(a => !a.is_punctual).length;
      const totalSessions = attendances.length;
      const punctualityRate = totalSessions > 0 
        ? Math.round((punctualCount / totalSessions) * 100) 
        : 0;
      const totalXp = attendances.reduce((sum, a) => sum + a.xp_earned, 0);

      return {
        total_sessions: totalSessions,
        punctual_count: punctualCount,
        late_count: lateCount,
        punctuality_rate: punctualityRate,
        total_xp: totalXp
      };
    } catch (error) {
      console.error('Error getting attendance stats:', error);
      return {
        total_sessions: 0,
        punctual_count: 0,
        late_count: 0,
        punctuality_rate: 0,
        total_xp: 0
      };
    }
  }

  /**
   * Verificar si un estudiante puede escanear un QR
   * (Validación antes de procesar)
   */
  static async canScanQR(
    qrToken: string,
    studentId: string
  ): Promise<{ can_scan: boolean; reason: string }> {
    try {
      // Obtener sesión
      const session = await ClassSessionService.getSessionByToken(qrToken, studentId);

      if (!session) {
        return {
          can_scan: false,
          reason: 'Código QR inválido o sesión no activa'
        };
      }

      // Verificar si ya escaneó
      const existingAttendance = await this.getAttendanceBySessionAndStudent(
        session.id,
        studentId
      );

      if (existingAttendance && existingAttendance.status !== 'voided') {
        return {
          can_scan: false,
          reason: 'Ya registraste tu asistencia'
        };
      }

      return {
        can_scan: true,
        reason: 'Puedes escanear el código'
      };
    } catch (error) {
      console.error('Error checking scan permission:', error);
      return {
        can_scan: false,
        reason: 'Error al verificar permisos'
      };
    }
  }

  static async adjustAttendance(
    attendanceId: string,
    action: AttendanceAdjustmentAction,
    actorId: string,
    reason: string
  ): Promise<void> {
    const normalizedReason = reason.trim();
    if (normalizedReason.length < 3 || normalizedReason.length > 500) {
      throw new Error('El motivo debe tener entre 3 y 500 caracteres');
    }

    if (FEATURE_FLAGS.USE_CF_ATTENDANCE) {
      await attendanceCfService.adjustAttendance(attendanceId, action, normalizedReason);
      return;
    }

    const attendanceRef = doc(db, this.COLLECTION, attendanceId);
    const initialAttendanceSnapshot = await getDoc(attendanceRef);
    if (!initialAttendanceSnapshot.exists()) {
      throw new Error('El registro de asistencia ya no existe');
    }

    const initialAttendance = {
      id: initialAttendanceSnapshot.id,
      ...initialAttendanceSnapshot.data()
    } as AttendanceRecord;
    if (initialAttendance.status === 'voided') {
      throw new Error('Esta asistencia ya fue anulada');
    }
    if (action === 'correct_punctuality' &&
      initialAttendance.is_punctual &&
      initialAttendance.xp_earned >= 5) {
      throw new Error('Esta asistencia ya tiene los 5 XP de puntualidad');
    }

    const sessionRef = doc(db, 'class_sessions', initialAttendance.session_id);
    const [sessionSnapshot, studentAttendances, xpRecords] = await Promise.all([
      getDoc(sessionRef),
      this.getAttendancesByStudent(initialAttendance.student_id, initialAttendance.course_id),
      getDocs(query(
        collection(db, 'soft_skills_xp'),
        where('student_id', '==', initialAttendance.student_id),
        where('course_id', '==', initialAttendance.course_id),
        where('skill_type', '==', 'puntualidad')
      ))
    ]);

    if (!sessionSnapshot.exists() ||
      sessionSnapshot.data().course_id !== initialAttendance.course_id) {
      throw new Error('La sesión asociada a esta asistencia no es válida');
    }

    const sessionData = sessionSnapshot.data();
    const xpRecordSnapshot = xpRecords.docs[0] ?? null;
    const xpRef = xpRecordSnapshot
      ? doc(db, 'soft_skills_xp', xpRecordSnapshot.id)
      : doc(collection(db, 'soft_skills_xp'));
    const historyAfterAdjustment = studentAttendances
      .filter(record => record.id !== attendanceId)
      .concat(action === 'correct_punctuality'
        ? [{
            ...initialAttendance,
            is_punctual: true,
            xp_earned: 5,
            status: 'active' as const
          }]
        : []);
    let currentStreak = 0;
    [...historyAfterAdjustment]
      .sort((a, b) => a.scanned_at.toMillis() - b.scanned_at.toMillis())
      .forEach(record => {
        currentStreak = record.is_punctual ? currentStreak + 1 : 0;
      });

    const adjustmentRef = doc(collection(db, 'attendance_adjustments'));
    const logRef = doc(collection(db, 'soft_skills_log'));
    const previousXP = Math.max(0, initialAttendance.xp_earned);
    const nextXP = action === 'void' ? 0 : 5;
    const xpDelta = nextXP - previousXP;
    const previousStatus = initialAttendance.status ?? 'active';
    const nextStatus = action === 'void' ? 'voided' : 'active';
    const nextIsPunctual = action === 'void'
      ? initialAttendance.is_punctual
      : true;

    await runTransaction(db, async transaction => {
      const [attendanceSnapshot, currentSessionSnapshot, currentXPSnapshot] =
        await Promise.all([
          transaction.get(attendanceRef),
          transaction.get(sessionRef),
          transaction.get(xpRef)
        ]);

      if (!attendanceSnapshot.exists() || !currentSessionSnapshot.exists()) {
        throw new Error('La asistencia o la sesión ya no existe');
      }

      const attendance = attendanceSnapshot.data() as Omit<AttendanceRecord, 'id'>;
      const currentSession = currentSessionSnapshot.data();
      if (attendance.status === 'voided') {
        throw new Error('Esta asistencia ya fue anulada');
      }
      if ((attendance.status ?? 'active') !== previousStatus ||
        attendance.is_punctual !== initialAttendance.is_punctual ||
        attendance.xp_earned !== initialAttendance.xp_earned) {
        throw new Error('La asistencia cambió mientras se procesaba el ajuste. Recarga e intenta de nuevo.');
      }
      if (currentSession.course_id !== attendance.course_id ||
        attendance.session_id !== initialAttendance.session_id ||
        attendance.student_id !== initialAttendance.student_id) {
        throw new Error('La asistencia cambió mientras se procesaba el ajuste');
      }
      if (action === 'correct_punctuality' &&
        attendance.is_punctual &&
        attendance.xp_earned >= 5) {
        throw new Error('Esta asistencia ya tiene los 5 XP de puntualidad');
      }

      const xpData = currentXPSnapshot.exists()
        ? currentXPSnapshot.data()
        : {};
      const metadata = xpData.metadata && typeof xpData.metadata === 'object'
        ? xpData.metadata as Record<string, unknown>
        : {};
      const punctualDelta = action === 'void'
        ? (attendance.is_punctual ? -1 : 0)
        : (attendance.is_punctual ? 0 : 1);
      const lateDelta = action === 'void'
        ? (attendance.is_punctual ? 0 : -1)
        : (attendance.is_punctual ? 0 : -1);
      const sessionsDelta = action === 'void' ? -1 : 0;
      const punctualCount = currentXPSnapshot.exists()
        ? Math.max(0, Number(metadata.punctual_count ?? 0) + punctualDelta)
        : historyAfterAdjustment.filter(record => record.is_punctual).length;
      const lateCount = currentXPSnapshot.exists()
        ? Math.max(0, Number(metadata.late_count ?? 0) + lateDelta)
        : historyAfterAdjustment.filter(record => !record.is_punctual).length;
      const totalSessions = currentXPSnapshot.exists()
        ? Math.max(0, Number(metadata.total_sessions ?? 0) + sessionsDelta)
        : historyAfterAdjustment.length;
      const punctualityRate = totalSessions > 0
        ? Math.round((punctualCount / totalSessions) * 100)
        : 0;
      const previousTotalXP = currentXPSnapshot.exists()
        ? Math.max(0, Number(xpData.total_xp ?? 0))
        : 0;
      const newTotalXP = currentXPSnapshot.exists()
        ? Math.max(0, previousTotalXP + xpDelta)
        : Math.max(0, xpDelta);
      const stageSessions = {
        ...(metadata.stage_sessions && typeof metadata.stage_sessions === 'object'
          ? metadata.stage_sessions as Record<string, number>
          : {})
      };
      if (action === 'void' && sessionData.stage_id) {
        stageSessions[sessionData.stage_id] = Math.max(
          0,
          Number(stageSessions[sessionData.stage_id] ?? 0) - 1
        );
      }
      const nextMetadata = {
        ...metadata,
        total_sessions: totalSessions,
        punctual_count: punctualCount,
        late_count: lateCount,
        punctuality_rate: punctualityRate,
        current_streak: currentStreak,
        stage_sessions: stageSessions
      };
      const timestamp = Timestamp.now();
      const adjustmentXPDelta = newTotalXP - previousTotalXP;
      const adjustmentData = {
        attendance_id: attendanceId,
        session_id: attendance.session_id,
        student_id: attendance.student_id,
        course_id: attendance.course_id,
        world_id: attendance.world_id || currentSession.world_id,
        xp_record_id: xpRef.id,
        action,
        reason: normalizedReason,
        actor_uid: actorId,
        previous_status: previousStatus,
        previous_is_punctual: attendance.is_punctual,
        previous_xp_earned: previousXP,
        previous_total_xp: previousTotalXP,
        new_status: nextStatus,
        new_is_punctual: nextIsPunctual,
        new_xp_earned: nextXP,
        new_total_xp: newTotalXP,
        xp_delta: adjustmentXPDelta,
        ...(adjustmentXPDelta !== 0 ? { log_id: logRef.id } : {}),
        created_at: timestamp
      };

      const rankingAward = adjustmentXPDelta > 0
        ? await prepareConfiguredValueRankingAward(
          transaction,
          attendance.student_id,
          attendance.course_id,
          'puntualidad',
          adjustmentXPDelta,
          logRef.id,
          actorId
        )
        : adjustmentXPDelta < 0
          ? await prepareConfiguredValueRankingReversal(
            transaction,
            attendance.student_id,
            attendance.course_id,
            adjustmentXPDelta,
            logRef.id,
            actorId,
            `configured_value_auto_puntualidad_${attendanceId}`,
            `configured_value_adjustment_${adjustmentRef.id}`
          )
          : null;

      transaction.update(attendanceRef, {
        status: nextStatus,
        is_punctual: nextIsPunctual,
        xp_earned: nextXP,
        last_adjustment_id: adjustmentRef.id,
        last_adjustment_reason: normalizedReason,
        last_adjusted_by: actorId
      });

      const sessionPunctualDelta = action === 'void'
        ? (attendance.is_punctual ? -1 : 0)
        : (attendance.is_punctual ? 0 : 1);
      const sessionLateDelta = action === 'void'
        ? (attendance.is_punctual ? 0 : -1)
        : (attendance.is_punctual ? 0 : -1);
      transaction.update(sessionRef, {
        punctual_count: Math.max(0, Number(currentSession.punctual_count ?? 0) + sessionPunctualDelta),
        late_count: Math.max(0, Number(currentSession.late_count ?? 0) + sessionLateDelta),
        absent_count: Math.max(
          0,
          Number(currentSession.absent_count ?? 0) + (action === 'void' ? 1 : 0)
        )
      });

      if (currentXPSnapshot.exists()) {
        transaction.update(xpRef, {
          total_xp: newTotalXP,
          metadata: nextMetadata,
          last_attendance_adjustment_id: adjustmentRef.id,
          updated_at: timestamp
        });
      } else {
        transaction.set(xpRef, {
          student_id: attendance.student_id,
          course_id: attendance.course_id,
          world_id: attendance.world_id || currentSession.world_id,
          xp_record_id: xpRef.id,
          skill_type: 'puntualidad',
          total_xp: newTotalXP,
          metadata: nextMetadata,
          last_attendance_adjustment_id: adjustmentRef.id,
          created_at: timestamp,
          updated_at: timestamp
        });
      }

      transaction.set(adjustmentRef, adjustmentData);

      if (adjustmentData.xp_delta !== 0) {
        transaction.set(logRef, {
          student_id: attendance.student_id,
          course_id: attendance.course_id,
          world_id: attendance.world_id || currentSession.world_id,
          skill_type: 'puntualidad',
          skill_name_snapshot: 'Puntualidad (ajuste)',
          xp_record_id: xpRef.id,
          xp_earned: adjustmentData.xp_delta,
          granted_by: actorId,
          granted_at: timestamp,
          context: {
            session_id: attendance.session_id,
            attendance_adjustment_id: adjustmentRef.id,
            is_punctual: nextIsPunctual,
            comment: normalizedReason
          },
          created_at: timestamp
        });
        applyConfiguredValueRankingAward(
          transaction,
          rankingAward,
          adjustmentData.xp_delta
        );
      }
    });
  }
}

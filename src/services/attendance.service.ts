import { 
  collection, 
  doc,
  getDocs, 
  query, 
  where, 
  orderBy,
  runTransaction,
  Timestamp,
  documentId
} from 'firebase/firestore';
import { db } from '../config/firebase';
import type { AttendanceRecord, AttendanceWithStudent } from '../types/class-session.types';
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
    debugInfo?: any; // 🐛 Info de debug
  }> {
    try {
      // Validar QR y obtener sesión
      const validation = await ClassSessionService.validateQRToken(qrToken);
      
      if (!validation.success) {
        return {
          success: false,
          is_punctual: false,
          xp_earned: 0,
          message: validation.message
        };
      }

      // Obtener la sesión completa
      const session = await ClassSessionService.getSessionByToken(qrToken);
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

      if (existingAttendance) {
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
        created_at: Timestamp.now()
      };

      let alreadyRegistered = false;
      await runTransaction(db, async (transaction) => {
        const existingDoc = await transaction.get(attendanceRef);
        if (existingDoc.exists()) {
          alreadyRegistered = true;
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
            session.stage_id ?? undefined // 🆕 Sprint 2: almacena conteo por etapa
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
        debugInfo: (validation as any).debugInfo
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

      const doc = querySnapshot.docs[0];
      return {
        id: doc.id,
        ...doc.data()
      } as AttendanceRecord;
    } catch (error) {
      console.error('Error getting attendance:', error);
      return null;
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
      })) as AttendanceRecord[];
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
      const session = await ClassSessionService.getSessionByToken(qrToken);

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

      if (existingAttendance) {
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
}

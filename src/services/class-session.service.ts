import { 
  collection, 
  doc, 
  addDoc, 
  getDoc, 
  getDocs, 
  updateDoc, 
  deleteDoc,
  query, 
  where, 
  orderBy,
  Timestamp,
  runTransaction,
  onSnapshot
} from 'firebase/firestore';
import { db } from '../config/firebase';
import type { ClassSession, ScanQRResponse } from '../types/class-session.types';
import { FEATURE_FLAGS } from '../config/features';
import { attendanceCfService } from './attendance-cf.service';
import { enrollmentService } from './enrollment.service';
import { nanoid } from 'nanoid';
import QRCode from 'qrcode';

/**
 * Servicio para gestionar sesiones de clase con códigos QR
 */
export class ClassSessionService {
  private static COLLECTION = 'class_sessions';

  /**
   * Crear una nueva sesión de clase con QR
   */
  static async createSession(
    courseId: string,
    docenteId: string,
    worldId: string,
    sessionData: {
      session_number: number;
      title: string;
      description?: string;
      qr_valid_duration: number; // 5-10 minutos (backward compatibility)
      total_students: number;
      scheduled_start_time?: Timestamp; // 🆕 Hora programada de inicio
      punctuality_deadline?: Timestamp; // 🆕 Deadline absoluta para puntualidad
      session_duration?: number; // 🆕 Duración total en minutos
      stage_id?: string | null; // 🆕 Etapa asociada
    }
  ): Promise<{ session: ClassSession; qr_code: string }> {
    try {
      if (FEATURE_FLAGS.USE_CF_ATTENDANCE) {
        const session = await attendanceCfService.createSession(courseId, sessionData);
        const qrCodeDataURL = await QRCode.toDataURL(session.qr_token, {
          width: 400,
          margin: 2,
          color: {
            dark: '#000000',
            light: '#FFFFFF'
          }
        });
        return { session, qr_code: qrCodeDataURL };
      }

      // Generar token único para el QR
      const qrToken = nanoid(16);

      // Código corto legible de 6 dígitos para ingreso manual
      const sessionCode = String(Math.floor(100000 + Math.random() * 900000));

      const newSession: Omit<ClassSession, 'id'> = {
        course_id: courseId,
        docente_id: docenteId,
        world_id: worldId,
        session_number: sessionData.session_number,
        title: sessionData.title,
        description: sessionData.description,
        qr_token: qrToken,
        session_code: sessionCode,
        qr_valid_duration: sessionData.qr_valid_duration,
        scheduled_start_time: sessionData.scheduled_start_time,
        punctuality_deadline: sessionData.punctuality_deadline,
        session_duration: sessionData.session_duration,
        stage_id: sessionData.stage_id ?? null,
        created_at: Timestamp.now(),
        // Auto-start: la sesión queda activa inmediatamente al crearse
        started_at: Timestamp.now(),
        ended_at: null,
        status: 'active',
        total_students: sessionData.total_students,
        punctual_count: 0,
        late_count: 0,
        absent_count: sessionData.total_students
      };

      const docRef = await addDoc(collection(db, this.COLLECTION), newSession);

      // Generar código QR con el token
      const qrCodeDataURL = await QRCode.toDataURL(qrToken, {
        width: 400,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        }
      });

      const session: ClassSession = {
        ...newSession,
        id: docRef.id
      };

      return { session, qr_code: qrCodeDataURL };
    } catch (error) {
      console.error('Error creating class session:', error);
      throw new Error('No se pudo crear la sesión de clase');
    }
  }

  /**
   * Iniciar una sesión (activarla para escaneo de QR)
   */
  static async startSession(sessionId: string): Promise<void> {
    try {
      const sessionRef = doc(db, this.COLLECTION, sessionId);
      await updateDoc(sessionRef, {
        status: 'active',
        started_at: Timestamp.now()
      });
    } catch (error) {
      console.error('Error starting session:', error);
      throw new Error('No se pudo iniciar la sesión');
    }
  }

  /**
   * Finalizar una sesión
   */
  static async endSession(sessionId: string): Promise<void> {
    try {
      const sessionRef = doc(db, this.COLLECTION, sessionId);
      const sessionSnap = await getDoc(sessionRef);

      if (!sessionSnap.exists()) {
        throw new Error('Sesión no encontrada');
      }

      const session = sessionSnap.data() as ClassSession;

      // Calcular estudiantes ausentes
      const attendedCount = session.punctual_count + session.late_count;
      const absentCount = session.total_students - attendedCount;

      await updateDoc(sessionRef, {
        status: 'ended',
        ended_at: Timestamp.now(),
        absent_count: absentCount
      });
    } catch (error) {
      console.error('Error ending session:', error);
      throw new Error('No se pudo finalizar la sesión');
    }
  }

  /**
   * Obtener sesión por ID
   */
  static async getSessionById(sessionId: string): Promise<ClassSession | null> {
    try {
      const sessionRef = doc(db, this.COLLECTION, sessionId);
      const sessionSnap = await getDoc(sessionRef);

      if (!sessionSnap.exists()) {
        return null;
      }

      return {
        id: sessionSnap.id,
        ...sessionSnap.data()
      } as ClassSession;
    } catch (error) {
      console.error('Error getting session:', error);
      throw new Error('No se pudo obtener la sesión');
    }
  }

  /**
   * Obtener sesión por token de QR
   */
  static async getSessionByToken(qrToken: string, studentId: string): Promise<ClassSession | null> {
    try {
      return await this.findActiveSessionForStudent('qr_token', qrToken, studentId);
    } catch (error) {
      console.error('Error getting session by token:', error);
      throw new Error('No se pudo validar el código QR');
    }
  }

  private static async findActiveSessionForStudent(
    field: 'qr_token' | 'session_code',
    value: string,
    studentId: string
  ): Promise<ClassSession | null> {
    const enrollments = await enrollmentService.getUserEnrollments(studentId);
    const courseIds = [...new Set(enrollments.map(enrollment => enrollment.course_id))];

    const snapshots = await Promise.all(courseIds.map(courseId => getDocs(query(
      collection(db, this.COLLECTION),
      where('course_id', '==', courseId),
      where(field, '==', value),
      where('status', '==', 'active')
    ))));

    for (const snapshot of snapshots) {
      if (!snapshot.empty) {
        const sessionDoc = snapshot.docs[0];
        return {
          id: sessionDoc.id,
          ...sessionDoc.data()
        } as ClassSession;
      }
    }

    return null;
  }

  /**
   * Obtener todas las sesiones de un curso
   */
  static async getSessionsByCourse(courseId: string): Promise<ClassSession[]> {
    try {
      const q = query(
        collection(db, this.COLLECTION),
        where('course_id', '==', courseId),
        orderBy('session_number', 'desc')
      );

      const querySnapshot = await getDocs(q);

      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as ClassSession[];
    } catch (error) {
      console.error('Error getting sessions by course:', error);
      throw new Error('No se pudieron obtener las sesiones del curso');
    }
  }

  /**
   * Suscribirse a cambios en tiempo real de sesiones de un curso
   * @param courseId ID del curso
   * @param callback Función que se ejecuta cada vez que hay cambios
   * @returns Función para cancelar la suscripción
   */
  static subscribeToSessionsByCourse(
    courseId: string,
    callback: (sessions: ClassSession[]) => void
  ): () => void {
    const q = query(
      collection(db, this.COLLECTION),
      where('course_id', '==', courseId),
      orderBy('session_number', 'desc')
    );

    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const sessions = querySnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as ClassSession[];
        callback(sessions);
      },
      (error) => {
        console.error('Error in sessions subscription:', error);
      }
    );

    return unsubscribe;
  }

  /**
   * Obtener sesiones activas de un docente
   */
  static async getActiveSessionsByDocente(docenteId: string): Promise<ClassSession[]> {
    try {
      const q = query(
        collection(db, this.COLLECTION),
        where('docente_id', '==', docenteId),
        where('status', '==', 'active'),
        orderBy('started_at', 'desc')
      );

      const querySnapshot = await getDocs(q);

      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as ClassSession[];
    } catch (error) {
      console.error('Error getting active sessions:', error);
      throw new Error('No se pudieron obtener las sesiones activas');
    }
  }

  /**
   * Validar si un QR es válido para escanear
   * Soporta sistema nuevo (deadline absoluta) y viejo (duración relativa)
   */
  static async validateQRToken(qrToken: string, studentId: string): Promise<ScanQRResponse> {
    try {
      const session = await this.getSessionByToken(qrToken, studentId);

      if (!session) {
        return {
          success: false,
          is_punctual: false,
          xp_earned: 0,
          message: 'Código QR inválido o sesión no activa'
        };
      }

      // Verificar que la sesión esté activa
      if (session.status !== 'active' || !session.started_at) {
        return {
          success: false,
          is_punctual: false,
          xp_earned: 0,
          message: 'Esta sesión aún no ha iniciado o ya finalizó'
        };
      }

      const now = Timestamp.now();
      let isPunctual = false;
      let message = '';

      // 🆕 SISTEMA NUEVO: Usar deadline absoluta si está disponible
      if (session.punctuality_deadline) {
        const nowMillis = now.toMillis();
        const deadlineMillis = session.punctuality_deadline.toMillis();
        
        isPunctual = nowMillis <= deadlineMillis;
        
        const deadlineTime = session.punctuality_deadline.toDate().toLocaleTimeString('es-BO', {
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'America/La_Paz'
        });
        
        message = isPunctual 
          ? `¡Felicidades! Llegaste puntual antes de las ${deadlineTime} (+5 XP)` 
          : `Llegaste después de las ${deadlineTime}. Asistencia registrada sin XP de puntualidad (0 XP)`;
      } 
      // 🔄 SISTEMA VIEJO: Backward compatibility (duración relativa)
      else {
        const startTime = session.started_at.toMillis();
        const currentTime = now.toMillis();
        const elapsedMinutes = (currentTime - startTime) / (1000 * 60);
        
        isPunctual = elapsedMinutes <= session.qr_valid_duration;
        message = isPunctual 
          ? '¡Felicidades! Llegaste puntual (+5 XP)' 
          : 'Llegaste tarde, pero tu asistencia fue registrada (0 XP)';
      }

      const xpEarned = isPunctual ? 5 : 0;

      return {
        success: true,
        is_punctual: isPunctual,
        xp_earned: xpEarned,
        message: message,
        session_info: {
          session_id: session.id,
          title: session.title,
          course_name: '', // Se completará en el servicio de asistencia
          scanned_at: now.toDate()
        },
        // 🐛 Incluir debug info
        debugInfo: session.punctuality_deadline ? {
          nowISO: now.toDate().toISOString(),
          nowLocal: now.toDate().toLocaleString('es-BO'),
          nowMillis: now.toMillis(),
          deadlineISO: session.punctuality_deadline.toDate().toISOString(),
          deadlineLocal: session.punctuality_deadline.toDate().toLocaleString('es-BO'),
          deadlineMillis: session.punctuality_deadline.toMillis(),
          diferenciaMilisegundos: now.toMillis() - session.punctuality_deadline.toMillis(),
          diferenciaSegundos: (now.toMillis() - session.punctuality_deadline.toMillis()) / 1000,
          isPunctual,
          toleranciaMinutos: session.qr_valid_duration
        } : null
      };
    } catch (error) {
      console.error('Error validating QR token:', error);
      return {
        success: false,
        is_punctual: false,
        xp_earned: 0,
        message: 'Error al validar el código QR'
      };
    }
  }

  /**
   * Incrementar contador de estudiantes puntuales
   */
  static async incrementPunctualCount(sessionId: string): Promise<void> {
    try {
      const sessionRef = doc(db, this.COLLECTION, sessionId);
      
      await runTransaction(db, async (transaction) => {
        const sessionDoc = await transaction.get(sessionRef);
        
        if (!sessionDoc.exists()) {
          throw new Error('Sesión no encontrada');
        }

        const currentPunctualCount = sessionDoc.data().punctual_count || 0;
        const currentAbsentCount = sessionDoc.data().absent_count || 0;
        
        transaction.update(sessionRef, {
          punctual_count: currentPunctualCount + 1,
          absent_count: Math.max(0, currentAbsentCount - 1) // Decrementar ausentes
        });
      });
    } catch (error) {
      console.error('Error incrementing punctual count:', error);
      throw new Error('No se pudo actualizar el contador');
    }
  }

  /**
   * Incrementar contador de estudiantes tarde
   */
  static async incrementLateCount(sessionId: string): Promise<void> {
    try {
      const sessionRef = doc(db, this.COLLECTION, sessionId);
      
      await runTransaction(db, async (transaction) => {
        const sessionDoc = await transaction.get(sessionRef);
        
        if (!sessionDoc.exists()) {
          throw new Error('Sesión no encontrada');
        }

        const currentLateCount = sessionDoc.data().late_count || 0;
        const currentAbsentCount = sessionDoc.data().absent_count || 0;
        
        transaction.update(sessionRef, {
          late_count: currentLateCount + 1,
          absent_count: Math.max(0, currentAbsentCount - 1) // Decrementar ausentes
        });
      });
    } catch (error) {
      console.error('Error incrementing late count:', error);
      throw new Error('No se pudo actualizar el contador');
    }
  }

  /**
   * Buscar sesión activa por su código corto de 6 dígitos
   */
  static async getSessionByCode(
    sessionCode: string,
    studentId: string
  ): Promise<ClassSession | null> {
    try {
      return await this.findActiveSessionForStudent('session_code', sessionCode, studentId);
    } catch (error) {
      console.error('Error getting session by code:', error);
      throw new Error('No se pudo validar el código de asistencia');
    }
  }

  /**
   * Actualizar campos editables de una sesión
   */
  static async updateSession(
    sessionId: string,
    data: Partial<Pick<ClassSession, 'title' | 'description' | 'session_number' | 'stage_id' | 'qr_valid_duration' | 'session_duration'>>
  ): Promise<void> {
    try {
      const sessionRef = doc(db, this.COLLECTION, sessionId);
      await updateDoc(sessionRef, {
        ...data,
        updated_at: Timestamp.now()
      });
    } catch (error) {
      console.error('Error updating session:', error);
      throw new Error('No se pudo actualizar la sesión');
    }
  }

  /**
   * Eliminar una sesión de clase
   */
  static async deleteSession(sessionId: string): Promise<void> {
    try {
      const sessionRef = doc(db, this.COLLECTION, sessionId);
      await deleteDoc(sessionRef);
    } catch (error) {
      console.error('Error deleting session:', error);
      throw new Error('No se pudo eliminar la sesión');
    }
  }

  /**
   * Regenerar código QR de una sesión
   */
  static async regenerateQR(sessionId: string): Promise<string> {
    try {
      const newToken = FEATURE_FLAGS.USE_CF_ATTENDANCE
        ? await attendanceCfService.rotateQr(sessionId)
        : nanoid(16);

      if (!FEATURE_FLAGS.USE_CF_ATTENDANCE) {
        const sessionRef = doc(db, this.COLLECTION, sessionId);
        await updateDoc(sessionRef, {
          qr_token: newToken
        });
      }

      const qrCodeDataURL = await QRCode.toDataURL(newToken, {
        width: 400,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        }
      });

      return qrCodeDataURL;
    } catch (error) {
      console.error('Error regenerating QR:', error);
      throw new Error('No se pudo regenerar el código QR');
    }
  }
}

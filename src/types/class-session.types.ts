import { Timestamp } from 'firebase/firestore';

/**
 * Sesión de clase con código QR para control de asistencia
 */
export interface ClassSession {
  id: string;
  course_id: string;
  docente_id: string;
  world_id: string;
  
  // Información de la sesión
  session_number: number; // Número de sesión en el curso (1, 2, 3...)
  title: string; // "Clase 1: Introducción", "Clase 2: Variables"
  description?: string;
  
  // QR y control de tiempo
  qr_token: string; // Token único generado con nanoid
  session_code?: string; // 🆕 Código corto de 6 dígitos para ingreso manual (ej: 483920)
  qr_valid_duration: number; // Duración en minutos (5-10 min) - para backward compatibility
  
  // 🆕 NUEVO: Sistema de puntualidad absoluta
  punctuality_deadline?: Timestamp; // Hora límite absoluta para XP (ej: 2026-02-10 08:15:00)
  scheduled_start_time?: Timestamp; // Hora programada de inicio de clase
  session_duration?: number; // Duración total de la sesión en minutos (opcional)
  
  // Timestamps
  created_at: Timestamp;
  started_at: Timestamp | null; // Cuando el docente inicia la sesión
  ended_at: Timestamp | null; // Cuando el docente finaliza la sesión
  
  // Estado
  status: 'scheduled' | 'active' | 'ended';
  
  // Etapa asociada (opcional)
  stage_id?: string | null;
  
  // Estadísticas
  total_students: number; // Total de estudiantes inscritos en el curso
  punctual_count: number; // Estudiantes que llegaron puntuales
  late_count: number; // Estudiantes que llegaron tarde
  absent_count: number; // Estudiantes que no asistieron
}

/**
 * Registro de asistencia individual
 */
export interface AttendanceRecord {
  id: string;
  session_id: string;
  student_id: string;
  course_id: string;
  world_id: string;
  status?: 'active' | 'voided';
  last_adjustment_id?: string;
  last_adjustment_reason?: string;
  last_adjusted_by?: string;
  
  // Información de asistencia
  scanned_at: Timestamp;
  is_punctual: boolean; // true si llegó dentro del tiempo válido
  xp_earned: number; // 5 si puntual, 0 si tarde
  
  // Metadata
  created_at: Timestamp;
}

export type AttendanceAdjustmentAction = 'void' | 'correct_punctuality';

/**
 * 🆕 Registro de asistencia con información del estudiante
 */
export interface AttendanceWithStudent extends AttendanceRecord {
  student_name: string;
  student_email?: string;
  student_avatar?: string;
}

/**
 * Datos para escanear QR desde la app del estudiante
 */
export interface ScanQRData {
  qr_token: string;
  student_id: string;
  timestamp: Timestamp;
}

/**
 * Respuesta del escaneo de QR
 */
export interface ScanQRResponse {
  success: boolean;
  is_punctual: boolean;
  xp_earned: number;
  message: string;
  session_info?: {
    session_id: string;
    title: string;
    course_name: string;
    scanned_at: Date;
  };
  debugInfo?: Record<string, unknown> | null;
}

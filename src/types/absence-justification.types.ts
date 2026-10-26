import { Timestamp } from 'firebase/firestore';

// ============================================
// TIPOS PARA AUSENCIAS JUSTIFICADAS
// ============================================

/**
 * A qué aplica la justificación:
 * - 'session'       → solo a la sesión QR (protege % asistencia)
 * - 'daily_mission' → solo a la micro-misión del día (protege racha)
 * - 'both'          → aplica a sesión Y micro-misión del mismo día
 */
export type JustificationType = 'session' | 'daily_mission' | 'both';

/** Categoría de la causa de la ausencia */
export type JustificationCategory = 'medical' | 'family' | 'academic' | 'other';

/** Estado de la justificación (no se borran, solo se revocan) */
export type JustificationStatus = 'active' | 'revoked';

// ============================================
// COLECCIÓN: absence_justifications
// ============================================

export interface AbsenceJustification {
  id: string;

  // A quién aplica
  student_id: string;
  course_id: string;
  world_id: string;

  // Quién la otorgó (solo docentes pueden crear justificaciones)
  granted_by: string;           // uid del docente

  // ¿A qué aplica la justificación?
  justification_type: JustificationType;
  session_id?: string;          // ID de la sesión de clase justificada
  absence_date: string;         // "YYYY-MM-DD" — usado para daily_mission o cuando no hay session_id

  // Motivo
  reason: string;               // Texto libre del docente (ej: "Certificado médico presentado")
  category: JustificationCategory;

  // Efectos que activa esta justificación
  protects_streak: boolean;     // true → el día se marca como "neutral" (no rompe racha)
  adjust_attendance: boolean;   // true → la sesión se excluye del denominador de asistencia

  // Estado (permite revocar si fue un error)
  status: JustificationStatus;
  revoked_by?: string;          // uid del docente que revocó
  revoke_reason?: string;

  // Timestamps
  created_at: Timestamp;
  updated_at: Timestamp;
}

/** Datos para crear una nueva justificación de ausencia */
export interface CreateAbsenceJustification {
  student_id: string;
  course_id: string;
  world_id: string;
  justification_type: JustificationType;
  session_id?: string;
  absence_date: string;
  reason: string;
  category: JustificationCategory;
  protects_streak: boolean;
  adjust_attendance: boolean;
}

/** Resultado del cálculo de asistencia ajustada */
export interface AdjustedAttendance {
  raw_percent: number;         // % sin ajuste = asistidas / total × 100
  adjusted_percent: number;    // % ajustado = asistidas / (total - justificadas) × 100
  total_sessions: number;      // total de sesiones en la etapa
  attended_sessions: number;   // sesiones a las que asistió
  justified_absences: number;  // cuántas ausencias justificadas excluyó del denominador
}

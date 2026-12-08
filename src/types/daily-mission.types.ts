import { Timestamp } from 'firebase/firestore';

// ============================================
// TIPOS DE MICRO-MISIÓN DIARIA (Bitácora del Héroe)
// ============================================

/** Tipo de respuesta que el estudiante debe dar */
export type DailyMissionType =
  | 'reflection'      // Texto libre (mínimo N palabras)
  | 'rating'          // Escala 1-5 con comentario opcional
  | 'multiple_choice' // Una opción entre A-D
  | 'challenge'       // Tarea práctica (descripción + evidencia)
  | 'reading';        // Lectura + confirmación de comprensión

/** Estado de la completitud respecto al sistema de aprobación */
export type DailyMissionApprovalStatus =
  | 'auto_approved'     // Sin revisión, XP otorgado automáticamente
  | 'pending_approval'  // Enviado, esperando revisión del docente
  | 'approved'          // Aprobado por docente, XP otorgado
  | 'rejected';         // Rechazado, estudiante puede reintentar

export type DailyMissionAudience = 'course' | 'selected';

// ============================================
// COLECCIÓN: daily_missions
// ============================================

export interface DailyMission {
  id: string;

  // Contexto educativo
  course_id: string;
  stage_id: string;
  world_id: string;
  created_by: string;             // uid del docente

  // Contenido
  title: string;
  description: string;            // La pregunta / reto / instrucción principal
  instructions?: string;          // Instrucciones adicionales (opcional)
  value_tag: string;              // ej: 'responsabilidad' | 'innovacion' | 'resiliencia'
  value_name_snapshot?: string;
  audience_type?: DailyMissionAudience;
  audience_ready?: boolean;
  pending_student_ids?: string[];
  student_can_submit?: boolean;
  type: DailyMissionType;

  // Opciones según el tipo
  options?: string[];             // Para multiple_choice: ['Opción A', 'Opción B', ...]
  min_words?: number;             // Para reflection: mínimo de palabras requeridas (ej: 50)

  // Programación temporal
  day_date: string;               // "YYYY-MM-DD" — fecha en que estará disponible

  // Modo de completitud
  requires_approval: boolean;     // false = auto XP | true = docente debe revisar
  is_session_linked: boolean;     // true = solo disponible durante sesión QR activa
  linked_session_id?: string;     // ID de la sesión de clase vinculada (si aplica)
  allow_late_submission: boolean; // ¿Se puede entregar tarde? (no suma racha, sí suma XP)

  // XP
  xp_reward: number;              // XP por completar (por defecto 5)
  xp_bonus_session?: number;      // XP adicional por completarla in-situ en clase

  // Control
  is_active: boolean;

  // Timestamps
  created_at: Timestamp;
  updated_at: Timestamp;
}

/** Datos para crear una nueva micro-misión diaria */
export interface CreateDailyMission {
  course_id: string;
  stage_id: string;
  world_id: string;
  title: string;
  description: string;
  instructions?: string;
  value_tag: string;
  value_name_snapshot?: string;
  audience_type: DailyMissionAudience;
  assigned_student_ids?: string[];
  type: DailyMissionType;
  options?: string[];
  min_words?: number;
  day_date: string;
  requires_approval: boolean;
  is_session_linked: boolean;
  linked_session_id?: string;
  allow_late_submission: boolean;
  xp_reward?: number;
  xp_bonus_session?: number;
}

// ============================================
// COLECCIÓN: daily_mission_completions
// ============================================

export interface DailyMissionCompletion {
  id: string;

  // Contexto
  user_id: string;
  daily_mission_id: string;
  course_id: string;
  stage_id: string;
  world_id: string;

  // Respuesta del estudiante (solo uno de estos según el tipo)
  response_text?: string;       // Para reflection y challenge
  response_rating?: number;     // Para rating: 1-5
  response_option?: string;     // Para multiple_choice: 'A' | 'B' | 'C' | 'D'

  // Estado de aprobación
  approval_status: DailyMissionApprovalStatus;
  approved_by?: string;         // uid del docente que aprobó/rechazó
  approved_at?: Timestamp;
  rejection_reason?: string;
  retry_count: number;          // veces que el estudiante reintentó (máximo 2)

  // XP y racha
  xp_earned: number;            // 0 si está pendiente, > 0 al aprobar
  xp_pending?: number;          // XP que se otorgará cuando el docente apruebe
  course_xp_event_id?: string;
  streak_credited_at_submission: boolean; // racha acreditada al enviar (no al aprobar)
  contributed_to_streak: boolean;         // true si efectivamente sumó a la racha
  streak_eligible?: boolean;
  streak_value_id_at_submission?: string;
  is_late_submission: boolean;            // entregada fuera del día programado
  is_session_linked: boolean;             // completada durante sesión activa

  // Timestamps
  completed_at: Timestamp;      // cuándo el estudiante envió
  created_at: Timestamp;
  updated_at: Timestamp;
}

/** Datos para completar una micro-misión */
export interface CompleteDailyMission {
  user_id: string;
  daily_mission_id: string;
  response_text?: string;
  response_rating?: number;
  response_option?: string;
}

/** Vista enriquecida para el docente (pendientes de revisión) */
export interface PendingDailyMissionCompletion extends DailyMissionCompletion {
  student_name: string;
  mission_title: string;
  mission_value_tag: string;
  mission_value_name?: string;
}

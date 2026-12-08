import { Timestamp } from 'firebase/firestore';

/**
 * Tipos de soft skills (NO suman a xp_total)
 */
export type SoftSkillType = 'puntualidad' | 'innovacion' | 'resiliencia' | 'responsabilidad';

/**
 * Tipos de badges/insignias (incluye soft skills + proactividad)
 * Pro-actividad SÍ suma a xp_total (ranking)
 */
export type BadgeType = SoftSkillType | 'proactividad';

/**
 * Niveles de innovación
 */
export type InnovacionLevel = 'estandar' | 'disruptivo';

/**
 * Registro de XP acumulado por soft skill/badge
 * Un documento por estudiante por curso por skill/badge
 */
export interface SoftSkillXP {
  id: string;
  student_id: string;
  course_id: string;
  world_id: string;
  skill_type: string;
  
  // XP acumulado
  total_xp: number;
  last_attendance_adjustment_id?: string;
  
  // Estadísticas específicas
  metadata: {
    // Para puntualidad
    total_sessions?: number;
    punctual_count?: number;
    late_count?: number;
    punctuality_rate?: number; // Porcentaje 0-100
    current_streak?: number; // Racha de clases puntuales seguidas
    stage_sessions?: Record<string, number>; // 🆕 conteo de sesiones asistidas por etapa { [stage_id]: count }
    
    // Para innovación
    total_evaluations?: number;
    estandar_count?: number;
    disruptivo_count?: number;
    quality_ratio?: number; // % de soluciones disruptivas
    
    // Para resiliencia
    total_recognitions?: number;
    avg_xp_per_recognition?: number; // Siempre 25

    // Para responsabilidad
    total_deliveries?: number;          // total de misiones entregadas
    on_time_count?: number;             // entregadas antes del deadline
    late_delivery_count?: number;       // entregadas tarde
    on_time_rate?: number;              // % de entregas a tiempo (0-100)
    current_delivery_streak?: number;   // racha de entregas a tiempo consecutivas
    longest_delivery_streak?: number;   // mejor racha histórica de entregas
    streak_milestones_credited?: number[]; // hitos de racha global ya acreditados como XP
  };
  
  // Timestamps
  created_at: Timestamp;
  updated_at: Timestamp;
}

/**
 * Log individual de cada otorgamiento de XP
 * Trazabilidad completa de todas las acciones
 */
export interface SoftSkillLog {
  id: string;
  student_id: string;
  course_id: string;
  world_id: string;
  skill_type: string;
  skill_name_snapshot?: string;
  
  // Información del otorgamiento
  xp_earned: number;
  granted_by: string; // user_id del docente (o 'system' para automático)
  granted_at: Timestamp;
  xp_record_id?: string;
  
  // Contexto específico
  context: {
    // Para puntualidad (automático)
    session_id?: string;
    attendance_id?: string;
    progress_id?: string;
    daily_mission_completion_id?: string;
    attendance_adjustment_id?: string;
    is_punctual?: boolean;
    scanned_at?: Timestamp;
    
    // Para innovación (manual)
    innovation_level?: InnovacionLevel;
    mission_id?: string;
    task_id?: string;
    
    // Para resiliencia (manual)
    recognition_reason?: string;

    // Para responsabilidad
    streak_milestone?: number; // día de hito de racha (7, 14, 30, 60, 100…)
    daily_mission_id?: string; // id de misión de bitácora completada
    
    // Comentario general (opcional para ambos)
    comment?: string;
  };
  
  // Metadata
  created_at: Timestamp;
}

/**
 * Niveles de maestría globales
 */
export type MasteryLevel = 'entropia' | 'supervivencia' | 'operativo' | 'profesional' | 'leyenda';

/**
 * Definición de niveles con rangos de XP
 */
export interface MasteryLevelDefinition {
  level: MasteryLevel;
  min_xp: number;
  max_xp: number | null; // null para el nivel máximo
  icon: string;
  name: string;
  description: string;
  grade_range: string;
}

/**
 * Constantes de niveles de maestría
 */
export const MASTERY_LEVELS: MasteryLevelDefinition[] = [
  {
    level: 'entropia',
    min_xp: 0,
    max_xp: 299,
    icon: '⚠️',
    name: 'ENTROPÍA',
    description: 'Sistema Fallido / Requiere intervención',
    grade_range: '<51'
  },
  {
    level: 'supervivencia',
    min_xp: 300,
    max_xp: 449,
    icon: '🆘',
    name: 'SUPERVIVENCIA',
    description: 'Pasajero / Requiere mentoría urgente',
    grade_range: '51-69'
  },
  {
    level: 'operativo',
    min_xp: 450,
    max_xp: 599,
    icon: '⚙️',
    name: 'OPERATIVO',
    description: 'Técnico Confiable / Cumplidor',
    grade_range: '70-84'
  },
  {
    level: 'profesional',
    min_xp: 600,
    max_xp: 749,
    icon: '💼',
    name: 'PROFESIONAL',
    description: 'Consultor Junior / Perfil Empleable',
    grade_range: '85-95'
  },
  {
    level: 'leyenda',
    min_xp: 750,
    max_xp: null,
    icon: '🏆',
    name: 'LEYENDA',
    description: 'Socio Senior / Candidato a Premios Élite',
    grade_range: '100'
  }
];

/**
 * Resumen de soft skills de un estudiante
 * Usado para dashboard y cálculo de nivel
 */
export interface SoftSkillSummary {
  student_id: string;
  course_id: string;
  world_id: string;
  
  // XP por skill/badge
  puntualidad_xp: number;
  innovacion_xp: number;
  resiliencia_xp: number;
  responsabilidad_xp: number; // Incluido en maestría — entrega a tiempo + hitos de racha
  proactividad_xp?: number;   // Suma al ranking general (no a maestría)
  
  // Total y nivel (puntualidad + innovacion + resiliencia + responsabilidad)
  total_xp: number;
  mastery_level: MasteryLevel;
  mastery_level_info: MasteryLevelDefinition;
  
  // XP para el siguiente nivel
  xp_to_next_level: number | null; // null si ya está en LEYENDA

  // Metadata expuesta para stats en dashboard
  puntualidad_metadata?: SoftSkillXP['metadata'];
  responsabilidad_metadata?: SoftSkillXP['metadata'];

  // Nota calculada (solo para docentes/admins)
  calculated_grade: number;
}

/**
 * Datos para otorgar XP manual (innovación, resiliencia o proactividad)
 */
export interface GrantManualXPData {
  student_id: string;
  course_id: string;
  world_id: string;
  skill_type: BadgeType; // Cambiado para incluir proactividad y puntualidad
  xp_amount: number; // 5, 15, o 25
  granted_by: string; // user_id del docente
  
  // Contexto opcional
  innovation_level?: InnovacionLevel;
  mission_id?: string;
  task_id?: string;
  comment?: string;
  recognition_reason?: string;
}

export interface GrantConfiguredValueXPData {
  student_id: string;
  course_id: string;
  value_id: string;
  xp_amount: number;
  granted_by: string;
  recognition_reason: string;
  comment?: string;
}

import { Timestamp } from 'firebase/firestore';

export type StageStatus = 'upcoming' | 'active' | 'past';

export interface Stage {
  id: string;
  course_id: string;
  world_id: string;        // Desnormalizado para queries eficientes
  name: string;            // Ej: "Etapa 1 – Introducción", "Sprint 2"
  description?: string;
  order: number;           // Orden visual dentro del curso (1, 2, 3...)
  start_date: Timestamp;   // Inicio del periodo
  end_date: Timestamp;     // Fin del periodo
  is_active: boolean;      // Control manual adicional (soft disable)
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface CreateStageData {
  course_id: string;
  world_id: string;
  name: string;
  description?: string;
  order: number;
  start_date: Date | Timestamp;
  end_date: Date | Timestamp;
  is_active?: boolean;
}

export interface UpdateStageData {
  name?: string;
  description?: string;
  order?: number;
  start_date?: Date | Timestamp;
  end_date?: Date | Timestamp;
  is_active?: boolean;
}

export interface StageWithMissions extends Stage {
  mission_count?: number;
  status: StageStatus;
}

/**
 * Calcula el estado de una etapa basado en la fecha actual.
 * La lógica es puramente por periodo de fecha (no se persiste en Firestore).
 */
export function getStageStatus(stage: Stage, now: Date = new Date()): StageStatus {
  const start = stage.start_date.toDate();
  const end = stage.end_date.toDate();

  if (now < start) return 'upcoming';
  if (now > end) return 'past';
  return 'active';
}

/**
 * Devuelve la etapa activa del array (la que contiene la fecha actual).
 * Si hay varias activas (solapamiento) devuelve la de mayor order.
 */
export function getActiveStage(stages: Stage[], now: Date = new Date()): Stage | null {
  const active = stages.filter(s => s.is_active && getStageStatus(s, now) === 'active');
  if (!active.length) return null;
  return active.reduce((prev, curr) => (curr.order > prev.order ? curr : prev));
}

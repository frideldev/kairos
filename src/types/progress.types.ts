import { Timestamp } from 'firebase/firestore';

export type ProgressStatus = 'pending' | 'completed';
export type ApprovalStatus = 'pending_approval' | 'approved' | 'rejected' | null;

export interface Progress {
  id: string;
  world_id: string;
  user_id: string;
  task_id: string;
  mission_id: string;
  status: ProgressStatus;
  completed_at: Timestamp | null;
  xp_earned: number;
  current_xp?: number; // XP acumulado antes de completar la tarea
  approval_status?: ApprovalStatus; // Estado de aprobación del docente
  approved_by?: string; // ID del docente que aprobó
  approved_at?: Timestamp | null; // Fecha de aprobación
  rejection_reason?: string; // Razón del rechazo
  mission_xp_awarded?: number; // XP de misión otorgado manualmente
  mission_xp_awarded_by?: string; // ID del docente que otorgó el XP de misión
  mission_xp_awarded_at?: Timestamp | null; // Fecha en que se otorgó el XP de misión
  course_xp_event_id?: string;
  team_xp_progress_id?: string;
  is_on_time_delivery?: boolean; // Entrega a tiempo (para badge Responsabilidad — approval missions)
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface CreateProgressData {
  world_id: string;
  user_id: string;
  task_id: string;
  mission_id: string;
  status?: ProgressStatus;
  completed_at?: Date | Timestamp | null;
  xp_earned?: number;
}

export interface UpdateProgressData {
  status?: ProgressStatus;
  completed_at?: Date | Timestamp | null;
  xp_earned?: number;
  approval_status?: ApprovalStatus;
  approved_by?: string;
  approved_at?: Date | Timestamp | null;
  rejection_reason?: string;
}

export interface ProgressMatrix {
  student_id: string;
  student_name: string;
  tasks: {
    task_id: string;
    task_title: string;
    is_completed: boolean;
    xp_earned: number;
  }[];
  total_xp: number;
  completion_percentage: number;
}

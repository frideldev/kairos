import { Timestamp } from 'firebase/firestore';

export interface Mission {
  id: string;
  world_id: string;
  course_id: string;
  audience_type?: MissionAudience;
  audience_ready?: boolean;
  stage_id?: string | null;    // Etapa a la que pertenece (null = sin etapa / legacy)
  title: string;
  description?: string;
  start_time: Timestamp;
  end_time: Timestamp;
  xp_reward: number;
  is_secret: boolean;
  syndicate_xp?: number;
  requires_approval?: boolean;
  is_active: boolean;
  created_at: Timestamp;
  updated_at: Timestamp;
  student_can_submit?: boolean;
}

export type MissionAudience = 'course' | 'selected';

export interface CreateMission {
  world_id: string;
  course_id: string;
  audience_type?: MissionAudience;
  assigned_student_ids?: string[];
  stage_id?: string | null;
  title: string;
  description?: string;
  start_time: Date | Timestamp;
  end_time: Date | Timestamp;
  xp_reward: number;
  is_secret?: boolean;
  syndicate_xp?: number;
  requires_approval?: boolean;
  is_active?: boolean;
}

export interface UpdateMission {
  audience_type?: MissionAudience;
  assigned_student_ids?: string[];
  stage_id?: string | null;
  title?: string;
  description?: string;
  start_time?: Date | Timestamp;
  end_time?: Date | Timestamp;
  xp_reward?: number;
  is_secret?: boolean;
  syndicate_xp?: number;
  requires_approval?: boolean;
  is_active?: boolean;
}

export interface MissionWithProgress extends Mission {
  total_tasks?: number;
  completed_tasks?: number;
  time_remaining?: number;
  urgency_level?: 'high' | 'medium' | 'low';
}

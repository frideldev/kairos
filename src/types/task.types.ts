import { Timestamp } from 'firebase/firestore';

export interface Task {
  id: string;
  mission_id: string;
  course_id?: string;
  audience_type?: TaskAudience;
  audience_ready?: boolean;
  student_can_submit?: boolean;
  title: string;
  description?: string;
  xp_value: number;
  order: number;
  is_active: boolean;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export type TaskAudience = 'inherit' | 'selected';

export interface CreateTask {
  mission_id: string;
  audience_type?: TaskAudience;
  assigned_student_ids?: string[];
  title: string;
  description?: string;
  xp_value: number;
  order: number;
  is_active?: boolean;
}

export interface UpdateTask {
  audience_type?: TaskAudience;
  assigned_student_ids?: string[];
  title?: string;
  description?: string;
  xp_value?: number;
  order?: number;
  is_active?: boolean;
}

export interface TaskWithProgress extends Task {
  is_completed?: boolean;
  completed_at?: Timestamp | null;
}

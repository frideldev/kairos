import { Timestamp } from 'firebase/firestore';

export interface Task {
  id: string;
  mission_id: string;
  title: string;
  description?: string;
  xp_value: number;
  order: number;
  is_active: boolean;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface CreateTask {
  mission_id: string;
  title: string;
  description?: string;
  xp_value: number;
  order: number;
  is_active?: boolean;
}

export interface UpdateTask {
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

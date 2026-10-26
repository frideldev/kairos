import type { Timestamp } from 'firebase/firestore';
import type { UserRole } from './user.types';

export type WorldRole = Exclude<UserRole, 'admin'>;

export interface WorldMembership {
  id: string;
  user_id: string;
  world_id: string;
  role: WorldRole;
  is_active: boolean;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface CreateWorldMembershipData {
  user_id: string;
  world_id: string;
  role: WorldRole;
  is_active?: boolean;
}

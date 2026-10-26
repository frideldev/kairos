import { Timestamp } from 'firebase/firestore';

export type WorldCategory = 'educativo' | 'emprendimiento';

export interface World {
  id: string;
  name: string;
  description?: string;
  category?: WorldCategory;
  is_active: boolean;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface CreateWorldData {
  name: string;
  description?: string;
  category: WorldCategory;
  is_active?: boolean;
}

export interface UpdateWorldData {
  name?: string;
  description?: string;
  category?: WorldCategory;
  is_active?: boolean;
}

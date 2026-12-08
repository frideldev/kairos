import { Timestamp } from 'firebase/firestore';

export interface CourseValueSetting {
  id: string;
  course_id: string;
  value_id: string;
  name_snapshot: string;
  description_snapshot: string;
  is_active: boolean;
  weight: number;
  target: number;
  sort_order: number;
  created_by: string;
  created_at: Timestamp;
  updated_by: string;
  updated_at: Timestamp;
}

export type CourseValueSettingDraft = Pick<
  CourseValueSetting,
  'value_id' | 'name_snapshot' | 'description_snapshot' | 'is_active' |
  'weight' | 'target' | 'sort_order'
>;

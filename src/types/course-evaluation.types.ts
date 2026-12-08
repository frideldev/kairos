import { Timestamp } from 'firebase/firestore';
import type { CourseValueSettingDraft } from './course-value.types';
import type { EducationalValueScore } from '../utils/educational-evaluation';
import type {
  EducationalMasterySnapshot,
  LegacyEducationalMasterySnapshot
} from '../utils/educational-mastery';

export type CourseEvaluationConfigurationSnapshot = Pick<
  CourseValueSettingDraft,
  'value_id' | 'name_snapshot' | 'description_snapshot' | 'is_active' |
  'weight' | 'target' | 'sort_order'
>;

export interface CourseEvaluationSnapshot {
  id: string;
  course_id: string;
  student_id: string;
  world_id: string;
  evaluated_by: string;
  evaluated_at: Timestamp;
  configuration_snapshot: CourseEvaluationConfigurationSnapshot[];
  value_results: EducationalValueScore[];
  total_score: number;
  mastery_xp_total?: number;
  mastery_snapshot?: EducationalMasterySnapshot | LegacyEducationalMasterySnapshot;
}

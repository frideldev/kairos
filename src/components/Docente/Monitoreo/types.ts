import type { User, StreakData } from '../../../types/user.types';
import type { Progress } from '../../../types/progress.types';
import type { SoftSkillSummary } from '../../../types/soft-skill.types';
import type { ThermometerWindowSummary } from '../../../utils/entrepreneurship-thermometer';
import type { CourseEvaluationSnapshot } from '../../../types/course-evaluation.types';

export interface StudentProgress {
  student: User;
  totalTasks: number;
  completedTasks: number;
  completionRate: number;
  totalXP: number;
  taskProgress: Map<string, Progress | null>;
  softSkills?: SoftSkillSummary;
  rank?: number;
  attendanceByStage?: {
    stageName: string;
    attended: number;
    total: number;
    rate: number;
  };
  streakData?: StreakData;
  thermometer?: ThermometerWindowSummary;
  courseEvaluation?: CourseEvaluationSnapshot;
  courseValueXP?: Map<string, number>;
}

export type FilterType = 'all' | 'completed' | 'in-progress' | 'not-started';
export type ViewMode = 'ranking' | 'soft-skills' | 'progress';

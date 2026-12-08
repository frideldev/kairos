import type { ReactNode } from 'react';
import { BookOpen, Eye, List, Star, Zap } from 'lucide-react';
import { localDateStr } from '../../../utils/dateLocal';
import type {
  DailyMission,
  DailyMissionAudience,
  DailyMissionType,
} from '../../../types/daily-mission.types';
import type { Stage } from '../../../types/stage.types';
import type { CourseValueSetting } from '../../../types/course-value.types';

export const TYPE_LABELS: Record<DailyMissionType, { label: string; icon: ReactNode }> = {
  reflection: { label: 'Reflexión', icon: <BookOpen size={14} /> },
  rating: { label: 'Valoración 1-5', icon: <Star size={14} /> },
  multiple_choice: { label: 'Opción múltiple', icon: <List size={14} /> },
  challenge: { label: 'Reto práctico', icon: <Zap size={14} /> },
  reading: { label: 'Lectura y comprensión', icon: <Eye size={14} /> },
};

export const VALUE_COLORS: Record<string, string> = {
  responsabilidad: 'bg-orange-100 text-orange-700',
  innovacion: 'bg-yellow-100 text-yellow-700',
  resiliencia: 'bg-purple-100 text-purple-700',
  proactividad: 'bg-blue-100 text-blue-700',
  colaboracion: 'bg-green-100 text-green-700',
  perseverancia: 'bg-red-100 text-red-700',
  comunicacion: 'bg-teal-100 text-teal-700',
  creatividad: 'bg-pink-100 text-pink-700',
};

export function offsetDate(base: string, days: number): string {
  const d = new Date(base + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return localDateStr(d);
}

export function todayStr(): string {
  return localDateStr();
}

export interface MissionFormState {
  title: string;
  description: string;
  instructions: string;
  type: DailyMissionType;
  options: string[];
  min_words: string;
  value_tag: string;
  audience_type: DailyMissionAudience;
  assigned_student_ids: string[];
  stage_id: string;
  day_date: string;
  xp_reward: string;
  xp_bonus_session: string;
  requires_approval: boolean;
  allow_late_submission: boolean;
  is_session_linked: boolean;
}

export const emptyForm = (
  date: string,
  stages: Stage[],
  valueSettings: CourseValueSetting[] = []
): MissionFormState => ({
  title: '',
  description: '',
  instructions: '',
  type: 'reflection',
  options: ['', '', '', ''],
  min_words: '30',
  value_tag:
    valueSettings.find((s) => s.value_id === 'responsabilidad' && s.is_active)?.value_id ??
    valueSettings.find((s) => s.is_active)?.value_id ??
    '',
  audience_type: 'course',
  assigned_student_ids: [],
  stage_id: stages.find((s) => s.is_active)?.id ?? stages[0]?.id ?? '',
  day_date: date,
  xp_reward: '5',
  xp_bonus_session: '',
  requires_approval: false,
  allow_late_submission: true,
  is_session_linked: false,
});

export function missionToForm(m: DailyMission): MissionFormState {
  return {
    title: m.title,
    description: m.description,
    instructions: m.instructions ?? '',
    type: m.type,
    options: m.options?.length ? [...m.options, ...Array(4).fill('')].slice(0, 4) : ['', '', '', ''],
    min_words: String(m.min_words ?? 30),
    value_tag: m.value_tag,
    audience_type: m.audience_type ?? 'course',
    assigned_student_ids: [],
    stage_id: m.stage_id,
    day_date: m.day_date,
    xp_reward: String(m.xp_reward ?? 5),
    xp_bonus_session: m.xp_bonus_session ? String(m.xp_bonus_session) : '',
    requires_approval: m.requires_approval,
    allow_late_submission: m.allow_late_submission,
    is_session_linked: m.is_session_linked,
  };
}

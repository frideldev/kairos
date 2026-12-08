import { Timestamp } from 'firebase/firestore';
import type { ProactivityWeights } from '../utils/entrepreneurship-thermometer';

export interface CourseModules {
  rankings: boolean;
  qrAttendance: boolean;
  softSkills: boolean;
  justifications: boolean;
  teams: boolean;
  gaming: boolean;
}

export interface Course {
  id: string;
  world_id: string;
  docente_id: string;
  docente_ids?: string[];
  name: string;
  description?: string;
  is_active: boolean;
  modules?: CourseModules;
  course_values?: string[];  // valores del curso para micro-misiones (ej: ['responsabilidad', 'innovacion'])
  streak_value_id?: string;
  ranking_value_id?: string;
  thermometer_proactivity_weights?: ProactivityWeights;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface CreateCourseData {
  world_id: string;
  docente_id: string;
  name: string;
  description?: string;
  is_active?: boolean;
  modules?: CourseModules;
  course_values?: string[];
  thermometer_proactivity_weights?: ProactivityWeights;
}

export interface UpdateCourseData {
  name?: string;
  description?: string;
  is_active?: boolean;
  modules?: CourseModules;
  course_values?: string[];
  thermometer_proactivity_weights?: ProactivityWeights;
}

export interface CourseWithStats extends Course {
  total_missions?: number;
  total_students?: number;
  total_syndicates?: number;
}

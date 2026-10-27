import { Timestamp } from 'firebase/firestore';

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
}

export interface UpdateCourseData {
  name?: string;
  description?: string;
  is_active?: boolean;
  modules?: CourseModules;
  course_values?: string[];
}

export interface CourseWithStats extends Course {
  total_missions?: number;
  total_students?: number;
  total_syndicates?: number;
}

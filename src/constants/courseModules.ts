import type { CourseModules } from '../types/course.types';

export const DEFAULT_COURSE_MODULES: CourseModules = {
  rankings: true,
  qrAttendance: true,
  softSkills: true,
  justifications: true,
  teams: true,
  gaming: true
};

export const COURSE_MODULE_OPTIONS: Array<{
  key: keyof CourseModules;
  title: string;
  description: string;
}> = [
  {
    key: 'rankings',
    title: 'Rankings por curso',
    description: 'Muestra posiciones de estudiantes y Teams del curso.'
  },
  {
    key: 'qrAttendance',
    title: 'Asistencia QR y puntualidad',
    description: 'Permite crear sesiones QR y registrar asistencia y puntualidad.'
  },
  {
    key: 'softSkills',
    title: 'Soft skills y tablero de valores',
    description: 'Habilita el seguimiento y reconocimiento de valores del curso.'
  },
  {
    key: 'justifications',
    title: 'Justificaciones',
    description: 'Permite enviar y gestionar justificaciones de asistencia.'
  },
  {
    key: 'teams',
    title: 'Teams',
    description: 'Habilita la organización de estudiantes en equipos del curso.'
  },
  {
    key: 'gaming',
    title: 'Kairos Gaming y plugins',
    description: 'Habilita las dinámicas de juego disponibles para el curso.'
  }
];

export function normalizeCourseModules(
  modules?: Partial<CourseModules> | null
): CourseModules {
  return { ...DEFAULT_COURSE_MODULES, ...modules };
}

export function isCourseModuleEnabled(
  modules: Partial<CourseModules> | null | undefined,
  module: keyof CourseModules
): boolean {
  return normalizeCourseModules(modules)[module];
}

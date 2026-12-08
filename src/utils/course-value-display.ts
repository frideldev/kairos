import type { CourseValueSetting } from '../types/course-value.types';

export type CourseValueDisplay = Pick<
  CourseValueSetting,
  'value_id' | 'name_snapshot' | 'description_snapshot'
>;

const LEGACY_VALUE_NAMES: Record<string, string> = {
  puntualidad: 'Puntualidad',
  innovacion: 'Innovación',
  resiliencia: 'Resiliencia',
  responsabilidad: 'Responsabilidad',
  proactividad: 'Pro-actividad'
};

const LEGACY_COURSE_VALUES: CourseValueDisplay[] = [
  {
    value_id: 'puntualidad',
    name_snapshot: 'Puntualidad',
    description_snapshot: 'Asistencia y puntualidad medidas mediante QR.'
  },
  {
    value_id: 'innovacion',
    name_snapshot: 'Innovación',
    description_snapshot: 'Tu docente reconoce la calidad y creatividad de tus soluciones.'
  },
  {
    value_id: 'resiliencia',
    name_snapshot: 'Resiliencia',
    description_snapshot: 'Tu docente reconoce tu persistencia y esfuerzo.'
  },
  {
    value_id: 'responsabilidad',
    name_snapshot: 'Responsabilidad',
    description_snapshot: 'XP por entregas, Bitácora y consistencia en el curso.'
  }
];

export function getCourseValueDisplaySettings(
  settings: CourseValueSetting[],
  qrAttendanceEnabled: boolean
): CourseValueDisplay[] {
  const activeSettings = settings.length > 0
    ? settings.filter(setting => setting.is_active)
    : LEGACY_COURSE_VALUES;

  return activeSettings.filter(setting =>
    setting.value_id !== 'puntualidad' || qrAttendanceEnabled
  );
}

export function getCourseValueLogName(
  log: { skill_type: string; skill_name_snapshot?: string },
  settings: CourseValueSetting[]
): string {
  if (log.skill_name_snapshot) return log.skill_name_snapshot;
  const configuredName = settings.find(
    setting => setting.value_id === log.skill_type
  )?.name_snapshot;
  return configuredName ?? LEGACY_VALUE_NAMES[log.skill_type] ?? log.skill_type;
}

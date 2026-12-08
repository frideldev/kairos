import type { ValueAgeGroup } from '../types/value-catalog.types';

export const VALUE_AGE_GROUPS: Array<{
  value: ValueAgeGroup;
  label: string;
}> = [
  { value: 'inicial', label: 'Inicial' },
  { value: 'primaria', label: 'Primaria' },
  { value: 'secundaria', label: 'Secundaria' },
  { value: 'superior', label: 'Educación superior' }
];

export const DEFAULT_VALUE_CATALOG = [
  {
    id: 'responsabilidad',
    name: 'Responsabilidad',
    description: 'Cumple compromisos y acredita las micro-misiones del curso.',
    age_groups: ['primaria', 'secundaria', 'superior'],
    is_reserved: true,
    reserved_type: 'responsabilidad'
  },
  {
    id: 'puntualidad',
    name: 'Puntualidad',
    description: 'Asistencia y puntualidad medidas exclusivamente mediante QR.',
    age_groups: ['primaria', 'secundaria', 'superior'],
    is_reserved: true,
    reserved_type: 'puntualidad'
  },
  {
    id: 'innovacion',
    name: 'Innovación',
    description: 'Propone soluciones nuevas y pertinentes.',
    age_groups: ['primaria', 'secundaria', 'superior'],
    is_reserved: false
  },
  {
    id: 'resiliencia',
    name: 'Resiliencia',
    description: 'Persevera, aprende de los errores y se adapta a los cambios.',
    age_groups: ['primaria', 'secundaria', 'superior'],
    is_reserved: false
  },
  {
    id: 'iniciativa',
    name: 'Iniciativa',
    description: 'Actúa con autonomía y propone acciones oportunas.',
    age_groups: ['primaria', 'secundaria', 'superior'],
    is_reserved: false
  },
  {
    id: 'companierismo',
    name: 'Compañerismo',
    description: 'Colabora y contribuye al bienestar del grupo.',
    age_groups: ['inicial', 'primaria', 'secundaria', 'superior'],
    is_reserved: false
  },
  {
    id: 'perseverancia',
    name: 'Perseverancia',
    description: 'Mantiene el esfuerzo para alcanzar sus objetivos.',
    age_groups: ['inicial', 'primaria', 'secundaria', 'superior'],
    is_reserved: false
  },
  {
    id: 'comunicacion',
    name: 'Comunicación',
    description: 'Expresa ideas y escucha a otras personas con claridad.',
    age_groups: ['inicial', 'primaria', 'secundaria', 'superior'],
    is_reserved: false
  },
  {
    id: 'creatividad',
    name: 'Creatividad',
    description: 'Genera ideas y alternativas para resolver desafíos.',
    age_groups: ['inicial', 'primaria', 'secundaria', 'superior'],
    is_reserved: false
  },
  {
    id: 'colaboracion',
    name: 'Colaboración',
    description: 'Trabaja con otras personas para lograr metas compartidas.',
    age_groups: ['primaria', 'secundaria', 'superior'],
    is_reserved: false
  },
  {
    id: 'liderazgo',
    name: 'Liderazgo',
    description: 'Orienta al grupo con responsabilidad y respeto.',
    age_groups: ['secundaria', 'superior'],
    is_reserved: false
  },
  {
    id: 'pensamiento_critico',
    name: 'Pensamiento crítico',
    description: 'Analiza información y fundamenta sus conclusiones.',
    age_groups: ['secundaria', 'superior'],
    is_reserved: false
  }
] as const;

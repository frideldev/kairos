import type { GuardianType } from '../../types/user.types';

export type GuardianPhase = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const XP_THRESHOLDS: Record<GuardianPhase, number> = {
  0: 0,
  1: 50,
  2: 200,
  3: 500,
  4: 1000,
  5: 2000,
  6: 5000,
};

export function getGuardianPhase(xp: number): GuardianPhase {
  if (xp < 50)   return 0;
  if (xp < 200)  return 1;
  if (xp < 500)  return 2;
  if (xp < 1000) return 3;
  if (xp < 2000) return 4;
  if (xp < 5000) return 5;
  return 6;
}

export function getXpToNextPhase(xp: number): {
  needed: number;
  current: number;
  total: number;
  percent: number;
} {
  const phase = getGuardianPhase(xp);
  if (phase === 6) return { needed: 0, current: xp, total: xp, percent: 100 };
  const next = XP_THRESHOLDS[(phase + 1) as GuardianPhase];
  const from = XP_THRESHOLDS[phase];
  return {
    needed: next - xp,
    current: xp - from,
    total: next - from,
    percent: Math.round(((xp - from) / (next - from)) * 100),
  };
}

export const GUARDIAN_META: Record<
  GuardianType,
  {
    label: string;
    emoji: string;
    element: string;
    description: string;
    tagline: string;
    palette: string[];
    phaseNames: string[];
  }
> = {
  ignis: {
    label: 'Ignis',
    emoji: '🔥',
    element: 'Fuego',
    description: 'El Dragón de Fuego',
    tagline: '"Aprendo con pasión y voy siempre al frente"',
    palette: ['#c0392b', '#e74c3c', '#e67e22', '#f39c12', '#f1c40f'],
    phaseNames: [
      'Brasa Dormida',
      'Ignicito',
      'Dragonillo',
      'Ignis Novato',
      'Ignis Guardián',
      'Ignis Forjado',
      'Ignis Legendario',
    ],
  },
  zara: {
    label: 'Zara',
    emoji: '⚡',
    element: 'Tormenta',
    description: 'El Fénix de Tormenta',
    tagline: '"Me caigo y me levanto más fuerte siempre"',
    palette: ['#7f8c8d', '#3498db', '#2980b9', '#1abc9c', '#ecf0f1'],
    phaseNames: [
      'Nube Cargada',
      'Zarillo',
      'Zara Aprendiz',
      'Zara Veloz',
      'Zara Guardiana',
      'Zara Tormenta',
      'Zara Legendaria',
    ],
  },
  petra: {
    label: 'Petra',
    emoji: '🪨',
    element: 'Tierra',
    description: 'El Coloso de Cristal',
    tagline: '"Soy constante, paciente y construyo sólido"',
    palette: ['#7f8c8d', '#27ae60', '#2ecc71', '#2980b9', '#9b59b6'],
    phaseNames: [
      'Gema Dormida',
      'Petrita',
      'Petra Aprendiz',
      'Petra Novata',
      'Petra Guardiana',
      'Petra Forjada',
      'Petra Legendaria',
    ],
  },
  luna: {
    label: 'Luna',
    emoji: '🌙',
    element: 'Luz',
    description: 'El Espíritu Lunar',
    tagline: '"Aprendo reflexionando y guío con empatía"',
    palette: ['#2c3e50', '#8e44ad', '#9b59b6', '#c39bd3', '#fdfefe'],
    phaseNames: [
      'Semilla Lunar',
      'Lunita',
      'Luna Aprendiz',
      'Luna Novata',
      'Luna Guardiana',
      'Luna Maestra',
      'Luna Legendaria',
    ],
  },
  flora: {
    label: 'Flora',
    emoji: '🌿',
    element: 'Naturaleza',
    description: 'La Guardiana del Bosque',
    tagline: '"Crezco lento pero mis raíces son profundas"',
    palette: ['#1a5c2a', '#27ae60', '#2ecc71', '#f1c40f', '#e67e22'],
    phaseNames: [
      'Espora',
      'Florita',
      'Flora Aprendiz',
      'Flora Novata',
      'Flora Guardiana',
      'Flora Maestra',
      'Flora Legendaria',
    ],
  },
  nox: {
    label: 'Nox',
    emoji: '✨',
    element: 'Cosmos',
    description: 'El Viajero Estelar',
    tagline: '"Soy curioso, creativo y pienso diferente"',
    palette: ['#0d0d2b', '#2c3e50', '#34495e', '#8e44ad', '#f1c40f'],
    phaseNames: [
      'Polvo Estelar',
      'Noxito',
      'Nox Aprendiz',
      'Nox Viajero',
      'Nox Guardián',
      'Nox Arcano',
      'Nox Legendario',
    ],
  },
};

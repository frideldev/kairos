import {
  DEFAULT_EDUCATIONAL_MASTERY_BANDS,
  getEducationalMasterySnapshot,
  MAX_EDUCATIONAL_MASTERY_BANDS,
  validateEducationalMasteryBands,
  type EducationalMasteryBand,
  type EducationalMasterySnapshot
} from './educational-mastery';
import {
  calculateThermometerWindow,
  calculateWeightedThermometerXp,
  DEFAULT_PROACTIVITY_WEIGHTS,
  getThermometerZone,
  validateThermometerZoneThresholds,
  type ProactivityWeights,
  type ThermometerWindowSummary,
  type ThermometerXpLog,
  type ThermometerZone,
  type ThermometerZoneThresholds
} from './entrepreneurship-thermometer';

export {
  DEFAULT_EDUCATIONAL_MASTERY_BANDS,
  MAX_EDUCATIONAL_MASTERY_BANDS,
  validateEducationalMasteryBands,
  getEducationalMasterySnapshot,
  DEFAULT_PROACTIVITY_WEIGHTS,
  validateThermometerZoneThresholds,
  calculateWeightedThermometerXp,
  getThermometerZone,
  calculateThermometerWindow
};

export type {
  EducationalMasteryBand,
  EducationalMasterySnapshot,
  ProactivityWeights,
  ThermometerZoneThresholds,
  ThermometerXpLog,
  ThermometerWindowSummary,
  ThermometerZone
};

export const THERMOMETER_BLOCK_WEIGHTS = {
  responsabilidad: 50,
  puntualidad: 20,
  proactividad: 30
} as const;

export const CONFIGURED_VALUE_XP_MIN = 1;
export const CONFIGURED_VALUE_XP_MAX = 9999;

export const LEGACY_BADGE_XP_LIMITS: Readonly<
  Record<'innovacion' | 'resiliencia' | 'proactividad', { min: number; max: number; defaultXp: number }>
> = {
  innovacion: { min: 1, max: 100, defaultXp: 15 },
  resiliencia: { min: 1, max: 100, defaultXp: 25 },
  proactividad: { min: 1, max: 100, defaultXp: 5 }
};

export type ThermometerAxis =
  | 'responsabilidad'
  | 'puntualidad'
  | 'proactividad_resiliencia'
  | 'proactividad_iniciativa'
  | 'proactividad_companierismo'
  | 'complementario';

export function mapSkillToThermometerAxis(skillType: string): ThermometerAxis {
  switch (skillType.trim().toLowerCase()) {
    case 'responsabilidad':
      return 'responsabilidad';
    case 'puntualidad':
      return 'puntualidad';
    case 'resiliencia':
      return 'proactividad_resiliencia';
    case 'iniciativa':
      return 'proactividad_iniciativa';
    case 'companierismo':
      return 'proactividad_companierismo';
    default:
      return 'complementario';
  }
}

export function validateSoftSkillXpRange(
  skillType: string,
  xpAmount: number,
  mode: 'legacy_badge' | 'configured_value'
): number {
  if (!Number.isSafeInteger(xpAmount)) {
    throw new Error('El XP debe ser un número entero.');
  }

  if (mode === 'legacy_badge') {
    const limits =
      LEGACY_BADGE_XP_LIMITS[skillType as keyof typeof LEGACY_BADGE_XP_LIMITS];
    if (!limits) {
      throw new Error(`Habilidad blanda no soportada para insignia manual: ${skillType}`);
    }
    if (xpAmount < limits.min || xpAmount > limits.max) {
      throw new Error(
        `El XP de ${skillType} debe estar entre ${limits.min} y ${limits.max}.`
      );
    }
    return xpAmount;
  }

  if (xpAmount < CONFIGURED_VALUE_XP_MIN || xpAmount > CONFIGURED_VALUE_XP_MAX) {
    throw new Error(
      `El XP del valor debe estar entre ${CONFIGURED_VALUE_XP_MIN} y ${CONFIGURED_VALUE_XP_MAX}.`
    );
  }
  return xpAmount;
}

export function sanitizeIdempotencySegment(value: string): string {
  return value.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

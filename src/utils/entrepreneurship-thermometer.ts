export interface ProactivityWeights {
  resilience: number;
  initiative: number;
  companionship: number;
}

export const DEFAULT_PROACTIVITY_WEIGHTS: ProactivityWeights = {
  resilience: 40,
  initiative: 30,
  companionship: 30
};

export interface ThermometerZoneThresholds {
  tibia_min_xp: number;
  caliente_min_xp: number;
  meraki_min_xp: number;
}

export interface ThermometerXpLog {
  date: string;
  skill_type: string;
  xp_earned: number;
}

export interface ThermometerWindowSummary {
  evaluatedDays: number;
  calibrated: boolean;
  weighted_xp: number | null;
  zone: ThermometerZone | null;
  zone_thresholds_configured: boolean;
}

export type ThermometerZone = 'fria' | 'tibia' | 'caliente' | 'meraki';

const PROACTIVITY_WEIGHT_TOTAL = 100;
const CALIBRATION_DAYS_REQUIRED = 3;
const WINDOW_DAYS = 7;
const RELEVANT_SKILL_TYPES = new Set([
  'responsabilidad',
  'puntualidad',
  'resiliencia',
  'iniciativa',
  'companierismo'
]);

function validateProactivityWeights(weights: ProactivityWeights): void {
  const values = [weights.resilience, weights.initiative, weights.companionship];
  if (values.some(weight => !Number.isFinite(weight) || weight < 0)) {
    throw new Error('Los pesos de Proactividad deben ser números no negativos');
  }
  const total = values.reduce((sum, weight) => sum + weight, 0);
  if (Math.abs(total - PROACTIVITY_WEIGHT_TOTAL) > 0.001) {
    throw new Error('Los pesos de Proactividad deben sumar 100');
  }
}

export function validateThermometerZoneThresholds(
  thresholds: ThermometerZoneThresholds
): ThermometerZoneThresholds {
  const values = [
    thresholds.tibia_min_xp,
    thresholds.caliente_min_xp,
    thresholds.meraki_min_xp
  ];
  if (
    values.some(value => !Number.isSafeInteger(value) || value <= 0) ||
    values[0] >= values[1] ||
    values[1] >= values[2]
  ) {
    throw new Error('Los cortes de las zonas deben ser XP enteros positivos y crecientes.');
  }
  return thresholds;
}

function dateOrdinal(date: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new Error(`Fecha inválida: ${date}`);
  const [, year, month, day] = match;
  const timestamp = Date.UTC(Number(year), Number(month) - 1, Number(day));
  const parsed = new Date(timestamp);
  if (
    parsed.getUTCFullYear() !== Number(year) ||
    parsed.getUTCMonth() !== Number(month) - 1 ||
    parsed.getUTCDate() !== Number(day)
  ) {
    throw new Error(`Fecha inválida: ${date}`);
  }
  return Math.floor(timestamp / 86_400_000);
}

export function calculateWeightedThermometerXp(
  xpBySkill: Readonly<Record<string, number>>,
  proactivityWeights: ProactivityWeights
): number {
  validateProactivityWeights(proactivityWeights);
  const values = [
    'responsabilidad',
    'puntualidad',
    'resiliencia',
    'iniciativa',
    'companierismo'
  ];
  for (const value of values) {
    const xp = xpBySkill[value] ?? 0;
    if (!Number.isFinite(xp) || xp < 0) {
      throw new Error(`La acumulación XP de ${value} no es válida.`);
    }
  }

  const proactivityXp = (
    proactivityWeights.resilience * (xpBySkill.resiliencia ?? 0) +
    proactivityWeights.initiative * (xpBySkill.iniciativa ?? 0) +
    proactivityWeights.companionship * (xpBySkill.companierismo ?? 0)
  ) / PROACTIVITY_WEIGHT_TOTAL;
  return (
    50 * (xpBySkill.responsabilidad ?? 0) +
    20 * (xpBySkill.puntualidad ?? 0) +
    30 * proactivityXp
  ) / PROACTIVITY_WEIGHT_TOTAL;
}

export function getThermometerZone(
  weightedXp: number,
  thresholds: ThermometerZoneThresholds
): ThermometerZone {
  if (!Number.isFinite(weightedXp) || weightedXp < 0) {
    throw new Error('La acumulación ponderada debe ser XP no negativo.');
  }
  validateThermometerZoneThresholds(thresholds);
  if (weightedXp < thresholds.tibia_min_xp) return 'fria';
  if (weightedXp < thresholds.caliente_min_xp) return 'tibia';
  if (weightedXp < thresholds.meraki_min_xp) return 'caliente';
  return 'meraki';
}

export function calculateThermometerWindow(
  logs: ThermometerXpLog[],
  asOfDate: string,
  proactivityWeights: ProactivityWeights,
  thresholds?: ThermometerZoneThresholds
): ThermometerWindowSummary {
  const end = dateOrdinal(asOfDate);
  const start = end - (WINDOW_DAYS - 1);
  const dailyXp = new Map<number, Record<string, number>>();

  for (const log of logs) {
    if (!RELEVANT_SKILL_TYPES.has(log.skill_type)) continue;
    const ordinal = dateOrdinal(log.date);
    if (ordinal < start || ordinal > end) continue;
    if (!Number.isSafeInteger(log.xp_earned) || log.xp_earned < 0) {
      throw new Error(`El XP registrado para ${log.skill_type} no es válido.`);
    }
    const values = dailyXp.get(ordinal) ?? Object.create(null) as Record<string, number>;
    values[log.skill_type] = (values[log.skill_type] ?? 0) + log.xp_earned;
    dailyXp.set(ordinal, values);
  }

  const evaluatedDays = dailyXp.size;
  if (evaluatedDays < CALIBRATION_DAYS_REQUIRED) {
    return {
      evaluatedDays,
      calibrated: false,
      weighted_xp: null,
      zone: null,
      zone_thresholds_configured: thresholds !== undefined
    };
  }

  const totals: Record<string, number> = Object.create(null) as Record<string, number>;
  dailyXp.forEach(values => {
    Object.entries(values).forEach(([skillType, xp]) => {
      totals[skillType] = (totals[skillType] ?? 0) + xp;
    });
  });
  const weightedXp = calculateWeightedThermometerXp(totals, proactivityWeights);
  return {
    evaluatedDays,
    calibrated: true,
    weighted_xp: weightedXp,
    zone: thresholds ? getThermometerZone(weightedXp, thresholds) : null,
    zone_thresholds_configured: thresholds !== undefined
  };
}

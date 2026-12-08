export interface EducationalMasteryBand {
  level: string;
  min_xp: number;
  name: string;
  icon: string;
  description: string;
}

export interface EducationalMasterySnapshot extends EducationalMasteryBand {
  xp_total: number;
  xp_range: string;
}

export interface LegacyEducationalMasterySnapshot {
  level: string;
  min_score: number;
  name: string;
  icon: string;
  description: string;
  score: number;
  score_range: string;
}

export const MAX_EDUCATIONAL_MASTERY_BANDS = 5;

export const DEFAULT_EDUCATIONAL_MASTERY_BANDS: EducationalMasteryBand[] = [
  {
    level: 'entropia',
    min_xp: 0,
    icon: '⚠️',
    name: 'ENTROPÍA',
    description: 'Sistema Fallido / Requiere intervención'
  },
  {
    level: 'supervivencia',
    min_xp: 300,
    icon: '🆘',
    name: 'SUPERVIVENCIA',
    description: 'Pasajero / Requiere mentoría urgente'
  },
  {
    level: 'operativo',
    min_xp: 450,
    icon: '⚙️',
    name: 'OPERATIVO',
    description: 'Técnico Confiable / Cumplidor'
  },
  {
    level: 'profesional',
    min_xp: 600,
    icon: '💼',
    name: 'PROFESIONAL',
    description: 'Consultor Junior / Perfil Empleable'
  },
  {
    level: 'leyenda',
    min_xp: 750,
    icon: '🏆',
    name: 'LEYENDA',
    description: 'Socio Senior / Candidato a Premios Élite'
  }
];

export function validateEducationalMasteryBands(
  bands: EducationalMasteryBand[]
): EducationalMasteryBand[] {
  if (bands.length < 2) {
    throw new Error('La tabla debe incluir al menos dos niveles de maestría.');
  }
  if (bands.length > MAX_EDUCATIONAL_MASTERY_BANDS) {
    throw new Error(`La tabla no puede superar ${MAX_EDUCATIONAL_MASTERY_BANDS} niveles de maestría.`);
  }

  const seenLevels = new Set<string>();
  const validated = bands.map(band => {
    if (!band.level.trim() || band.level.length > 80 || seenLevels.has(band.level)) {
      throw new Error('Cada nivel debe tener un identificador único válido.');
    }
    seenLevels.add(band.level);
    if (!Number.isSafeInteger(band.min_xp) || band.min_xp < 0) {
      throw new Error(`El umbral de ${band.name || band.level} debe ser XP entero no negativo.`);
    }
    if (!band.name.trim() || band.name.length > 80) {
      throw new Error(`El nombre de ${band.level} debe tener entre 1 y 80 caracteres.`);
    }
    if (!band.icon.trim() || band.icon.length > 12) {
      throw new Error(`El icono de ${band.name} no es válido.`);
    }
    if (!band.description.trim() || band.description.length > 300) {
      throw new Error(`La descripción de ${band.name} debe tener entre 1 y 300 caracteres.`);
    }
    return {
      ...band,
      level: band.level.trim(),
      name: band.name.trim(),
      icon: band.icon.trim(),
      description: band.description.trim()
    };
  });

  if (validated[0].min_xp !== 0) {
    throw new Error('El primer nivel debe comenzar en 0 XP.');
  }
  for (let index = 1; index < validated.length; index += 1) {
    if (validated[index].min_xp <= validated[index - 1].min_xp) {
      throw new Error('Los umbrales de maestría deben aumentar sin huecos ni solapamientos.');
    }
  }

  return validated;
}

export function getEducationalMasterySnapshot(
  xpTotal: number,
  bands: EducationalMasteryBand[]
): EducationalMasterySnapshot {
  if (!Number.isSafeInteger(xpTotal) || xpTotal < 0) {
    throw new Error('La acumulación educativa debe ser XP entero no negativo.');
  }

  const validated = validateEducationalMasteryBands(bands);
  let bandIndex = validated.length - 1;
  while (bandIndex > 0 && xpTotal < validated[bandIndex].min_xp) {
    bandIndex -= 1;
  }

  const band = validated[bandIndex];
  const nextThreshold = validated[bandIndex + 1]?.min_xp;
  return {
    ...band,
    xp_total: xpTotal,
    xp_range: nextThreshold === undefined
      ? `${band.min_xp}+`
      : `${band.min_xp}–<${nextThreshold}`
  };
}

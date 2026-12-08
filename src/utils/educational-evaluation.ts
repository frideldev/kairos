export interface EducationalValueConfiguration {
  value_id: string;
  name_snapshot: string;
  is_active: boolean;
  weight: number;
  target: number;
}

export interface EducationalValueScore extends EducationalValueConfiguration {
  accumulated: number;
  normalized_score: number;
  weighted_contribution: number;
}

export interface CourseEducationalEvaluation {
  total_weight: number;
  total_score: number;
  values: EducationalValueScore[];
}

export function calculateCourseEducationalEvaluation(
  configurations: EducationalValueConfiguration[],
  accumulations: Readonly<Record<string, number>>
): CourseEducationalEvaluation {
  const seenIds = new Set<string>();
  const activeConfigurations = configurations.filter(configuration => {
    if (!configuration.value_id.trim() || !configuration.name_snapshot.trim()) {
      throw new Error('Cada valor debe tener un identificador y nombre.');
    }
    if (seenIds.has(configuration.value_id)) {
      throw new Error(`El valor ${configuration.value_id} está repetido.`);
    }
    seenIds.add(configuration.value_id);
    if (typeof configuration.is_active !== 'boolean') {
      throw new Error(`El estado de ${configuration.name_snapshot} no es válido.`);
    }
    if (!configuration.is_active) return false;
    if (!Number.isFinite(configuration.weight) || configuration.weight <= 0) {
      throw new Error(`El peso de ${configuration.name_snapshot} debe ser positivo.`);
    }
    if (!Number.isFinite(configuration.target) || configuration.target <= 0) {
      throw new Error(`La meta de ${configuration.name_snapshot} debe ser positiva.`);
    }
    return true;
  });

  if (activeConfigurations.length === 0) {
    throw new Error('El curso debe tener al menos un valor activo para evaluar.');
  }

  const totalWeight = activeConfigurations.reduce(
    (sum, configuration) => sum + configuration.weight,
    0
  );
  if (!Number.isFinite(totalWeight)) {
    throw new Error('La suma de los pesos debe ser un número finito.');
  }
  const values = activeConfigurations.map(configuration => {
    const accumulated = accumulations[configuration.value_id] ?? 0;
    if (!Number.isFinite(accumulated) || accumulated < 0) {
      throw new Error(`El acumulado de ${configuration.name_snapshot} no es válido.`);
    }

    const normalizedScore = Math.min(
      accumulated / configuration.target,
      1
    ) * 100;
    return {
      ...configuration,
      accumulated,
      normalized_score: normalizedScore,
      weighted_contribution: normalizedScore * (configuration.weight / totalWeight)
    };
  });

  return {
    total_weight: totalWeight,
    total_score: values.reduce(
      (sum, value) => sum + value.weighted_contribution,
      0
    ),
    values
  };
}

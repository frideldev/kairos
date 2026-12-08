import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  where
} from 'firebase/firestore';
import { db } from '../config/firebase';
import type { CourseValueSetting } from '../types/course-value.types';
import type { CourseEvaluationSnapshot } from '../types/course-evaluation.types';
import { calculateCourseEducationalEvaluation } from '../utils/educational-evaluation';
import { getEducationalMasterySnapshot } from '../utils/educational-mastery';
import { educationalMasteryService } from './educational-mastery.service';

function getAccumulations(
  xpDocuments: Array<{ skill_type?: unknown; total_xp?: unknown }>,
  configuredValueIds: ReadonlySet<string>
): Record<string, number> {
  const accumulations = Object.create(null) as Record<string, number>;
  for (const xp of xpDocuments) {
    if (typeof xp.skill_type !== 'string' || !xp.skill_type.trim()) {
      throw new Error('Un registro de XP no tiene un valor identificable.');
    }
    if (!configuredValueIds.has(xp.skill_type)) continue;
    if (Object.hasOwn(accumulations, xp.skill_type)) {
      throw new Error(`Hay más de un registro de XP para ${xp.skill_type}.`);
    }
    if (typeof xp.total_xp !== 'number' || !Number.isFinite(xp.total_xp) || xp.total_xp < 0) {
      throw new Error(`El acumulado de ${xp.skill_type} no es válido.`);
    }
    accumulations[xp.skill_type] = (accumulations[xp.skill_type] ?? 0) + xp.total_xp;
  }
  return accumulations;
}

export const courseEvaluationService = {
  async recordForStudent(
    courseId: string,
    studentId: string,
    evaluatedBy: string
  ): Promise<{ total_score: number; mastery_xp_total: number }> {
    if (!courseId || !studentId || !evaluatedBy) {
      throw new Error('Faltan datos para registrar la evaluación del estudiante.');
    }

    const courseSnapshot = await getDoc(doc(db, 'courses', courseId));
    const worldId = courseSnapshot.data()?.world_id;
    if (typeof worldId !== 'string' || !worldId) {
      throw new Error('El curso no tiene un mundo válido para registrar la evaluación.');
    }

    const settingsQuery = collection(db, 'courses', courseId, 'value_settings');
    const xpQuery = query(
      collection(db, 'soft_skills_xp'),
      where('student_id', '==', studentId),
      where('course_id', '==', courseId)
    );
    const [settingsSnapshot, xpSnapshot, masteryTable] = await Promise.all([
      getDocs(settingsQuery),
      getDocs(xpQuery),
      educationalMasteryService.getCurrent()
    ]);
    const settings = settingsSnapshot.docs.map(setting => ({
      id: setting.id,
      ...setting.data()
    }) as CourseValueSetting)
      .sort((left, right) => left.sort_order - right.sort_order);
    const configurationSnapshot = settings.map(({
      value_id,
      name_snapshot,
      description_snapshot,
      is_active,
      weight,
      target,
      sort_order
    }) => ({
      value_id,
      name_snapshot,
      description_snapshot,
      is_active,
      weight,
      target,
      sort_order
    }));
    const accumulations = getAccumulations(
      xpSnapshot.docs.map(xp => xp.data()),
      new Set(
        settings
          .filter(setting => setting.is_active)
          .map(setting => setting.value_id)
      )
    );
    const masteryXpTotal = Object.values(accumulations).reduce(
      (total, value) => total + value,
      0
    );
    const evaluation = calculateCourseEducationalEvaluation(
      settings,
      accumulations
    );
    const masterySnapshot = getEducationalMasterySnapshot(
      masteryXpTotal,
      masteryTable.mastery_bands
    );

    await addDoc(
      collection(db, 'courses', courseId, 'educational_evaluations'),
      {
        course_id: courseId,
        student_id: studentId,
        world_id: worldId,
        evaluated_by: evaluatedBy,
        evaluated_at: serverTimestamp(),
        configuration_snapshot: configurationSnapshot,
        value_results: evaluation.values,
        total_score: evaluation.total_score,
        mastery_xp_total: masteryXpTotal,
        mastery_snapshot: masterySnapshot
      }
    );
    return { total_score: evaluation.total_score, mastery_xp_total: masteryXpTotal };
  },

  async getForStudent(
    courseId: string,
    studentId: string
  ): Promise<CourseEvaluationSnapshot[]> {
    const snapshot = await getDocs(query(
      collection(db, 'courses', courseId, 'educational_evaluations'),
      where('student_id', '==', studentId)
    ));
    return snapshot.docs
      .map(evaluation => ({
        id: evaluation.id,
        ...evaluation.data()
      }) as CourseEvaluationSnapshot)
      .sort((left, right) => right.evaluated_at.toMillis() - left.evaluated_at.toMillis());
  },

  async getLatestForCourse(
    courseId: string
  ): Promise<Map<string, CourseEvaluationSnapshot>> {
    if (!courseId) throw new Error('Se requiere el curso para consultar evaluaciones.');
    const snapshot = await getDocs(collection(
      db,
      'courses',
      courseId,
      'educational_evaluations'
    ));
    const latestByStudent = new Map<string, CourseEvaluationSnapshot>();
    snapshot.docs.forEach(document => {
      const evaluation = {
        id: document.id,
        ...document.data()
      } as CourseEvaluationSnapshot;
      const current = latestByStudent.get(evaluation.student_id);
      if (
        !current ||
        evaluation.evaluated_at.toMillis() > current.evaluated_at.toMillis()
      ) {
        latestByStudent.set(evaluation.student_id, evaluation);
      }
    });
    return latestByStudent;
  }
};

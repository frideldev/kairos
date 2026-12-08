export interface CourseValueXPRecord {
  student_id?: unknown;
  skill_type?: unknown;
  total_xp?: unknown;
}

export function getSoftSkillXPDocumentId(
  studentId: string,
  courseId: string,
  skillType: string
): string {
  return [studentId, courseId, skillType]
    .map(value => {
      const encoded = encodeURIComponent(value);
      return `${encoded.length}_${encoded}`;
    })
    .join('');
}

export function mapCourseValueXPByStudent(
  records: CourseValueXPRecord[],
  studentIds: string[]
): Map<string, Map<string, number>> {
  const selectedStudents = new Set(studentIds);
  const xpByStudent = new Map<string, Map<string, number>>();

  records.forEach(record => {
    if (typeof record.student_id !== 'string' || !selectedStudents.has(record.student_id)) {
      return;
    }
    if (typeof record.skill_type !== 'string' || !record.skill_type.trim()) {
      throw new Error('Un registro de XP no tiene un valor identificable.');
    }
    if (
      typeof record.total_xp !== 'number' ||
      !Number.isFinite(record.total_xp) ||
      record.total_xp < 0
    ) {
      throw new Error(`El acumulado de ${record.skill_type} no es válido.`);
    }

    const studentValues = xpByStudent.get(record.student_id) ?? new Map<string, number>();
    studentValues.set(
      record.skill_type,
      (studentValues.get(record.skill_type) ?? 0) + record.total_xp
    );
    xpByStudent.set(record.student_id, studentValues);
  });

  return xpByStudent;
}

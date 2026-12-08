import {
  collection,
  doc,
  getDoc,
  increment,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc
} from 'firebase/firestore';
import { FEATURE_FLAGS } from '../config/features';
import { db } from '../config/firebase';
import { softSkillsCfService } from './soft-skills-cf.service';
import { isValidAsertivaDateOnly, type AsertivaXPRow } from '../utils/asertiva-xp-import';

const MAX_FILE_NAME_LENGTH = 180;

export interface AsertivaXPImportResult {
  batchId: string;
  actorId: string;
  createdAt: Timestamp;
  status: string;
  rows: AsertivaXPRow[];
  importedCount: number;
  alreadyImportedCount: number;
  rejectedCount: number;
  xpTotal: number;
}

export class AsertivaXPImportError extends Error {
  readonly batchId: string;
  readonly actorId: string;
  readonly createdAt: Timestamp;
  readonly rows: AsertivaXPRow[];

  constructor(
    message: string,
    batchId: string,
    actorId: string,
    createdAt: Timestamp,
    rows: AsertivaXPRow[]
  ) {
    super(message);
    this.name = 'AsertivaXPImportError';
    this.batchId = batchId;
    this.actorId = actorId;
    this.createdAt = createdAt;
    this.rows = rows;
  }
}

function eventDocumentId(eventId: string): Promise<string> {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(eventId))
    .then(digest => {
      const hex = Array.from(new Uint8Array(digest), byte =>
        byte.toString(16).padStart(2, '0')
      ).join('');
      return `asertiva_${hex}`;
    });
}

function sameEvent(existing: Record<string, unknown>, row: AsertivaXPRow): boolean {
  const occurredAt = existing.occurred_at;
  return existing.source_type === 'asertiva' &&
    existing.external_event_id === row.eventId &&
    existing.student_id === row.studentId &&
    existing.course_id === row.courseId &&
    existing.delta === row.xp &&
    existing.source_id === row.activityId &&
    existing.activity_id === row.activityId &&
    occurredAt instanceof Timestamp &&
    occurredAt.toMillis() === new Date(row.occurredAt).getTime();
}

function rejected(row: AsertivaXPRow, reason: string): AsertivaXPRow {
  return { ...row, outcome: 'rejected', reason };
}

function reportRowData(
  batchId: string,
  actorId: string,
  row: AsertivaXPRow
): Record<string, unknown> {
  return {
    batch_id: batchId,
    actor_id: actorId,
    row_number: row.rowNumber,
    event_id: row.eventId,
    result: row.outcome,
    reason: row.reason,
    student_id: row.studentId,
    course_id: row.courseId,
    xp: row.xpText,
    occurred_at: row.occurredAt,
    source: row.source,
    activity_id: row.activityId,
    created_at: serverTimestamp()
  };
}

function summarize(rows: AsertivaXPRow[]) {
  return {
    importedCount: rows.filter(row => row.outcome === 'imported').length,
    alreadyImportedCount: rows.filter(row => row.outcome === 'already_imported').length,
    rejectedCount: rows.filter(row => row.outcome === 'rejected').length,
    xpTotal: rows.reduce(
      (total, row) => total + (row.outcome === 'imported' ? row.xp ?? 0 : 0),
      0
    )
  };
}

export async function analyzeAsertivaXPRows(
  rows: AsertivaXPRow[],
  cutoffDate: string,
  minimumCutoffDate: string
): Promise<AsertivaXPRow[]> {
  const cutoffTime = Date.parse(`${cutoffDate}T00:00:00.000Z`);
  if (!isValidAsertivaDateOnly(cutoffDate) ||
      !isValidAsertivaDateOnly(minimumCutoffDate) ||
      cutoffDate < minimumCutoffDate ||
      Number.isNaN(cutoffTime)) {
    throw new Error(`Seleccione una fecha de inicio válida no anterior a ${minimumCutoffDate} UTC.`);
  }
  const cutoffRows = rows.map(row => {
    if (row.outcome !== 'pending' || new Date(row.occurredAt).getTime() >= cutoffTime) return row;
    return rejected(row, `occurred_at es anterior a la fecha de inicio acordada (${cutoffDate} UTC).`);
  });
  const pendingRows = cutoffRows.filter(row => row.outcome === 'pending');
  if (pendingRows.length === 0) return cutoffRows;

  const studentIds = [...new Set(pendingRows.map(row => row.studentId))];
  const courseIds = [...new Set(pendingRows.map(row => row.courseId))];
  const [students, courses, memberships, events] = await Promise.all([
    Promise.all(studentIds.map(async id => [id, await getDoc(doc(db, 'users', id))] as const)),
    Promise.all(courseIds.map(async id => [id, await getDoc(doc(db, 'courses', id))] as const)),
    Promise.all(pendingRows.map(async row => [
      `${row.studentId}/${row.courseId}`,
      await getDoc(doc(db, 'course_memberships', row.studentId, 'courses', row.courseId))
    ] as const)),
    Promise.all(pendingRows.map(async row => [
      row.eventId,
      await getDoc(doc(db, 'course_xp_ledger', await eventDocumentId(row.eventId)))
    ] as const))
  ]);
  const studentsById = new Map(students);
  const coursesById = new Map(courses);
  const membershipsByPair = new Map(memberships);
  const eventsByExternalId = new Map(events);

  return cutoffRows.map(row => {
    if (row.outcome !== 'pending') return row;
    const existing = eventsByExternalId.get(row.eventId);
    if (existing?.exists()) {
      return sameEvent(existing.data(), row)
        ? { ...row, outcome: 'already_imported', reason: 'El evento ya está acreditado con los mismos datos.' }
        : rejected(row, 'Conflicto: event_id ya existe con datos distintos.');
    }

    const student = studentsById.get(row.studentId);
    if (!student?.exists() || student.data().role !== 'estudiante' || student.data().is_active !== true) {
      return rejected(row, 'student_id no corresponde a un estudiante activo de Kairos.');
    }
    const course = coursesById.get(row.courseId);
    if (!course?.exists() || course.data().is_active !== true) {
      return rejected(row, 'course_id no corresponde a un curso activo de Kairos.');
    }
    const membership = membershipsByPair.get(`${row.studentId}/${row.courseId}`);
    if (!membership?.exists() ||
        membership.data().user_id !== row.studentId ||
        membership.data().course_id !== row.courseId ||
        membership.data().is_active !== true) {
      return rejected(row, 'El estudiante no tiene una inscripción activa en el curso indicado.');
    }
    return row;
  });
}

export async function importAsertivaXPRows(
  rows: AsertivaXPRow[],
  actorId: string,
  fileName: string,
  cutoffDate: string,
  minimumCutoffDate: string
): Promise<AsertivaXPImportResult> {
  if (!actorId) throw new Error('No se pudo identificar al administrador autenticado.');
  if (!isValidAsertivaDateOnly(cutoffDate) ||
      !isValidAsertivaDateOnly(minimumCutoffDate) ||
      cutoffDate < minimumCutoffDate) {
    throw new Error(`La fecha de inicio no puede ser anterior a ${minimumCutoffDate} UTC.`);
  }
  const batchRef = doc(collection(db, 'xp_import_batches'));
  const batchId = batchRef.id;

  if (FEATURE_FLAGS.USE_CF_SOFT_SKILLS || FEATURE_FLAGS.USE_CF_ASERTIVA_IMPORT) {
    return softSkillsCfService.importAsertivaXp({
      importBatchId: batchId,
      fileName: fileName.slice(0, MAX_FILE_NAME_LENGTH),
      cutoffDate,
      minimumCutoffDate,
      rows
    });
  }
  await setDoc(batchRef, {
    source: 'asertiva',
    cutoff_date: cutoffDate,
    cutoff_at: Timestamp.fromDate(new Date(`${cutoffDate}T00:00:00.000Z`)),
    file_name: fileName.slice(0, MAX_FILE_NAME_LENGTH),
    actor_id: actorId,
    row_count: rows.length,
    status: 'processing',
    imported_count: 0,
    already_imported_count: 0,
    rejected_count: 0,
    xp_total: 0,
    created_at: serverTimestamp()
  });
  const initialBatch = await getDoc(batchRef);
  const createdAt = initialBatch.data()?.created_at;
  if (!(createdAt instanceof Timestamp)) {
    throw new Error(`No se pudo confirmar la fecha del lote ${batchId}.`);
  }

  const processedRows: AsertivaXPRow[] = [];
  for (const originalRow of rows) {
    const reportRef = doc(batchRef, 'rows', String(originalRow.rowNumber).padStart(6, '0'));
    if (originalRow.outcome !== 'pending') {
      await setDoc(reportRef, reportRowData(batchId, actorId, originalRow));
      processedRows.push(originalRow);
      continue;
    }

    const entryId = await eventDocumentId(originalRow.eventId);
    const eventRef = doc(db, 'course_xp_ledger', entryId);
    const userRef = doc(db, 'users', originalRow.studentId);
    const courseRef = doc(db, 'courses', originalRow.courseId);
    const membershipRef = doc(
      db,
      'course_memberships',
      originalRow.studentId,
      'courses',
      originalRow.courseId
    );
    let resultRow = originalRow;

    try {
      resultRow = await runTransaction(db, async transaction => {
        const [event, user, course, membership] = await Promise.all([
          transaction.get(eventRef),
          transaction.get(userRef),
          transaction.get(courseRef),
          transaction.get(membershipRef)
        ]);
        if (event.exists()) {
          const duplicate = sameEvent(event.data(), originalRow)
            ? {
                ...originalRow,
                outcome: 'already_imported' as const,
                reason: 'El evento ya está acreditado con los mismos datos.'
              }
            : rejected(originalRow, 'Conflicto: event_id ya existe con datos distintos.');
          transaction.set(reportRef, reportRowData(batchId, actorId, duplicate));
          return duplicate;
        }

        if (!user.exists() || user.data().role !== 'estudiante' || user.data().is_active !== true) {
          resultRow = rejected(originalRow, 'student_id no corresponde a un estudiante activo de Kairos.');
        } else if (!course.exists() || course.data().is_active !== true) {
          resultRow = rejected(originalRow, 'course_id no corresponde a un curso activo de Kairos.');
        } else if (
          !membership.exists() ||
          membership.data().user_id !== originalRow.studentId ||
          membership.data().course_id !== originalRow.courseId ||
          membership.data().is_active !== true
        ) {
          resultRow = rejected(originalRow, 'El estudiante no tiene una inscripción activa en el curso indicado.');
        } else {
          const currentXP = user.data().xp_total ?? 0;
          if (!Number.isSafeInteger(currentXP) || currentXP < 0 ||
              currentXP + (originalRow.xp ?? 0) > Number.MAX_SAFE_INTEGER) {
            resultRow = rejected(originalRow, 'El saldo actual del estudiante no permite acreditar este XP de forma segura.');
          } else {
            const occurredAt = Timestamp.fromDate(new Date(originalRow.occurredAt));
            transaction.update(userRef, {
              xp_total: increment(originalRow.xp ?? 0),
              last_course_xp_event_id: entryId,
              updated_at: serverTimestamp()
            });
            transaction.set(eventRef, {
              student_id: originalRow.studentId,
              course_id: originalRow.courseId,
              delta: originalRow.xp,
              source_type: 'asertiva',
              source_id: originalRow.activityId,
              actor_id: actorId,
              created_at: serverTimestamp(),
              external_event_id: originalRow.eventId,
              activity_id: originalRow.activityId,
              occurred_at: occurredAt,
              import_batch_id: batchId
            });
            resultRow = { ...originalRow, outcome: 'imported', reason: 'XP acreditado.' };
          }
        }

        transaction.set(reportRef, reportRowData(batchId, actorId, resultRow));
        return resultRow;
      });
    } catch (error) {
      const unverifiedRows = [
        ...processedRows,
        {
          ...originalRow,
          outcome: 'unverified' as const,
          reason: 'La transacción no pudo confirmarse. Vuelva a analizar el archivo completo; event_id hace seguro el reintento.'
        },
        ...rows.slice(processedRows.length + 1).map(row => ({
          ...row,
          outcome: 'unverified' as const,
          reason: 'No se procesó porque la importación se interrumpió.'
        }))
      ];
      const partial = summarize(processedRows);
      try {
        await updateDoc(batchRef, {
          status: 'interrupted',
          imported_count: partial.importedCount,
          already_imported_count: partial.alreadyImportedCount,
          rejected_count: partial.rejectedCount,
          xp_total: partial.xpTotal,
          completed_at: serverTimestamp()
        });
      } catch (auditError) {
        throw new AsertivaXPImportError(
          `La importación se interrumpió (${error instanceof Error ? error.message : String(error)}) y tampoco se pudo actualizar el lote (${auditError instanceof Error ? auditError.message : String(auditError)}).`,
          batchId,
          actorId,
          createdAt,
          unverifiedRows
        );
      }
      throw new AsertivaXPImportError(
        `La importación se interrumpió en la fila ${originalRow.rowNumber}: ${error instanceof Error ? error.message : String(error)}`,
        batchId,
        actorId,
        createdAt,
        unverifiedRows
      );
    }
    processedRows.push(resultRow);
  }

  const totals = summarize(processedRows);
  const status = totals.rejectedCount > 0 ? 'completed_with_rejections' : 'completed';
  try {
    await updateDoc(batchRef, {
      status,
      imported_count: totals.importedCount,
      already_imported_count: totals.alreadyImportedCount,
      rejected_count: totals.rejectedCount,
      xp_total: totals.xpTotal,
      completed_at: serverTimestamp()
    });
  } catch (error) {
    throw new AsertivaXPImportError(
      `Las filas ya procesadas se conservan, pero no se pudo confirmar el cierre del lote ${batchId}: ${error instanceof Error ? error.message : String(error)}. Vuelva a analizar el archivo completo para verificar el resultado.`,
      batchId,
      actorId,
      createdAt,
      processedRows
    );
  }
  return {
    batchId,
    actorId,
    createdAt,
    status,
    rows: processedRows,
    ...totals
  };
}

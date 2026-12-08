export const ASERTIVA_XP_COLUMNS = [
  'event_id',
  'student_id',
  'course_id',
  'xp',
  'occurred_at',
  'source',
  'activity_id'
] as const;

export const ASERTIVA_XP_MAX_FILE_BYTES = 2 * 1024 * 1024;
export const ASERTIVA_XP_MAX_ROWS = 500;
export const ASERTIVA_XP_MAX_PER_EVENT = 10_000;

export function isValidAsertivaDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export type AsertivaXPOutcome =
  | 'pending'
  | 'imported'
  | 'already_imported'
  | 'rejected'
  | 'unverified';

export interface AsertivaXPRow {
  rowNumber: number;
  eventId: string;
  studentId: string;
  courseId: string;
  xpText: string;
  xp: number | null;
  occurredAt: string;
  source: string;
  activityId: string;
  outcome: AsertivaXPOutcome;
  reason: string;
}

function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let quoteClosed = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (inQuotes) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
          quoteClosed = true;
        }
      } else {
        field += character;
      }
      continue;
    }

    if (character === ',') {
      row.push(field);
      field = '';
      quoteClosed = false;
      continue;
    }

    if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      row.push(field);
      if (row.some(value => value.trim() !== '')) rows.push(row);
      row = [];
      field = '';
      quoteClosed = false;
      continue;
    }

    if (character === '"' && field === '' && !quoteClosed) {
      inQuotes = true;
      continue;
    }

    if (quoteClosed) {
      throw new Error('El CSV contiene caracteres después de cerrar una celda entre comillas.');
    }
    if (character === '"') {
      throw new Error('El CSV contiene comillas sin escapar.');
    }
    field += character;
  }

  if (inQuotes) throw new Error('El CSV termina con una celda entre comillas sin cerrar.');
  row.push(field);
  if (row.some(value => value.trim() !== '')) rows.push(row);
  return rows;
}

function validIdentifier(value: string, maximumLength: number): boolean {
  return value.length > 0 &&
    value.length <= maximumLength &&
    !value.includes('/') &&
    !Array.from(value).some(character => {
      const codePoint = character.codePointAt(0) ?? 0;
      return codePoint <= 31 || codePoint === 127;
    });
}

function validUtcDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?Z$/.exec(value);
  if (!match) return false;
  const [, year, month, day, hour, minute, second] = match;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) &&
    date.getUTCFullYear() === Number(year) &&
    date.getUTCMonth() + 1 === Number(month) &&
    date.getUTCDate() === Number(day) &&
    date.getUTCHours() === Number(hour) &&
    date.getUTCMinutes() === Number(minute) &&
    date.getUTCSeconds() === Number(second);
}

export function parseAsertivaXPCSV(text: string): AsertivaXPRow[] {
  const normalized = text.replace(/^\uFEFF/, '');
  const records = parseCSV(normalized);
  const header = records[0]?.map(value => value.trim());
  if (!header || header.length !== ASERTIVA_XP_COLUMNS.length ||
      !ASERTIVA_XP_COLUMNS.every((column, index) => header[index] === column)) {
    throw new Error(`El encabezado debe ser exactamente: ${ASERTIVA_XP_COLUMNS.join(',')}.`);
  }

  if (records.length - 1 > ASERTIVA_XP_MAX_ROWS) {
    throw new Error(`El archivo supera el límite de ${ASERTIVA_XP_MAX_ROWS} filas.`);
  }

  return records.slice(1).map((cells, index) => {
    const values = ASERTIVA_XP_COLUMNS.map((_, columnIndex) =>
      (cells[columnIndex] ?? '').trim()
    );
    const [eventId, studentId, courseId, xpText, occurredAt, source, activityId] = values;
    const xp = /^[1-9]\d*$/.test(xpText) ? Number(xpText) : null;
    const reasons: string[] = [];

    if (cells.length !== ASERTIVA_XP_COLUMNS.length) {
      reasons.push(`Se esperaban ${ASERTIVA_XP_COLUMNS.length} columnas y se encontraron ${cells.length}.`);
    }
    if (!validIdentifier(eventId, 256)) reasons.push('event_id es obligatorio o tiene caracteres no permitidos.');
    if (!validIdentifier(studentId, 150)) reasons.push('student_id es obligatorio o tiene caracteres no permitidos.');
    if (!validIdentifier(courseId, 150)) reasons.push('course_id es obligatorio o tiene caracteres no permitidos.');
    if (xp === null || !Number.isSafeInteger(xp) || xp > ASERTIVA_XP_MAX_PER_EVENT) {
      reasons.push(`xp debe ser un entero positivo de hasta ${ASERTIVA_XP_MAX_PER_EVENT}.`);
    }
    if (!validUtcDate(occurredAt)) reasons.push('occurred_at debe ser una fecha ISO 8601 válida en UTC, terminada en Z.');
    if (source !== 'asertiva') reasons.push('source debe ser exactamente "asertiva".');
    if (!validIdentifier(activityId, 128)) reasons.push('activity_id es obligatorio o tiene caracteres no permitidos.');

    return {
      rowNumber: index + 2,
      eventId,
      studentId,
      courseId,
      xpText,
      xp,
      occurredAt,
      source,
      activityId,
      outcome: reasons.length > 0 ? 'rejected' : 'pending',
      reason: reasons.join(' ')
    };
  });
}

export function markDuplicateAsertivaEventIds(rows: AsertivaXPRow[]): AsertivaXPRow[] {
  const occurrences = new Map<string, number>();
  for (const row of rows) {
    if (row.eventId) occurrences.set(row.eventId, (occurrences.get(row.eventId) ?? 0) + 1);
  }
  return rows.map(row => {
    if ((occurrences.get(row.eventId) ?? 0) < 2) return row;
    return {
      ...row,
      outcome: 'rejected',
      reason: [row.reason, 'event_id está repetido dentro del archivo; ninguna de sus filas se acreditará.']
        .filter(Boolean)
        .join(' ')
    };
  });
}

function safeCSVCell(value: string | number): string {
  const text = String(value);
  const safe = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function buildAsertivaXPReportCSV(
  rows: AsertivaXPRow[],
  metadata: {
    batchId: string;
    actorId: string;
    importedAt: string;
    cutoffDate: string;
    status: string;
    rowCount: number;
    importedCount: number;
    alreadyImportedCount: number;
    rejectedCount: number;
    unverifiedCount: number;
    xpTotal: number;
  }
): string {
  const header = [
    'batch_id',
    'imported_at',
    'cutoff_date',
    'admin_id',
    'batch_status',
    'total_events',
    'total_imported',
    'total_already_imported',
    'total_rejected',
    'total_unverified',
    'total_xp',
    'row_number',
    'event_id',
    'result',
    'reason',
    'student_id',
    'course_id',
    'xp',
    'occurred_at',
    'source',
    'activity_id'
  ];
  const records = rows.map(row => [
    metadata.batchId,
    metadata.importedAt,
    metadata.cutoffDate,
    metadata.actorId,
    metadata.status,
    metadata.rowCount,
    metadata.importedCount,
    metadata.alreadyImportedCount,
    metadata.rejectedCount,
    metadata.unverifiedCount,
    metadata.xpTotal,
    row.rowNumber,
    row.eventId,
    row.outcome,
    row.reason,
    row.studentId,
    row.courseId,
    row.xpText,
    row.occurredAt,
    row.source,
    row.activityId
  ]);
  return [header, ...records].map(record => record.map(safeCSVCell).join(',')).join('\r\n');
}

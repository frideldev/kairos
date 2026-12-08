export const DEFAULT_ATTENDANCE_TIMEZONE = 'America/La_Paz';
export const PUNCTUAL_ATTENDANCE_XP = 5;

export const STREAK_MILESTONE_XP: Readonly<Record<number, number>> = {
  7: 10,
  14: 15,
  30: 25,
  60: 50,
  100: 100,
  200: 200,
  365: 300
};

export interface EvaluateSessionPunctualityParams {
  nowMillis: number;
  status: string;
  startedAtMillis: number | null;
  punctualityDeadlineMillis: number | null;
  qrValidDurationMinutes: number;
  timeZone?: string;
}

export interface SessionPunctualityEvaluation {
  valid: boolean;
  isPunctual: boolean;
  xpEarned: number;
  message: string;
}

function resolveTimeZone(timeZone?: string): string {
  const candidate = timeZone?.trim();
  if (!candidate) return DEFAULT_ATTENDANCE_TIMEZONE;
  try {
    Intl.DateTimeFormat('en-CA', { timeZone: candidate }).format(new Date(0));
    return candidate;
  } catch {
    return DEFAULT_ATTENDANCE_TIMEZONE;
  }
}

export function formatDateInTimeZone(
  date: Date,
  timeZone: string = DEFAULT_ATTENDANCE_TIMEZONE
): string {
  const tz = resolveTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);

  const year = parts.find(part => part.type === 'year')?.value ?? '0000';
  const month = parts.find(part => part.type === 'month')?.value ?? '01';
  const day = parts.find(part => part.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function getPreviousDateStr(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    throw new Error(`Fecha inválida: ${dateStr}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    throw new Error(`Fecha inválida: ${dateStr}`);
  }
  utcDate.setUTCDate(utcDate.getUTCDate() - 1);
  const prevYear = utcDate.getUTCFullYear();
  const prevMonth = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const prevDay = String(utcDate.getUTCDate()).padStart(2, '0');
  return `${prevYear}-${prevMonth}-${prevDay}`;
}

export function formatTimeInTimeZone(
  date: Date,
  timeZone: string = DEFAULT_ATTENDANCE_TIMEZONE
): string {
  const tz = resolveTimeZone(timeZone);
  return date.toLocaleTimeString('es-BO', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: tz
  });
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

export function evaluateSessionPunctuality(
  params: EvaluateSessionPunctualityParams
): SessionPunctualityEvaluation {
  const {
    nowMillis,
    status,
    startedAtMillis,
    punctualityDeadlineMillis,
    qrValidDurationMinutes,
    timeZone
  } = params;

  if (status !== 'active' || startedAtMillis === null) {
    return {
      valid: false,
      isPunctual: false,
      xpEarned: 0,
      message: 'Esta sesión aún no ha iniciado o ya finalizó'
    };
  }

  let isPunctual = false;
  let message = '';

  if (punctualityDeadlineMillis !== null) {
    isPunctual = nowMillis <= punctualityDeadlineMillis;
    const deadlineTime = formatTimeInTimeZone(new Date(punctualityDeadlineMillis), timeZone);
    message = isPunctual
      ? `¡Felicidades! Llegaste puntual antes de las ${deadlineTime} (+${PUNCTUAL_ATTENDANCE_XP} XP)`
      : `Llegaste después de las ${deadlineTime}. Asistencia registrada sin XP de puntualidad (0 XP)`;
  } else {
    const elapsedMinutes = (nowMillis - startedAtMillis) / 60_000;
    isPunctual = elapsedMinutes <= qrValidDurationMinutes;
    message = isPunctual
      ? `¡Felicidades! Llegaste puntual (+${PUNCTUAL_ATTENDANCE_XP} XP)`
      : 'Llegaste tarde, pero tu asistencia fue registrada (0 XP)';
  }

  return {
    valid: true,
    isPunctual,
    xpEarned: isPunctual ? PUNCTUAL_ATTENDANCE_XP : 0,
    message
  };
}

import type { TvNamePrivacy } from '../types/tv-panel-settings.types';

export interface TvTeam {
  id: string;
  name: string;
}

export interface TvMembership {
  user_id: string;
  syndicate_id: string;
  is_active: boolean;
}

export interface TvAttendance {
  student_id: string;
  is_punctual: boolean;
  scanned_ms: number;
  session_id?: string;
  status?: 'active' | 'voided';
}

export interface TvSessionInfo {
  id: string;
  title: string;
  status: string;
  startedMs: number;
  endedMs: number;
  createdMs: number;
  totalStudents: number;
}

export interface TvXPEvent {
  id: string;
  student_id: string;
  xp: number;
  label: string;
  valueName?: string;
  at_ms: number;
  kind: 'ledger' | 'value';
}

export interface TvMember {
  id: string;
  name: string;
  present: boolean;
  punctual: boolean;
  xp: number;
  lastValueName?: string;
}

export interface TvTeamBoard {
  id: string;
  name: string;
  xp: number;
  presentCount: number;
  members: TvMember[];
}

export interface TvFeedItem {
  id: string;
  studentName: string;
  teamName: string | null;
  xp: number;
  label: string;
  at_ms: number;
}

export interface TvActivity {
  id: string;
  title: string;
  valueName: string;
  valueDescription: string;
  xpReward: number;
  xpBonusSession: number;
  isSessionLinked: boolean;
  audienceType?: string;
  audienceReady?: boolean;
  active?: boolean;
}

export interface TvGamingInstance {
  id: string;
  displayName: string;
  mission: string;
  pluginName: string;
  status: string;
  updatedMs: number;
  teamAssignments: Array<{ audited_team_id: string; auditor_team_id: string }>;
}

export function filterVisibleTvActivities(activities: TvActivity[]): TvActivity[] {
  return activities.filter(activity =>
    activity.active === true &&
    activity.audienceReady !== false &&
    (activity.audienceType === undefined || activity.audienceType === 'course')
  );
}

export function filterVisibleTvGaming(
  instances: TvGamingInstance[],
  dayStart: number
): TvGamingInstance[] {
  return instances
    .filter(instance =>
      instance.status !== 'draft' &&
      instance.status !== 'cancelled' &&
      (
        ['open', 'in_review', 'objected', 'resolved'].includes(instance.status) ||
        instance.updatedMs >= dayStart
      )
    )
    .sort((left, right) => right.updatedMs - left.updatedMs)
    .slice(0, 6);
}

export interface TvGamingReward {
  id: string;
  instanceId: string;
  auditedTeamId: string;
  xpDelta: number;
  result: string;
  at_ms: number;
}

export interface TvBoard {
  teams: TvTeamBoard[];
  unassigned: TvMember[];
  totalXP: number;
  presentCount: number;
  feed: TvFeedItem[];
  highlights: TvFeedItem[];
}

export interface TvSessionSummary {
  session: TvSessionInfo;
  presentCount: number;
  punctualCount: number;
  lateCount: number;
  absentCount: number;
  totalXP: number;
  teams: Array<{
    id: string;
    name: string;
    presentCount: number;
    memberCount: number;
    xp: number;
  }>;
  highlights: TvFeedItem[];
}

export function formatTvName(name: string, privacy: TvNamePrivacy): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (privacy === 'full' || words.length < 2) return words.join(' ');
  if (privacy === 'first_initial') {
    const lastInitial = Array.from(words[words.length - 1])[0]?.toLocaleUpperCase('es');
    return `${words[0]} ${lastInitial ?? ''}.`.trim();
  }
  return words
    .map(word => `${Array.from(word)[0]?.toLocaleUpperCase('es') ?? ''}.`)
    .join(' ');
}

const LEDGER_LABELS: Record<string, string> = {
  task: 'Actividad',
  daily_mission: 'Misión diaria',
  mission_reward: 'Recompensa de misión',
  manual_mission: 'Misión',
  proactivity: 'Proactividad',
  configured_value: 'Valor del curso',
  streak_shield: 'Racha',
  gaming_audit: 'Gaming'
};

export function ledgerLabel(sourceType: string): string {
  return LEDGER_LABELS[sourceType] ?? 'XP';
}

/**
 * Une ledger y log de valores sin duplicar eventos que tienen ambas representaciones.
 */
export function mergeXPEvents(
  ledger: Array<{ id: string; student_id: string; delta: number; source_type: string; source_id: string; at_ms: number }>,
  softSkills: Array<{ id: string; student_id: string; skill_type: string; label?: string; xp_earned: number; at_ms: number }>
): TvXPEvent[] {
  const loggedValuesInLedger = new Set(
    ledger
      .filter(entry =>
        entry.source_type === 'proactivity' ||
        entry.source_type === 'configured_value'
      )
      .map(entry => entry.source_id)
  );
  const logsById = new Map(softSkills.map(log => [log.id, log]));
  const events: TvXPEvent[] = [];
  ledger.forEach(entry => {
    if (entry.delta === 0) return;
    const valueName = entry.source_type === 'configured_value'
      ? logsById.get(entry.source_id)?.label ||
        logsById.get(entry.source_id)?.skill_type
      : undefined;
    events.push({
      id: `ledger:${entry.id}`,
      student_id: entry.student_id,
      xp: entry.delta,
      label: valueName || ledgerLabel(entry.source_type),
      ...(valueName ? { valueName } : {}),
      at_ms: entry.at_ms,
      kind: 'ledger'
    });
  });
  softSkills.forEach(log => {
    if (log.xp_earned === 0) return;
    if (loggedValuesInLedger.has(log.id)) return;
    events.push({
      id: `value:${log.id}`,
      student_id: log.student_id,
      xp: log.xp_earned,
      label: log.label || log.skill_type,
      at_ms: log.at_ms,
      kind: 'value'
    });
  });
  return events;
}

export function buildTvBoard(input: {
  teams: TvTeam[];
  memberships: TvMembership[];
  names: Map<string, string>;
  attendance: TvAttendance[];
  events: TvXPEvent[];
  feedLimit?: number;
}): TvBoard {
  const { teams, memberships, names, attendance, events, feedLimit = 12 } = input;
  const attendanceByStudent = new Map<string, TvAttendance>();
  attendance
    .filter(record => record.status !== 'voided')
    .forEach(record => {
    const previous = attendanceByStudent.get(record.student_id);
    if (!previous || record.scanned_ms < previous.scanned_ms) {
      attendanceByStudent.set(record.student_id, record);
    }
    });

  const xpByStudent = new Map<string, number>();
  const latestValueByStudent = new Map<string, { name: string; at_ms: number }>();
  events.forEach(event => {
    xpByStudent.set(event.student_id, (xpByStudent.get(event.student_id) ?? 0) + event.xp);
    if (!event.valueName || event.xp <= 0) return;
    const previous = latestValueByStudent.get(event.student_id);
    if (!previous || event.at_ms >= previous.at_ms) {
      latestValueByStudent.set(event.student_id, {
        name: event.valueName,
        at_ms: event.at_ms
      });
    }
  });

  const teamIds = new Set(teams.map(team => team.id));
  const teamOfStudent = new Map<string, string>();
  memberships.forEach(membership => {
    if (membership.is_active && teamIds.has(membership.syndicate_id)) {
      teamOfStudent.set(membership.user_id, membership.syndicate_id);
    }
  });

  const toMember = (studentId: string): TvMember => {
    const record = attendanceByStudent.get(studentId);
    return {
      id: studentId,
      name: names.get(studentId) ?? 'Estudiante',
      present: Boolean(record),
      punctual: record?.is_punctual ?? false,
      xp: xpByStudent.get(studentId) ?? 0,
      lastValueName: latestValueByStudent.get(studentId)?.name
    };
  };

  const byName = (a: TvMember, b: TvMember) =>
    Number(b.present) - Number(a.present) || b.xp - a.xp || a.name.localeCompare(b.name, 'es');

  const teamBoards: TvTeamBoard[] = teams.map(team => {
    const members = [...teamOfStudent.entries()]
      .filter(([, teamId]) => teamId === team.id)
      .map(([studentId]) => toMember(studentId))
      .sort(byName);
    return {
      id: team.id,
      name: team.name,
      xp: members.reduce((sum, member) => sum + member.xp, 0),
      presentCount: members.filter(member => member.present).length,
      members
    };
  }).sort((a, b) => b.xp - a.xp || b.presentCount - a.presentCount || a.name.localeCompare(b.name, 'es'));

  const unassignedIds = new Set<string>();
  attendanceByStudent.forEach((_, studentId) => {
    if (!teamOfStudent.has(studentId)) unassignedIds.add(studentId);
  });
  xpByStudent.forEach((_, studentId) => {
    if (!teamOfStudent.has(studentId)) unassignedIds.add(studentId);
  });
  const unassigned = [...unassignedIds].map(toMember).sort(byName);

  const teamNameById = new Map(teams.map(team => [team.id, team.name]));
  const toFeedItem = (event: TvXPEvent): TvFeedItem => ({
    id: event.id,
    studentName: names.get(event.student_id) ?? 'Estudiante',
    teamName: teamNameById.get(teamOfStudent.get(event.student_id) ?? '') ?? null,
    xp: event.xp,
    label: event.label,
    at_ms: event.at_ms
  });
  const feed = [...events]
    .sort((a, b) => b.at_ms - a.at_ms)
    .slice(0, feedLimit)
    .map(toFeedItem);
  const highlights = [...events]
    .filter(event => event.xp > 0)
    .sort((a, b) => b.xp - a.xp || b.at_ms - a.at_ms)
    .slice(0, 3)
    .map(toFeedItem);

  return {
    teams: teamBoards,
    unassigned,
    totalXP: [...xpByStudent.values()].reduce((sum, value) => sum + value, 0),
    presentCount: attendanceByStudent.size,
    feed,
    highlights
  };
}

export function buildTvSessionSummary(
  session: TvSessionInfo,
  attendance: TvAttendance[],
  board: TvBoard
): TvSessionSummary {
  const sessionAttendance = new Map<string, TvAttendance>();
  attendance
    .filter(record => record.session_id === session.id && record.status !== 'voided')
    .sort((a, b) => a.scanned_ms - b.scanned_ms)
    .forEach(record => {
      if (!sessionAttendance.has(record.student_id)) {
        sessionAttendance.set(record.student_id, record);
      }
    });

  const teams = board.teams.map(team => ({
    id: team.id,
    name: team.name,
    presentCount: team.members.filter(member => sessionAttendance.has(member.id)).length,
    memberCount: team.members.length,
    xp: team.xp
  }));
  if (board.unassigned.length > 0) {
    teams.push({
      id: 'unassigned',
      name: 'Sin equipo',
      presentCount: board.unassigned.filter(member => sessionAttendance.has(member.id)).length,
      memberCount: board.unassigned.length,
      xp: board.unassigned.reduce((total, member) => total + member.xp, 0)
    });
  }

  const punctualCount = [...sessionAttendance.values()]
    .filter(record => record.is_punctual).length;
  const presentCount = sessionAttendance.size;

  return {
    session,
    presentCount,
    punctualCount,
    lateCount: presentCount - punctualCount,
    absentCount: Math.max(0, session.totalStudents - presentCount),
    totalXP: board.totalXP,
    teams,
    highlights: board.highlights
  };
}

function csvCell(value: string | number, protectFormula = typeof value === 'string'): string {
  let text = String(value);
  if (protectFormula && /^[\t\r ]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function buildTvSessionSummaryCsv(
  courseName: string,
  summary: TvSessionSummary,
  privacy: TvNamePrivacy
): string {
  const formatDate = (time: number) => new Date(time).toLocaleDateString('es-BO');
  const formatTime = (time: number) => new Date(time).toLocaleTimeString('es-BO', {
    hour: '2-digit',
    minute: '2-digit'
  });
  const rows: Array<Array<string | number>> = [
    ['Resumen del día'],
    ['Curso', courseName],
    ['Sesión', summary.session.title],
    ['Fecha', formatDate(summary.session.endedMs || summary.session.startedMs)],
    ['Inicio', formatTime(summary.session.startedMs)],
    ['Cierre', formatTime(summary.session.endedMs)],
    ['Asistencia', `${summary.presentCount} de ${summary.session.totalStudents}`],
    ['Puntuales', summary.punctualCount],
    ['Tardíos', summary.lateCount],
    ['Ausentes', summary.absentCount],
    ['XP ganado hoy', summary.totalXP],
    [],
    ['XP por equipo'],
    ['Equipo', 'Presentes en sesión', 'Integrantes', 'XP ganado hoy'],
    ...summary.teams.map(team => [
      team.name,
      team.presentCount,
      team.memberCount,
      team.xp
    ]),
    [],
    ['Mejores momentos'],
    ['Estudiante', 'Equipo', 'Evento', 'XP', 'Hora'],
    ...summary.highlights.map(item => [
      formatTvName(item.studentName, privacy),
      item.teamName ?? 'Sin equipo',
      item.label,
      item.xp,
      formatTime(item.at_ms)
    ])
  ];

  return `\uFEFF${rows.map(row => row.map(value => csvCell(value)).join(',')).join('\r\n')}`;
}

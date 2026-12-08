import { useEffect, useMemo, useState } from 'react';
import {
  Timestamp,
  collection,
  collectionGroup,
  documentId,
  getDocs,
  onSnapshot,
  query,
  where,
  type DocumentData,
  type Query
} from 'firebase/firestore';
import { db } from '../config/firebase';
import {
  buildTvBoard,
  filterVisibleTvActivities,
  filterVisibleTvGaming,
  mergeXPEvents,
  type TvActivity,
  type TvAttendance,
  type TvGamingInstance,
  type TvGamingReward,
  type TvMembership,
  type TvSessionInfo,
  type TvTeam
} from '../utils/tv-panel';

interface SessionInfo extends TvSessionInfo {
  qrToken: string;
  sessionCode: string;
}

const startOfToday = () => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

const dateKey = (time: number) => {
  const date = new Date(time);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const toMs = (value: unknown): number =>
  value instanceof Timestamp ? value.toMillis() : 0;

function useLiveQuery<T>(
  build: (() => Query<DocumentData>) | null,
  key: string,
  map: (id: string, data: DocumentData) => T
) {
  const [state, setState] = useState<{ key: string; rows: T[]; error: boolean }>({
    key: '',
    rows: [],
    error: false
  });

  useEffect(() => {
    if (!build) return;
    return onSnapshot(
      build(),
      snapshot => setState({
        key,
        rows: snapshot.docs.map(item => map(item.id, item.data())),
        error: false
      }),
      error => {
        console.error(`Panel TV: error de suscripción (${key})`, error);
        setState({ key, rows: [], error: true });
      }
    );
    // build y map son estables por key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return build && state.key === key ? state : { key, rows: [] as T[], error: false };
}

export function useTvPanel(courseId: string | undefined) {
  const [dayStart, setDayStart] = useState(startOfToday);
  const [names, setNames] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    const timer = window.setInterval(() => {
      const today = startOfToday();
      setDayStart(current => (current === today ? current : today));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const enabled = Boolean(courseId);
  const sinceKey = `${courseId}:${dayStart}`;

  const sessions = useLiveQuery<SessionInfo>(
    enabled ? () => query(collection(db, 'class_sessions'), where('course_id', '==', courseId)) : null,
    `sessions:${courseId}`,
    (id, data) => ({
      id,
      title: String(data.title ?? 'Clase'),
      status: String(data.status ?? ''),
      startedMs: toMs(data.started_at),
      endedMs: toMs(data.ended_at),
      qrToken: String(data.qr_token ?? ''),
      sessionCode: String(data.session_code ?? ''),
      createdMs: toMs(data.created_at),
      totalStudents: Number(data.total_students ?? 0)
    })
  );

  const todaySessions = useMemo(() => {
    const list = sessions.rows.filter(session =>
      session.status === 'active' ||
      (session.startedMs || session.createdMs) >= dayStart
    );
    return list.sort((a, b) =>
      Number(b.status === 'active') - Number(a.status === 'active') ||
      Number(b.status === 'ended') - Number(a.status === 'ended') ||
      (b.startedMs || b.createdMs) - (a.startedMs || a.createdMs)
    );
  }, [sessions.rows, dayStart]);

  const sessionIds = todaySessions.slice(0, 30).map(session => session.id);
  const sessionKey = sessionIds.join(',');

  const attendance = useLiveQuery<TvAttendance>(
    sessionIds.length > 0
      ? () => query(collection(db, 'attendance_records'), where('session_id', 'in', sessionIds))
      : null,
    `attendance:${sessionKey}`,
    (_id, data) => ({
      student_id: String(data.student_id),
      is_punctual: Boolean(data.is_punctual),
      scanned_ms: toMs(data.scanned_at),
      session_id: String(data.session_id ?? ''),
      status: data.status === 'voided' ? 'voided' : 'active'
    })
  );

  const teams = useLiveQuery<TvTeam & { active: boolean }>(
    enabled ? () => query(collection(db, 'syndicates'), where('course_id', '==', courseId)) : null,
    `teams:${courseId}`,
    (id, data) => ({ id, name: String(data.name ?? 'Equipo'), active: data.is_active !== false })
  );

  const memberships = useLiveQuery<TvMembership>(
    enabled ? () => query(collectionGroup(db, 'course_teams'), where('course_id', '==', courseId)) : null,
    `memberships:${courseId}`,
    (_id, data) => ({
      user_id: String(data.user_id),
      syndicate_id: String(data.syndicate_id),
      is_active: data.is_active !== false
    })
  );

  const ledger = useLiveQuery(
    enabled
      ? () => query(
          collection(db, 'course_xp_ledger'),
          where('course_id', '==', courseId),
          where('created_at', '>=', Timestamp.fromMillis(dayStart))
        )
      : null,
    `ledger:${sinceKey}`,
    (id, data) => ({
      id,
      student_id: String(data.student_id),
      delta: Number(data.delta ?? 0),
      source_type: String(data.source_type ?? ''),
      source_id: String(data.source_id ?? ''),
      at_ms: toMs(data.created_at)
    })
  );

  const softSkills = useLiveQuery(
    enabled
      ? () => query(
          collection(db, 'soft_skills_log'),
          where('course_id', '==', courseId),
          where('granted_at', '>=', Timestamp.fromMillis(dayStart))
        )
      : null,
    `soft:${sinceKey}`,
    (id, data) => ({
      id,
      student_id: String(data.student_id),
      skill_type: String(data.skill_type ?? ''),
      label: data.skill_name_snapshot ? String(data.skill_name_snapshot) : undefined,
      xp_earned: Number(data.xp_earned ?? 0),
      at_ms: toMs(data.granted_at)
    })
  );

  const activities = useLiveQuery<TvActivity>(
    enabled
      ? () => query(
          collection(db, 'daily_missions'),
          where('course_id', '==', courseId),
          where('day_date', '==', dateKey(dayStart))
        )
      : null,
    `activities:${courseId}:${dayStart}`,
    (id, data) => ({
      id,
      title: String(data.title ?? 'Actividad'),
      valueName: String(data.value_name_snapshot ?? data.value_tag ?? 'Valor'),
      valueDescription: String(data.description ?? ''),
      xpReward: Number(data.xp_reward ?? 0),
      xpBonusSession: Number(data.xp_bonus_session ?? 0),
      isSessionLinked: Boolean(data.is_session_linked),
      audienceType: String(data.audience_type ?? 'course'),
      audienceReady: data.audience_ready !== false,
      active: data.is_active === true
    })
  );

  const gamingInstances = useLiveQuery<TvGamingInstance>(
    enabled
      ? () => query(collection(db, 'gaming_plugin_instances'), where('course_id', '==', courseId))
      : null,
    `gaming:${courseId}`,
    (id, data) => ({
      id,
      displayName: String(data.display_name ?? 'Reto de gaming'),
      mission: String(data.mission ?? ''),
      pluginName: String(data.plugin_snapshot?.name ?? 'Gaming'),
      status: String(data.status ?? 'draft'),
      updatedMs: toMs(data.updated_at),
      teamAssignments: Array.isArray(data.team_assignments)
        ? data.team_assignments as Array<{ audited_team_id: string; auditor_team_id: string }>
        : []
    })
  );

  const gamingRewards = useLiveQuery<TvGamingReward>(
    enabled
      ? () => query(
          collectionGroup(db, 'rewards'),
          where('course_id', '==', courseId),
          where('created_at', '>=', Timestamp.fromMillis(dayStart))
        )
      : null,
    `gaming-rewards:${sinceKey}`,
    (_id, data) => {
      const instanceId = String(data.instance_id ?? '');
      const auditedTeamId = String(data.audited_team_id ?? '');
      return {
        id: `${instanceId}/${auditedTeamId}`,
        instanceId,
        auditedTeamId,
        xpDelta: Number(data.xp_delta ?? 0),
        result: String(data.result ?? ''),
        at_ms: toMs(data.created_at)
      };
    }
  );

  const events = useMemo(
    () => mergeXPEvents(ledger.rows, softSkills.rows),
    [ledger.rows, softSkills.rows]
  );

  const neededIds = useMemo(() => {
    const ids = new Set<string>();
    memberships.rows.forEach(item => item.is_active && ids.add(item.user_id));
    attendance.rows.forEach(item => ids.add(item.student_id));
    events.forEach(item => ids.add(item.student_id));
    return [...ids].sort();
  }, [memberships.rows, attendance.rows, events]);
  const neededKey = neededIds.join(',');

  useEffect(() => {
    const missing = neededIds.filter(id => !names.has(id));
    if (missing.length === 0) return;
    let active = true;
    void (async () => {
      const found = new Map<string, string>();
      for (let index = 0; index < missing.length; index += 10) {
        const chunk = missing.slice(index, index + 10);
        try {
          const snapshot = await getDocs(query(collection(db, 'users'), where(documentId(), 'in', chunk)));
          snapshot.docs.forEach(item => found.set(item.id, String(item.data().name ?? 'Estudiante')));
        } catch (error) {
          console.error('Panel TV: no se pudieron cargar nombres', error);
        }
      }
      if (active && found.size > 0) {
        setNames(current => new Map([...current, ...found]));
      }
    })();
    return () => { active = false; };
    // names se compara por contenido a través de neededKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [neededKey]);

  const board = useMemo(() => buildTvBoard({
    teams: teams.rows.filter(team => team.active),
    memberships: memberships.rows,
    names,
    attendance: attendance.rows,
    events
  }), [teams.rows, memberships.rows, names, attendance.rows, events]);

  const activeSession = todaySessions.find(session => session.status === 'active') ?? todaySessions[0] ?? null;
  const todaysActivities = filterVisibleTvActivities(activities.rows);
  const currentGaming = filterVisibleTvGaming(gamingInstances.rows, dayStart);
  const todaysGamingRewards = [...gamingRewards.rows]
    .sort((left, right) => right.at_ms - left.at_ms)
    .slice(0, 8);
  const failed = [
    sessions, attendance, teams, memberships, ledger, softSkills,
    activities, gamingInstances, gamingRewards
  ].some(source => source.error);

  return {
    board,
    activeSession,
    sessions: todaySessions,
    sessionAttendance: attendance.rows,
    sessionCount: todaySessions.length,
    failed,
    dayStart,
    activities: todaysActivities,
    gamingInstances: currentGaming,
    gamingRewards: todaysGamingRewards
  };
}

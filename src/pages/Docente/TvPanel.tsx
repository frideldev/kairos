import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  Eye,
  EyeOff,
  LockKeyhole,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  Radio,
  QrCode,
  Settings2,
  Sparkles,
  Sun,
  Swords,
  Trophy,
  Users,
  X
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { courseService } from '../../services/course.service';
import { useTvPanel } from '../../hooks/useTvPanel';
import { useTvPanelSettings } from '../../hooks/useTvPanelSettings';
import type {
  TvActivity,
  TvFeedItem,
  TvGamingInstance,
  TvGamingReward,
  TvMember
} from '../../utils/tv-panel';
import {
  buildTvSessionSummary,
  buildTvSessionSummaryCsv,
  formatTvName
} from '../../utils/tv-panel';
import type { TvNamePrivacy, TvPanelSection } from '../../types/tv-panel-settings.types';
import './TvPanel.css';

const ROTATION_INTERVAL_MS = 25_000;
const NO_FEED_IDS = new Set<string>();

const VIEWS = [
  { id: 'teams', label: 'Equipos', icon: Users },
  { id: 'ranking', label: 'Ranking', icon: Trophy },
  { id: 'activity', label: 'Actividad', icon: Sparkles },
  { id: 'challenges', label: 'Retos y gaming', icon: Swords },
  { id: 'qr', label: 'Asistencia QR', icon: QrCode }
] as const;

const SECTION_LABELS: Record<TvPanelSection, string> = {
  teams: 'Equipos y asistencia',
  ranking: 'Ranking del día',
  activity: 'Actividad y XP reciente',
  challenges: 'Actividades y gaming',
  qr: 'Código QR de asistencia'
};

const GAMING_STATUS: Record<string, string> = {
  open: 'En juego',
  in_review: 'En revisión',
  objected: 'Con objeción',
  resolved: 'Resuelto',
  closed: 'Finalizado'
};

const REWARD_RESULT: Record<string, string> = {
  accepted: 'Auditoría aceptada',
  objection_accepted: 'Objeción aceptada',
  objection_founded: 'Objeción fundada',
  objection_unfounded: 'Objeción no fundada'
};

const formatTime = (ms: number) =>
  new Date(ms).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' });

const formatXP = (xp: number) => `${xp > 0 ? '+' : ''}${xp} XP`;

function MemberRow({ member, privacy }: { member: TvMember; privacy: TvNamePrivacy }) {
  const state = !member.present ? 'Ausente' : member.punctual ? 'Puntual' : 'Tarde';
  return (
    <li className={`tv-member${member.present ? '' : ' tv-member-absent'}`}>
      <span className={`tv-dot tv-dot-${!member.present ? 'off' : member.punctual ? 'ok' : 'late'}`} aria-hidden="true" />
      <span className="tv-member-name">{formatTvName(member.name, privacy)}</span>
      <span className={`tv-member-status${member.present ? (member.punctual ? ' tv-member-punctual' : ' tv-member-late') : ''}`}>
        {state}
      </span>
      {member.xp !== 0 && <span className="tv-member-xp">{formatXP(member.xp)}</span>}
    </li>
  );
}

function FeedList({
  items,
  newIds,
  privacy
}: {
  items: TvFeedItem[];
  newIds: Set<string>;
  privacy: TvNamePrivacy;
}) {
  if (items.length === 0) {
    return <p className="tv-feed-empty">El XP ganado en clase aparecerá aquí en tiempo real.</p>;
  }

  return (
    <ol className="tv-feed-list" aria-live="polite">
      {items.map(item => (
        <li key={item.id} className={`tv-feed-item${newIds.has(item.id) ? ' tv-feed-item-new' : ''}`}>
          <span className="tv-feed-xp">{formatXP(item.xp)}</span>
          <span className="tv-feed-text">
            <strong>{formatTvName(item.studentName, privacy)}</strong>
            <span>{item.teamName ? `${item.teamName} · ` : ''}{item.label}</span>
          </span>
          <time className="tv-feed-time">{formatTime(item.at_ms)}</time>
        </li>
      ))}
    </ol>
  );
}

function ChallengesView({
  activities,
  gamingInstances,
  gamingRewards,
  teams
}: {
  activities: TvActivity[];
  gamingInstances: TvGamingInstance[];
  gamingRewards: TvGamingReward[];
  teams: Array<{ id: string; name: string }>;
}) {
  const teamNames = new Map(teams.map(team => [team.id, team.name]));

  return (
    <section className="tv-challenges" aria-label="Actividades y gaming del día">
      <div className="tv-challenge-column">
        <h3 className="tv-challenge-heading"><Sparkles aria-hidden="true" />Actividades de hoy</h3>
        {activities.length === 0
          ? <p className="tv-feed-empty">No hay actividades generales programadas para hoy.</p>
          : (
            <ul className="tv-challenge-list">
              {activities.map(activity => (
                <li key={activity.id} className="tv-challenge-card">
                  <div className="tv-challenge-card-head">
                    <strong>{activity.title}</strong>
                    <span className="tv-challenge-xp">{activity.xpReward} XP</span>
                  </div>
                  <span className="tv-challenge-value">Valor: {activity.valueName}</span>
                  <span className="tv-activity-timing">
                    {activity.isSessionLinked ? 'Vinculada a la sesión QR' : 'Disponible hoy'}
                  </span>
                  {activity.valueDescription && <p>{activity.valueDescription}</p>}
                  {activity.xpBonusSession > 0 && (
                    <span className="tv-challenge-bonus">
                      +{activity.xpBonusSession} XP adicional en clase
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
      </div>

      <div className="tv-challenge-column">
        <h3 className="tv-challenge-heading"><Swords aria-hidden="true" />Gaming</h3>
        {gamingInstances.length === 0
          ? <p className="tv-feed-empty">No hay retos de gaming activos o actualizados hoy.</p>
          : (
            <ul className="tv-challenge-list">
              {gamingInstances.map(instance => (
                <li key={instance.id} className="tv-challenge-card">
                  <div className="tv-challenge-card-head">
                    <strong>{instance.displayName}</strong>
                    <span className={`tv-gaming-status tv-gaming-${instance.status}`}>
                      {GAMING_STATUS[instance.status] ?? instance.status}
                    </span>
                  </div>
                  <span className="tv-challenge-value">{instance.pluginName}</span>
                  {instance.mission && <p>{instance.mission}</p>}
                  {instance.teamAssignments.length > 0 && (
                    <ul className="tv-gaming-pairs">
                      {instance.teamAssignments.map(assignment => (
                        <li key={`${instance.id}:${assignment.audited_team_id}`}>
                          <span>{teamNames.get(assignment.audited_team_id) ?? 'Equipo'} presenta</span>
                          <span>{teamNames.get(assignment.auditor_team_id) ?? 'Equipo'} audita</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}

        <h4 className="tv-rewards-heading">XP de gaming otorgado hoy</h4>
        {gamingRewards.length === 0
          ? <p className="tv-feed-empty">Los resultados auditados aparecerán aquí.</p>
          : (
            <ol className="tv-gaming-rewards">
              {gamingRewards.map(reward => (
                <li key={reward.id}>
                  <span>
                    <strong>{teamNames.get(reward.auditedTeamId) ?? 'Equipo'}</strong>
                    <small>{REWARD_RESULT[reward.result] ?? 'Resultado auditado'}</small>
                  </span>
                  <strong className="tv-challenge-xp">+{reward.xpDelta} XP</strong>
                </li>
              ))}
            </ol>
          )}
      </div>
    </section>
  );
}

export default function TvPanel() {
  const { courseId } = useParams<{ courseId: string }>();
  const { user } = useAuth();
  const {
    board,
    activeSession,
    sessions,
    sessionAttendance,
    failed,
    activities,
    gamingInstances,
    gamingRewards
  } = useTvPanel(courseId);
  const {
    settings,
    loading: settingsLoading,
    saving: settingsSaving,
    error: settingsError,
    saveSettings
  } = useTvPanelSettings(courseId, user?.uid);
  const [courseName, setCourseName] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [fullscreen, setFullscreen] = useState(Boolean(document.fullscreenElement));
  const [viewId, setViewId] = useState<TvPanelSection>('teams');
  const [autoRotate, setAutoRotate] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [lightTheme, setLightTheme] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [summarySessionId, setSummarySessionId] = useState<string | null>(null);
  const [dismissedSummaryIds, setDismissedSummaryIds] = useState<Set<string>>(() => new Set());
  const [frozen, setFrozen] = useState<{ snapshot: {
    board: typeof board;
    activeSession: typeof activeSession;
    activities: typeof activities;
    gamingInstances: typeof gamingInstances;
    gamingRewards: typeof gamingRewards;
    sessionAttendance: typeof sessionAttendance;
    failed: boolean;
    qrState: { token: string; image: string | null; error: boolean };
  }; at: number } | null>(null);
  const [qrState, setQrState] = useState<{ token: string; image: string | null; error: boolean }>({
    token: '',
    image: null,
    error: false
  });
  const [newFeedIds, setNewFeedIds] = useState<Set<string>>(() => new Set());
  const knownFeedIds = useRef(new Set<string>());
  const feedInitialized = useRef(false);
  const feedAnimationTimer = useRef<number | null>(null);
  const summaryDialogRef = useRef<HTMLDialogElement>(null);
  const liveSnapshot = useMemo(() => ({
    board,
    activeSession,
    activities,
    gamingInstances,
    gamingRewards,
    sessionAttendance,
    failed,
    qrState
  }), [board, activeSession, activities, gamingInstances, gamingRewards, sessionAttendance, failed, qrState]);
  const displaySnapshot = frozen?.snapshot ?? liveSnapshot;
  const displayedNewFeedIds = frozen ? NO_FEED_IDS : newFeedIds;
  const visibleViews = useMemo(
    () => VIEWS.filter(view => settings.visible_sections[view.id]),
    [settings.visible_sections]
  );
  const currentView = visibleViews.find(view => view.id === viewId) ?? visibleViews[0] ?? VIEWS[0];
  const currentViewIndex = Math.max(0, visibleViews.findIndex(view => view.id === currentView.id));
  const ViewIcon = currentView.icon;
  const currentSessionPresentCount = useMemo(() => {
    const sessionId = displaySnapshot.activeSession?.id;
    if (!sessionId) return 0;
    return new Set(
      displaySnapshot.sessionAttendance
        .filter(record => record.session_id === sessionId && record.status !== 'voided')
        .map(record => record.student_id)
    ).size;
  }, [displaySnapshot.activeSession?.id, displaySnapshot.sessionAttendance]);
  const autoSummarySessionId = !frozen &&
    activeSession?.status === 'ended' &&
    !dismissedSummaryIds.has(activeSession.id)
    ? activeSession.id
    : null;
  const shownSummarySessionId = summarySessionId ?? autoSummarySessionId;
  const summarySession = sessions.find(session => session.id === shownSummarySessionId) ?? null;
  const sessionSummary = useMemo(
    () => summarySession
      ? buildTvSessionSummary(summarySession, sessionAttendance, board)
      : null,
    [summarySession, sessionAttendance, board]
  );

  useEffect(() => {
    if (!courseId) return;
    let active = true;
    courseService.getById(courseId)
      .then(course => { if (active) setCourseName(course?.name ?? ''); })
      .catch(error => console.error('Panel TV: no se pudo cargar el curso', error));
    return () => { active = false; };
  }, [courseId]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('fullscreenchange', onChange);
    };
  }, []);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      setReducedMotion(query.matches);
      if (query.matches) setAutoRotate(false);
    };
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!activeSession?.qrToken) return;

    let active = true;
    QRCode.toDataURL(activeSession.qrToken, {
      width: 720,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: '#07111b', light: '#ffffff' }
    }).then(image => {
      if (active) setQrState({ token: activeSession.qrToken, image, error: false });
    }).catch(error => {
      console.error('Panel TV: no se pudo generar el QR de asistencia', error);
      if (active) setQrState({ token: activeSession.qrToken, image: null, error: true });
    });

    return () => { active = false; };
  }, [activeSession?.qrToken]);

  useEffect(() => {
    const dialog = summaryDialogRef.current;
    if (!dialog) return;
    if (sessionSummary && !dialog.open) dialog.showModal();
    else if (!sessionSummary && dialog.open) dialog.close();
  }, [sessionSummary]);

  useEffect(() => {
    const incoming = board.feed
      .map(item => item.id)
      .filter(id => !knownFeedIds.current.has(id));

    board.feed.forEach(item => knownFeedIds.current.add(item.id));
    if (!feedInitialized.current) {
      feedInitialized.current = true;
      return;
    }
    if (incoming.length === 0) return;

    setNewFeedIds(new Set(incoming));
    if (feedAnimationTimer.current) window.clearTimeout(feedAnimationTimer.current);
    feedAnimationTimer.current = window.setTimeout(() => {
      setNewFeedIds(new Set());
      feedAnimationTimer.current = null;
    }, 2600);
  }, [board.feed]);

  useEffect(() => () => {
    if (feedAnimationTimer.current) window.clearTimeout(feedAnimationTimer.current);
  }, []);

  useEffect(() => {
    if (!autoRotate || reducedMotion || frozen || visibleViews.length < 2) return;
    const timer = window.setInterval(
      () => setViewId(current => {
        const index = visibleViews.findIndex(view => view.id === current);
        return visibleViews[(index + 1 + visibleViews.length) % visibleViews.length].id;
      }),
      ROTATION_INTERVAL_MS
    );
    return () => window.clearInterval(timer);
  }, [autoRotate, reducedMotion, frozen, visibleViews]);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen?.();
    }
  };

  const changeView = (step: number) => {
    const index = visibleViews.findIndex(view => view.id === currentView.id);
    setViewId(visibleViews[(index + step + visibleViews.length) % visibleViews.length].id);
  };

  const rankedMembers = useMemo(
    () => [...displaySnapshot.board.teams.flatMap(team => team.members), ...displaySnapshot.board.unassigned]
      .filter(member => member.xp > 0)
      .sort((a, b) => b.xp - a.xp || a.name.localeCompare(b.name, 'es')),
    [displaySnapshot.board.teams, displaySnapshot.board.unassigned]
  );

  const topXP = displaySnapshot.board.teams[0]?.xp ?? 0;
  const qrPending = activeSession?.status === 'active' &&
    qrState.token !== activeSession.qrToken;

  const changeSettings = (next: typeof settings) => {
    void saveSettings(next);
  };

  const toggleSection = (section: TvPanelSection, visible: boolean) => {
    if (!visible && Object.values(settings.visible_sections).filter(Boolean).length === 1) return;
    changeSettings({
      ...settings,
      visible_sections: { ...settings.visible_sections, [section]: visible }
    });
  };

  const toggleFreeze = () => {
    setFrozen(current => current
      ? null
      : { snapshot: liveSnapshot, at: Date.now() });
  };

  const exportSummary = () => {
    if (!sessionSummary || failed) return;
    const date = new Date(sessionSummary.session.endedMs || sessionSummary.session.startedMs);
    const dateKey = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0')
    ].join('-');
    const blob = new Blob(
      [buildTvSessionSummaryCsv(courseName || 'Curso', sessionSummary, settings.privacy_mode)],
      { type: 'text/csv;charset=utf-8' }
    );
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `resumen-panel-tv-${dateKey}.csv`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => window.URL.revokeObjectURL(url), 0);
  };

  return (
    <main className={`tv${lightTheme ? ' tv-light' : ''}`}>
      <header className="tv-header">
        <div className="tv-brand">
          <img src="/isotipo.png" alt="" className="tv-logo" />
          <div>
            <h1 className="tv-title">{courseName || 'Panel de clase'}</h1>
            <p className="tv-subtitle">
              {displaySnapshot.activeSession ? displaySnapshot.activeSession.title : 'Sin sesión de clase hoy'}
            </p>
          </div>
        </div>

        <div className="tv-stats" role="group" aria-label="Resumen del día">
          <span className="tv-chip">
            <Radio className={displaySnapshot.activeSession?.status === 'active' ? 'tv-live' : ''} aria-hidden="true" />
            {displaySnapshot.activeSession?.status === 'active' ? 'En vivo' : 'Sesión cerrada'}
          </span>
          <span className="tv-chip"><Users aria-hidden="true" />{displaySnapshot.board.presentCount} presentes</span>
          <span className="tv-chip"><Sparkles aria-hidden="true" />{displaySnapshot.board.totalXP} XP hoy</span>
          <span className="tv-chip"><Clock3 aria-hidden="true" />{formatTime(frozen?.at ?? now)}</span>
        </div>

        <div className="tv-actions">
          <Link to={`/docente/cursos/${courseId}`} className="tv-btn" aria-label="Volver al curso">
            <ArrowLeft aria-hidden="true" />
          </Link>
          <button
            type="button"
            className="tv-btn"
            onClick={() => setLightTheme(theme => !theme)}
            aria-label={lightTheme ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro'}
          >
            {lightTheme ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
          </button>
          <button
            type="button"
            className="tv-btn"
            onClick={toggleFullscreen}
            aria-label={fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
          >
            {fullscreen ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
          </button>
          {displaySnapshot.activeSession?.status === 'ended' && (
            <button
              type="button"
              className="tv-btn"
              onClick={() => setSummarySessionId(displaySnapshot.activeSession?.id ?? null)}
              aria-label="Abrir resumen del día"
            >
              <ClipboardList aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      {displaySnapshot.failed && (
        <p className="tv-alert" role="alert">
          Se perdió la conexión con algunos datos en vivo. Se reintentará automáticamente.
        </p>
      )}

      {settingsError && (
        <p className="tv-alert" role="alert">
          No se pudo sincronizar la configuración: {settingsError}
        </p>
      )}

      <div className="tv-control-bar">
        <button
          type="button"
          className={`tv-btn tv-control-button${frozen ? ' tv-control-active' : ''}`}
          onClick={toggleFreeze}
          disabled={!frozen && qrPending}
          aria-pressed={Boolean(frozen)}
          title={!frozen && qrPending ? 'Espera a que el código QR termine de prepararse.' : undefined}
        >
          {frozen ? <Play aria-hidden="true" />           : <LockKeyhole aria-hidden="true" />}
          <span>{frozen ? 'Reanudar en vivo' : 'Congelar pantalla'}</span>
        </button>
        <button
          type="button"
          className="tv-btn tv-control-button"
          onClick={() => setSettingsOpen(open => !open)}
          aria-expanded={settingsOpen}
          aria-controls="tv-settings"
          disabled={settingsLoading}
        >
          <Settings2 aria-hidden="true" />
          <span>Privacidad y vistas</span>
        </button>
      </div>

      {frozen && (
        <p className="tv-frozen-banner" role="status">
          <LockKeyhole aria-hidden="true" />
          Pantalla congelada a las {formatTime(frozen.at)}. Los datos se actualizarán al reanudar.
        </p>
      )}

      {settingsOpen && (
        <section id="tv-settings" className="tv-settings" aria-label="Configuración del Panel TV">
          <div className="tv-settings-heading">
            <div>
              <h2>Privacidad y vistas</h2>
              <p>Estos ajustes se guardan para este curso y se sincronizan entre pantallas.</p>
            </div>
            {settingsSaving && <span className="tv-settings-saving">Guardando…</span>}
          </div>
          <label className="tv-setting-privacy">
            <span><Eye aria-hidden="true" />Nombres de estudiantes</span>
            <select
              value={settings.privacy_mode}
              disabled={settingsSaving}
              onChange={event => changeSettings({
                ...settings,
                privacy_mode: event.target.value as TvNamePrivacy
              })}
            >
              <option value="first_initial">Nombre + inicial del apellido (recomendado)</option>
              <option value="initials">Solo iniciales</option>
              <option value="full">Nombre completo</option>
            </select>
          </label>
          <fieldset className="tv-setting-sections">
            <legend>Vistas que se proyectan</legend>
            {VIEWS.map(view => (
              <label key={view.id}>
                <input
                  type="checkbox"
                  checked={settings.visible_sections[view.id]}
                  disabled={
                    settingsSaving ||
                    (settings.visible_sections[view.id] &&
                      Object.values(settings.visible_sections).filter(Boolean).length === 1)
                  }
                  onChange={event => toggleSection(view.id, event.target.checked)}
                />
                <span>{SECTION_LABELS[view.id]}</span>
              </label>
            ))}
          </fieldset>
          <p className="tv-settings-privacy-note">
            <EyeOff aria-hidden="true" />
            Por defecto se ocultan los apellidos. La congelación solo dura mientras esta pantalla permanezca abierta.
          </p>
        </section>
      )}

      <section className="tv-stage" aria-label={`Vista ${currentViewIndex + 1} de ${visibleViews.length}: ${currentView.label}`}>
        <div className="tv-view-head">
          <h2 className="tv-view-title"><ViewIcon aria-hidden="true" />{currentView.label}</h2>
          <div className="tv-rotation">
            {reducedMotion && <span className="tv-motion-note">Rotación pausada por movimiento reducido</span>}
            {frozen && <span className="tv-motion-note">Rotación pausada: pantalla congelada</span>}
            <button
              type="button"
              className="tv-btn tv-rotation-toggle"
              onClick={() => setAutoRotate(value => !value)}
              disabled={reducedMotion || frozen !== null || visibleViews.length < 2}
              aria-label={autoRotate ? 'Pausar rotación automática' : 'Iniciar rotación automática'}
              aria-pressed={autoRotate}
            >
              {autoRotate ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="tv-btn"
              onClick={() => changeView(-1)}
              aria-label="Vista anterior"
              disabled={visibleViews.length < 2}
            >
              <ChevronLeft aria-hidden="true" />
            </button>
            <span className="tv-view-count">{currentViewIndex + 1} / {visibleViews.length}</span>
            <button
              type="button"
              className="tv-btn"
              onClick={() => changeView(1)}
              aria-label="Vista siguiente"
              disabled={visibleViews.length < 2}
            >
              <ChevronRight aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className={`tv-projection-layout${settings.visible_sections.qr && currentView.id !== 'qr' ? ' tv-projection-with-qr' : ''}`}>
          <div key={currentView.id} className="tv-view-content">
          {currentView.id === 'teams' && (
              <section className="tv-teams" aria-label="Equipos y asistencia registrada">
                {displaySnapshot.board.teams.length === 0 && (
                  <div className="tv-empty"><Users aria-hidden="true" /><p>Aún no hay equipos en este curso.</p></div>
                )}
                {displaySnapshot.board.teams.map((team, index) => (
                  <article key={team.id} className={`tv-team${index === 0 && topXP > 0 ? ' tv-team-lead' : ''}`}>
                    <div className="tv-team-head">
                      <h3 className="tv-team-name">
                        {index === 0 && topXP > 0 && <Trophy aria-hidden="true" />}
                        {team.name}
                      </h3>
                      <span className={`tv-team-xp${displayedNewFeedIds.size > 0 ? ' tv-xp-bump' : ''}`}>{team.xp} XP</span>
                    </div>
                    <p className="tv-team-meta">{team.presentCount} de {team.members.length} presentes</p>
                    <ul className="tv-members">
                      {team.members.map(member => <MemberRow key={member.id} member={member} privacy={settings.privacy_mode} />)}
                    </ul>
                  </article>
                ))}
                {displaySnapshot.board.unassigned.length > 0 && (
                  <article className="tv-team">
                    <div className="tv-team-head"><h3 className="tv-team-name">Sin equipo</h3></div>
                    <ul className="tv-members">
                      {displaySnapshot.board.unassigned.map(member => <MemberRow key={member.id} member={member} privacy={settings.privacy_mode} />)}
                    </ul>
                  </article>
                )}
              </section>
          )}

          {currentView.id === 'ranking' && (
            <section className="tv-ranking" aria-label="Ranking de XP del día">
              <ol className="tv-ranking-teams">
                {displaySnapshot.board.teams.map((team, index) => (
                  <li key={team.id} className={`tv-ranking-team${index === 0 && team.xp > 0 ? ' tv-ranking-lead' : ''}`}>
                    <span className="tv-rank-number">{index + 1}</span>
                    <span className="tv-ranking-name">{team.name}</span>
                    <span className="tv-ranking-presence">{team.presentCount} presentes</span>
                    <strong className={displayedNewFeedIds.size > 0 ? 'tv-xp-bump' : ''}>{team.xp} XP</strong>
                  </li>
                ))}
              </ol>
              <div className="tv-ranking-students">
                <h3>XP individual de hoy</h3>
                {rankedMembers.length === 0
                  ? <p className="tv-feed-empty">Todavía no se registró XP hoy.</p>
                  : (
                    <ol className="tv-ranking-list">
                      {rankedMembers.slice(0, 10).map((member, index) => (
                        <li key={member.id}>
                          <span className="tv-rank-number">{index + 1}</span>
                          <span className="tv-ranking-student">
                            <span className="tv-ranking-name">{formatTvName(member.name, settings.privacy_mode)}</span>
                            <small className="tv-ranking-details">
                              {member.present
                                ? `Asistencia: ${member.punctual ? 'Puntual' : 'Tarde'}`
                                : 'Sin asistencia'}
                              {member.lastValueName && ` · Valor XP: ${member.lastValueName}`}
                            </small>
                          </span>
                          <strong>{member.xp} XP</strong>
                        </li>
                      ))}
                    </ol>
                  )}
              </div>
            </section>
          )}

          {currentView.id === 'activity' && (
            <section className="tv-activity" aria-label="Actividad y XP recientes">
              <FeedList items={displaySnapshot.board.feed} newIds={displayedNewFeedIds} privacy={settings.privacy_mode} />
            </section>
          )}

          {currentView.id === 'challenges' && (
            <ChallengesView
              activities={displaySnapshot.activities}
              gamingInstances={displaySnapshot.gamingInstances}
              gamingRewards={displaySnapshot.gamingRewards}
              teams={displaySnapshot.board.teams}
            />
          )}

          {currentView.id === 'qr' && (
            <section className="tv-qr-view" aria-label="Código QR de asistencia">
              {displaySnapshot.activeSession?.status === 'active' ? (
                <>
                  {displaySnapshot.qrState.token === displaySnapshot.activeSession.qrToken && displaySnapshot.qrState.image
                    ? <img className="tv-qr-image" src={displaySnapshot.qrState.image} alt="Código QR para registrar asistencia en esta clase" />
                    : displaySnapshot.qrState.token === displaySnapshot.activeSession.qrToken && displaySnapshot.qrState.error
                      ? <p className="tv-qr-error" role="alert">No se pudo generar el código QR. El código manual sigue disponible.</p>
                      : <div className="tv-qr-loading" role="status">Preparando código QR…</div>}
                  <div className="tv-qr-details">
                    <span className="tv-qr-live"><Radio aria-hidden="true" /> Código activo</span>
                    <h3>Escanea para registrar tu asistencia</h3>
                    <p>Abre Kairos en tu teléfono y usa el lector de asistencia QR.</p>
                    {displaySnapshot.activeSession.sessionCode && (
                      <div className="tv-session-code">
                        <span>Código manual</span>
                        <strong>{displaySnapshot.activeSession.sessionCode}</strong>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="tv-empty">
                  <QrCode aria-hidden="true" />
                  <p>No hay una sesión activa. Inicia una sesión QR para mostrar el código aquí.</p>
                </div>
              )}
            </section>
          )}
          </div>
          {settings.visible_sections.qr && currentView.id !== 'qr' && (
            <aside className="tv-live-qr" aria-label="Registro de asistencia en vivo">
              <div className="tv-live-qr-heading">
                <span className="tv-qr-live"><Radio aria-hidden="true" /> Registro en vivo</span>
                <h3>Escanea para registrarte</h3>
              </div>
              {displaySnapshot.activeSession?.status === 'active' ? (
                <>
                  {displaySnapshot.qrState.token === displaySnapshot.activeSession.qrToken && displaySnapshot.qrState.image
                    ? <img className="tv-live-qr-image" src={displaySnapshot.qrState.image} alt="Código QR de asistencia de la sesión activa" />
                    : displaySnapshot.qrState.token === displaySnapshot.activeSession.qrToken && displaySnapshot.qrState.error
                      ? <p className="tv-qr-error" role="alert">No se pudo generar el QR. Usa el código manual.</p>
                      : <div className="tv-qr-loading" role="status">Preparando código QR…</div>}
                  <p className="tv-live-qr-count" role="status" aria-live="polite" aria-atomic="true">
                    <strong>{currentSessionPresentCount} / {displaySnapshot.activeSession.totalStudents}</strong>
                    <span>presentes en esta sesión</span>
                  </p>
                  <p className="tv-live-qr-help">Al escanear, el registro aparecerá junto al equipo del estudiante.</p>
                  {displaySnapshot.activeSession.sessionCode && (
                    <div className="tv-session-code tv-live-session-code">
                      <span>Código manual</span>
                      <strong>{displaySnapshot.activeSession.sessionCode}</strong>
                    </div>
                  )}
                </>
              ) : (
                <div className="tv-live-qr-empty">
                  <QrCode aria-hidden="true" />
                  <strong>Sin sesión activa</strong>
                  <span>Inicia una sesión desde la gestión de sesiones para habilitar el registro.</span>
                </div>
              )}
            </aside>
          )}
        </div>
      </section>

      <dialog
        ref={summaryDialogRef}
        className="tv-summary-dialog"
        aria-labelledby="tv-summary-title"
        onClose={() => {
          if (shownSummarySessionId) {
            setDismissedSummaryIds(current => new Set(current).add(shownSummarySessionId));
          }
          setSummarySessionId(null);
        }}
      >
        {sessionSummary && (
          <div className="tv-summary">
            <header className="tv-summary-header">
              <div>
                <p className="tv-summary-eyebrow">Sesión finalizada</p>
                <h2 id="tv-summary-title">Resumen del día</h2>
                <p>{courseName || 'Curso'} · {sessionSummary.session.title}</p>
              </div>
              <button
                type="button"
                className="tv-btn"
                onClick={() => summaryDialogRef.current?.close()}
                aria-label="Cerrar resumen"
              >
                <X aria-hidden="true" />
              </button>
            </header>
            {failed && (
              <p className="tv-alert" role="alert">
                Algunos datos no están disponibles; el resumen puede estar incompleto.
              </p>
            )}
            <div className="tv-summary-meta">
              <span>Inicio: {formatTime(sessionSummary.session.startedMs)}</span>
              <span>Cierre: {formatTime(sessionSummary.session.endedMs)}</span>
            </div>
            <div className="tv-summary-stats">
              <article><strong>{sessionSummary.presentCount}/{sessionSummary.session.totalStudents}</strong><span>Asistencia</span></article>
              <article><strong>{sessionSummary.punctualCount}</strong><span>Puntuales</span></article>
              <article><strong>{sessionSummary.lateCount}</strong><span>Tardíos</span></article>
              <article><strong>{sessionSummary.absentCount}</strong><span>Ausentes</span></article>
              <article><strong>{sessionSummary.totalXP}</strong><span>XP ganado hoy</span></article>
            </div>
            <section className="tv-summary-section" aria-labelledby="tv-summary-teams">
              <h3 id="tv-summary-teams">XP por equipo</h3>
              <div className="tv-summary-table-wrap">
                <table className="tv-summary-table">
                  <thead><tr><th>Equipo</th><th>Presentes</th><th>Integrantes</th><th>XP hoy</th></tr></thead>
                  <tbody>
                    {sessionSummary.teams.map(team => (
                      <tr key={team.id}>
                        <th scope="row">{team.name}</th>
                        <td>{team.presentCount}</td>
                        <td>{team.memberCount}</td>
                        <td>{team.xp} XP</td>
                      </tr>
                    ))}
                    {sessionSummary.teams.length === 0 && (
                      <tr><td colSpan={4}>No hay equipos ni XP registrados hoy.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="tv-summary-section" aria-labelledby="tv-summary-highlights">
              <h3 id="tv-summary-highlights">Mejores momentos · mayores recompensas de XP</h3>
              {sessionSummary.highlights.length === 0
                ? <p className="tv-feed-empty">Aún no se registró XP hoy.</p>
                : (
                  <ol className="tv-summary-highlights">
                    {sessionSummary.highlights.map(item => (
                      <li key={item.id}>
                        <span>
                          <strong>{formatTvName(item.studentName, settings.privacy_mode)}</strong>
                          <small>{item.teamName ? `${item.teamName} · ` : ''}{item.label}</small>
                        </span>
                        <strong>+{item.xp} XP</strong>
                      </li>
                    ))}
                  </ol>
                )}
            </section>
            <footer className="tv-summary-actions">
              <button
                type="button"
                className="tv-btn tv-summary-export"
                onClick={exportSummary}
                disabled={failed}
              >
                <Download aria-hidden="true" />
                Exportar CSV
              </button>
            </footer>
          </div>
        )}
      </dialog>
    </main>
  );
}

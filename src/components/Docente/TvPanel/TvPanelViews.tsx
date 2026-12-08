import { Sparkles, Swords } from 'lucide-react';
import { formatTvName } from '../../../utils/tv-panel';
import type {
  TvActivity,
  TvFeedItem,
  TvGamingInstance,
  TvGamingReward,
  TvMember,
} from '../../../utils/tv-panel';
import type { TvNamePrivacy } from '../../../types/tv-panel-settings.types';
import { formatTvTime, formatTvXP } from './tvFormatters';

const GAMING_STATUS: Record<string, string> = {
  open: 'En juego',
  in_review: 'En revisión',
  objected: 'Con objeción',
  resolved: 'Resuelto',
  closed: 'Finalizado',
};

const REWARD_RESULT: Record<string, string> = {
  accepted: 'Auditoría aceptada',
  objection_accepted: 'Objeción aceptada',
  objection_founded: 'Objeción fundada',
  objection_unfounded: 'Objeción no fundada',
};

export function MemberRow({ member, privacy }: { member: TvMember; privacy: TvNamePrivacy }) {
  const state = !member.present ? 'Ausente' : member.punctual ? 'Puntual' : 'Tarde';
  return (
    <li className={`tv-member${member.present ? '' : ' tv-member-absent'}`}>
      <span
        className={`tv-dot tv-dot-${!member.present ? 'off' : member.punctual ? 'ok' : 'late'}`}
        aria-hidden="true"
      />
      <span className="tv-member-name">{formatTvName(member.name, privacy)}</span>
      <span
        className={`tv-member-status${member.present ? (member.punctual ? ' tv-member-punctual' : ' tv-member-late') : ''}`}
      >
        {state}
      </span>
      {member.xp !== 0 && <span className="tv-member-xp">{formatTvXP(member.xp)}</span>}
    </li>
  );
}

export function FeedList({
  items,
  newIds,
  privacy,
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
      {items.map((item) => (
        <li
          key={item.id}
          className={`tv-feed-item${newIds.has(item.id) ? ' tv-feed-item-new' : ''}`}
        >
          <span className="tv-feed-xp">{formatTvXP(item.xp)}</span>
          <span className="tv-feed-text">
            <strong>{formatTvName(item.studentName, privacy)}</strong>
            <span>
              {item.teamName ? `${item.teamName} · ` : ''}
              {item.label}
            </span>
          </span>
          <time className="tv-feed-time">{formatTvTime(item.at_ms)}</time>
        </li>
      ))}
    </ol>
  );
}

export function ChallengesView({
  activities,
  gamingInstances,
  gamingRewards,
  teams,
}: {
  activities: TvActivity[];
  gamingInstances: TvGamingInstance[];
  gamingRewards: TvGamingReward[];
  teams: Array<{ id: string; name: string }>;
}) {
  const teamNames = new Map(teams.map((team) => [team.id, team.name]));

  return (
    <section className="tv-challenges" aria-label="Actividades y gaming del día">
      <div className="tv-challenge-column">
        <h3 className="tv-challenge-heading">
          <Sparkles aria-hidden="true" />
          Actividades de hoy
        </h3>
        {activities.length === 0 ? (
          <p className="tv-feed-empty">No hay actividades generales programadas para hoy.</p>
        ) : (
          <ul className="tv-challenge-list">
            {activities.map((activity) => (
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
        <h3 className="tv-challenge-heading">
          <Swords aria-hidden="true" />
          Gaming
        </h3>
        {gamingInstances.length === 0 ? (
          <p className="tv-feed-empty">No hay retos de gaming activos o actualizados hoy.</p>
        ) : (
          <ul className="tv-challenge-list">
            {gamingInstances.map((instance) => (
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
                    {instance.teamAssignments.map((assignment) => (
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
        {gamingRewards.length === 0 ? (
          <p className="tv-feed-empty">Los resultados auditados aparecerán aquí.</p>
        ) : (
          <ol className="tv-gaming-rewards">
            {gamingRewards.map((reward) => (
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

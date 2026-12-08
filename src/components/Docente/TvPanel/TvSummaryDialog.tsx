import type { RefObject } from 'react';
import { Download, X } from 'lucide-react';
import { formatTvName } from '../../../utils/tv-panel';
import type { TvSessionSummary } from '../../../utils/tv-panel';
import type { TvNamePrivacy } from '../../../types/tv-panel-settings.types';
import { formatTvTime } from './tvFormatters';

interface TvSummaryDialogProps {
  dialogRef: RefObject<HTMLDialogElement | null>;
  sessionSummary: TvSessionSummary | null;
  courseName: string;
  failed: boolean;
  privacyMode: TvNamePrivacy;
  onCloseDialog: () => void;
  onExportSummary: () => void;
}

export function TvSummaryDialog({
  dialogRef,
  sessionSummary,
  courseName,
  failed,
  privacyMode,
  onCloseDialog,
  onExportSummary,
}: TvSummaryDialogProps) {
  return (
    <dialog
      ref={dialogRef}
      className="tv-summary-dialog"
      aria-labelledby="tv-summary-title"
      onClose={onCloseDialog}
    >
      {sessionSummary && (
        <div className="tv-summary">
          <header className="tv-summary-header">
            <div>
              <p className="tv-summary-eyebrow">Sesión finalizada</p>
              <h2 id="tv-summary-title">Resumen del día</h2>
              <p>
                {courseName || 'Curso'} · {sessionSummary.session.title}
              </p>
            </div>
            <button
              type="button"
              className="tv-btn"
              onClick={() => dialogRef.current?.close()}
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
            <span>Inicio: {formatTvTime(sessionSummary.session.startedMs)}</span>
            <span>Cierre: {formatTvTime(sessionSummary.session.endedMs)}</span>
          </div>
          <div className="tv-summary-stats">
            <article>
              <strong>
                {sessionSummary.presentCount}/{sessionSummary.session.totalStudents}
              </strong>
              <span>Asistencia</span>
            </article>
            <article>
              <strong>{sessionSummary.punctualCount}</strong>
              <span>Puntuales</span>
            </article>
            <article>
              <strong>{sessionSummary.lateCount}</strong>
              <span>Tardíos</span>
            </article>
            <article>
              <strong>{sessionSummary.absentCount}</strong>
              <span>Ausentes</span>
            </article>
            <article>
              <strong>{sessionSummary.totalXP}</strong>
              <span>XP ganado hoy</span>
            </article>
          </div>
          <section className="tv-summary-section" aria-labelledby="tv-summary-teams">
            <h3 id="tv-summary-teams">XP por equipo</h3>
            <div className="tv-summary-table-wrap">
              <table className="tv-summary-table">
                <thead>
                  <tr>
                    <th>Equipo</th>
                    <th>Presentes</th>
                    <th>Integrantes</th>
                    <th>XP hoy</th>
                  </tr>
                </thead>
                <tbody>
                  {sessionSummary.teams.map((team) => (
                    <tr key={team.id}>
                      <th scope="row">{team.name}</th>
                      <td>{team.presentCount}</td>
                      <td>{team.memberCount}</td>
                      <td>{team.xp} XP</td>
                    </tr>
                  ))}
                  {sessionSummary.teams.length === 0 && (
                    <tr>
                      <td colSpan={4}>No hay equipos ni XP registrados hoy.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
          <section className="tv-summary-section" aria-labelledby="tv-summary-highlights">
            <h3 id="tv-summary-highlights">Mejores momentos · mayores recompensas de XP</h3>
            {sessionSummary.highlights.length === 0 ? (
              <p className="tv-feed-empty">Aún no se registró XP hoy.</p>
            ) : (
              <ol className="tv-summary-highlights">
                {sessionSummary.highlights.map((item) => (
                  <li key={item.id}>
                    <span>
                      <strong>{formatTvName(item.studentName, privacyMode)}</strong>
                      <small>
                        {item.teamName ? `${item.teamName} · ` : ''}
                        {item.label}
                      </small>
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
              onClick={onExportSummary}
              disabled={failed}
            >
              <Download aria-hidden="true" />
              Exportar CSV
            </button>
          </footer>
        </div>
      )}
    </dialog>
  );
}

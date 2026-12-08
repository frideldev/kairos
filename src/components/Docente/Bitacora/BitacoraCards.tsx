import type { ReactNode } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit2,
  EyeOff,
  Star,
  Users,
  XCircle,
} from 'lucide-react';
import type {
  DailyMission,
  DailyMissionCompletion,
  PendingDailyMissionCompletion,
} from '../../../types/daily-mission.types';
import { TYPE_LABELS, VALUE_COLORS } from './bitacoraUtils';

interface MissionCardProps {
  mission: DailyMission;
  loadingAudience: boolean;
  valueName: string;
  onEdit: () => void;
  onDeactivate: () => void;
}

export function MissionCard({
  mission,
  loadingAudience,
  valueName,
  onEdit,
  onDeactivate,
}: MissionCardProps) {
  const typeInfo = TYPE_LABELS[mission.type];
  return (
    <div className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 p-4 hover:border-orange-200 transition-colors">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="font-bold text-gray-900 text-sm">{mission.title}</span>
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-medium ${VALUE_COLORS[mission.value_tag] ?? 'bg-gray-100 text-gray-600'}`}
            >
              {valueName}
            </span>
            <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 dark:text-gray-400">
              {typeInfo.icon} {typeInfo.label}
            </span>
            {mission.requires_approval && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                🔍 Revisión
              </span>
            )}
          </div>
          <p className="text-sm text-gray-500 line-clamp-2">{mission.description}</p>
          <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
            <span>✨ {mission.xp_reward} XP</span>
            {mission.xp_bonus_session && <span>🏫 +{mission.xp_bonus_session} bono</span>}
            {mission.allow_late_submission && <span>⏰ Tardía OK</span>}
            {mission.is_session_linked && <span>🔗 En sesión</span>}
          </div>
        </div>

        <div className="flex gap-1 shrink-0">
          <button
            onClick={onEdit}
            disabled={loadingAudience}
            className="p-2 hover:bg-gray-100 rounded-lg text-gray-500 hover:text-gray-700 disabled:opacity-50"
            title="Editar"
          >
            <Edit2 size={15} />
          </button>
          <button
            onClick={onDeactivate}
            className="p-2 hover:bg-red-50 rounded-lg text-gray-400 hover:text-red-500"
            title="Desactivar"
          >
            <EyeOff size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}

function renderResponsePreview(p: PendingDailyMissionCompletion): ReactNode {
  if (p.response_text) {
    return (
      <p className="text-sm text-gray-700 dark:text-gray-200 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg p-3 italic">
        "{p.response_text}"
      </p>
    );
  }
  if (p.response_rating !== undefined) {
    return (
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            size={16}
            className={
              n <= (p.response_rating ?? 0)
                ? 'text-yellow-400 fill-yellow-400'
                : 'text-gray-300'
            }
          />
        ))}
      </div>
    );
  }
  if (p.response_option) {
    return (
      <span className="text-sm font-semibold text-indigo-700">
        Opción: {p.response_option}
      </span>
    );
  }
  return <span className="text-sm text-gray-400 italic">Sin respuesta registrada</span>;
}

interface ApprovalCardProps {
  completion: PendingDailyMissionCompletion & { student_display_name: string };
  onApprove: () => void;
  onReject: () => void;
}

export function ApprovalCard({ completion: p, onApprove, onReject }: ApprovalCardProps) {
  return (
    <div className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 p-4">
      <div className="flex items-start justify-between gap-4 mb-3">
        <div>
          <p className="font-bold text-gray-900 text-sm">{p.student_display_name}</p>
          <p className="text-xs text-gray-500 mt-0.5">
            <span
              className={`mr-1 px-2 py-0.5 rounded-full text-xs font-medium ${VALUE_COLORS[p.mission_value_tag] ?? 'bg-gray-100 text-gray-600'}`}
            >
              {p.mission_value_name ?? p.mission_value_tag}
            </span>
            {p.mission_title}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Clock size={12} className="text-gray-400" />
          <span className="text-xs text-gray-400">
            {p.completed_at?.toDate().toLocaleDateString('es', {
              day: 'numeric',
              month: 'short',
            })}
          </span>
        </div>
      </div>

      <div className="mb-3">{renderResponsePreview(p)}</div>

      <div className="flex items-center justify-between">
        <div className="flex gap-2 text-xs text-gray-400">
          <span>✨ {p.xp_pending ?? 0} XP pendientes</span>
          {p.retry_count > 0 && <span>🔄 Intento #{p.retry_count + 1}</span>}
          {p.is_late_submission && <span>⏰ Tardía</span>}
        </div>
        <div className="flex gap-2">
          <button
            onClick={onReject}
            className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-600 border border-red-300 rounded-lg hover:bg-red-50 transition-colors"
          >
            <XCircle size={14} /> Rechazar
          </button>
          <button
            onClick={onApprove}
            className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-green-600 hover:bg-green-700 rounded-lg transition-colors"
          >
            <CheckCircle2 size={14} /> Aprobar
          </button>
        </div>
      </div>
    </div>
  );
}

function getStatusBadge(status: string): { label: string; cls: string } {
  switch (status) {
    case 'auto_approved':
      return { label: '✓ Auto', cls: 'bg-green-100 text-green-700' };
    case 'approved':
      return { label: '✓ Aprobado', cls: 'bg-green-100 text-green-700' };
    case 'pending_approval':
      return { label: '⏳ Pendiente', cls: 'bg-orange-100 text-orange-700' };
    case 'rejected':
      return { label: '✗ Rechazado', cls: 'bg-red-100 text-red-700' };
    default:
      return { label: status, cls: 'bg-gray-100 text-gray-600' };
  }
}

function renderResponseContent(c: DailyMissionCompletion): ReactNode {
  if (c.response_text) {
    return (
      <p className="text-sm text-gray-700 dark:text-gray-200 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg px-3 py-2 italic leading-relaxed">
        "{c.response_text}"
      </p>
    );
  }
  if (c.response_rating !== undefined) {
    return (
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            size={16}
            className={
              n <= (c.response_rating ?? 0)
                ? 'text-yellow-400 fill-yellow-400'
                : 'text-gray-300'
            }
          />
        ))}
        <span className="text-xs text-gray-500 ml-1">{c.response_rating}/5</span>
      </div>
    );
  }
  if (c.response_option) {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-100 text-indigo-700 rounded-lg text-sm font-bold">
        Opción {c.response_option}
      </span>
    );
  }
  return <span className="text-xs text-gray-400 italic">Sin respuesta registrada</span>;
}

interface MissionResponseAccordionProps {
  mission: DailyMission;
  expanded: boolean;
  loading: boolean;
  responses?: (DailyMissionCompletion & { student_display_name: string })[];
  onToggle: () => void;
}

export function MissionResponseAccordion({
  mission,
  expanded,
  loading,
  responses,
  onToggle,
}: MissionResponseAccordionProps) {
  const typeInfo = TYPE_LABELS[mission.type];
  const count = responses?.length ?? 0;

  return (
    <div className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors text-left"
      >
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="font-bold text-gray-900 dark:text-white text-sm truncate">
            {mission.title}
          </span>
          <span
            className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${VALUE_COLORS[mission.value_tag] ?? 'bg-gray-100 text-gray-600'}`}
          >
            {mission.value_name_snapshot ?? mission.value_tag}
          </span>
          <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 dark:text-gray-400 shrink-0">
            {typeInfo.icon} {typeInfo.label}
          </span>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {responses !== undefined && (
            <span className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 font-medium">
              <Users size={13} />
              {count} {count === 1 ? 'respuesta' : 'respuestas'}
            </span>
          )}
          {expanded ? (
            <ChevronUp size={16} className="text-gray-400" />
          ) : (
            <ChevronDown size={16} className="text-gray-400" />
          )}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-gray-100 dark:border-white/10 px-4 py-3">
          {loading ? (
            <div className="flex items-center justify-center py-6">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-orange-400" />
            </div>
          ) : !responses || responses.length === 0 ? (
            <div className="text-center py-6">
              <Users size={28} className="text-gray-200 mx-auto mb-2" />
              <p className="text-sm text-gray-400">Ningún estudiante ha respondido aún</p>
            </div>
          ) : (
            <div className="space-y-2">
              {responses.map((c) => {
                const { label, cls } = getStatusBadge(c.approval_status);
                const submittedAt = c.completed_at?.toDate?.();
                return (
                  <div
                    key={c.id}
                    className="bg-gray-50 dark:bg-white/5 rounded-lg border border-gray-100 dark:border-white/10 px-3 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 rounded-full bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 text-xs font-bold flex items-center justify-center shrink-0">
                          {c.student_display_name.charAt(0).toUpperCase()}
                        </div>
                        <span className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                          {c.student_display_name}
                        </span>
                        {c.is_late_submission && (
                          <span className="text-xs px-1.5 py-0.5 bg-yellow-100 text-yellow-700 rounded-full shrink-0">
                            ⏰ Tardía
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {submittedAt && (
                          <span className="text-xs text-gray-400">
                            {submittedAt.toLocaleTimeString('es', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        )}
                        <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${cls}`}>
                          {label}
                        </span>
                      </div>
                    </div>

                    {renderResponseContent(c)}

                    {c.approval_status === 'rejected' && c.rejection_reason && (
                      <p className="mt-1.5 text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/30 rounded px-2 py-1">
                        <span className="font-semibold">Motivo:</span> {c.rejection_reason}
                      </p>
                    )}

                    <div className="flex gap-3 mt-1.5 text-xs text-gray-400">
                      {c.xp_earned > 0 && <span>✨ {c.xp_earned} XP otorgado</span>}
                      {c.xp_pending && c.xp_pending > 0 && (
                        <span>⏳ {c.xp_pending} XP pendiente</span>
                      )}
                      {c.retry_count > 0 && <span>🔄 Intento #{c.retry_count + 1}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

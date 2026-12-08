import { useCallback, useEffect, useState } from 'react';
import { Gamepad2, Send, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { courseService } from '../../services/course.service';
import { courseTeamMembershipService } from '../../services/course-team-membership.service';
import { enrollmentService } from '../../services/enrollment.service';
import { gamingPluginService } from '../../services/gaming-plugin.service';
import { syndicateService } from '../../services/syndicate.service';
import type { Course } from '../../types/course.types';
import type {
  GamingAuditEvent,
  GamingAuditParticipant,
  GamingPluginInstance
} from '../../types/gaming-plugin.types';
import type { Syndicate } from '../../types/syndicate.types';

interface ParticipantForm {
  submissionText: string;
  submissionEvidence: string;
  objectionReason: string;
  objectionEvidence: string;
  responseText: string;
  responseEvidence: string;
}

const EMPTY_FORM: ParticipantForm = {
  submissionText: '',
  submissionEvidence: '',
  objectionReason: '',
  objectionEvidence: '',
  responseText: '',
  responseEvidence: ''
};

const EVENT_LABELS: Record<GamingAuditEvent['action'], string> = {
  submitted: 'Entrega registrada',
  accepted: 'Auditoría aceptada',
  objected: 'Se presentó una objeción',
  objection_accepted: 'El auditado aceptó la objeción',
  disputed: 'El auditado respondió y disputó la objeción',
  resolved_founded: 'El docente declaró fundada la objeción',
  resolved_unfounded: 'El docente declaró no fundada la objeción',
  reward_recorded: 'Recompensa registrada'
};

const STATUS_LABELS: Record<GamingAuditParticipant['status'], string> = {
  awaiting_submission: 'Pendiente de entrega',
  submitted: 'Pendiente de revisión',
  accepted: 'Aceptada',
  objected: 'Objeción pendiente de respuesta',
  objection_accepted: 'Objeción aceptada',
  disputed: 'En resolución docente',
  resolved: 'Resuelta',
  scored: 'Puntuada'
};

export default function StudentGamingCourse() {
  const { courseId } = useParams();
  const { user, userProfile } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [team, setTeam] = useState<Syndicate | null>(null);
  const [instances, setInstances] = useState<GamingPluginInstance[]>([]);
  const [participants, setParticipants] = useState<
    Record<string, GamingAuditParticipant[]>
  >({});
  const [histories, setHistories] = useState<Record<string, GamingAuditEvent[]>>({});
  const [forms, setForms] = useState<Record<string, ParticipantForm>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!courseId || !user?.uid) return;
    try {
      setLoading(true);
      setError('');
      const enrolled = await enrollmentService.isEnrolled(user.uid, courseId);
      if (!enrolled) throw new Error('No tienes matrícula activa en este curso.');
      const [courseData, membership, courseInstances] = await Promise.all([
        courseService.getById(courseId),
        courseTeamMembershipService.getForStudent(user.uid, courseId),
        gamingPluginService.getInstances(courseId)
      ]);
      if (!courseData) throw new Error('No se encontró el curso.');
      setCourse(courseData);
      const studentTeam = membership
        ? await syndicateService.getById(membership.syndicate_id)
        : null;
      setTeam(studentTeam);
      const auditInstances = courseInstances.filter(instance =>
        instance.plugin_id === 'competitive-audit' && instance.status !== 'draft'
      );
      setInstances(auditInstances);
      if (!studentTeam || !userProfile) {
        setParticipants({});
        setHistories({});
        return;
      }
      const participantEntries = await Promise.all(auditInstances.map(async instance => {
        const rows = await gamingPluginService.getStudentParticipants(
          instance.id,
          courseId,
          studentTeam.id
        );
        const related = rows.filter(row =>
          row.frozen_audited_member_ids.includes(user.uid) ||
          row.frozen_auditor_member_ids.includes(user.uid)
        );
        return [instance.id, related] as const;
      }));
      const historyEntries = await Promise.all(participantEntries.flatMap(([instanceId, rows]) =>
        rows.map(async participant => [
          `${instanceId}:${participant.id}`,
          await gamingPluginService.getParticipantHistory(instanceId, participant.id)
        ] as const)
      ));
      setParticipants(Object.fromEntries(participantEntries));
      setHistories(Object.fromEntries(historyEntries));
    } catch (loadError) {
      console.error('Error loading student competitive audits:', loadError);
      setError(loadError instanceof Error ? loadError.message : 'No se pudo cargar Kairos Gaming.');
    } finally {
      setLoading(false);
    }
  }, [courseId, user, userProfile]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updateForm = (teamId: string, field: keyof ParticipantForm, value: string) => {
    setForms(current => ({
      ...current,
      [teamId]: { ...EMPTY_FORM, ...current[teamId], [field]: value }
    }));
  };

  const perform = async (
    participant: GamingAuditParticipant,
    action: () => Promise<void>
  ) => {
    if (!userProfile?.id) return;
    try {
      setSavingId(participant.id);
      setError('');
      await action();
      await loadData();
    } catch (actionError) {
      console.error('Error updating student competitive audit:', actionError);
      setError(actionError instanceof Error ? actionError.message : 'No se pudo guardar la acción.');
    } finally {
      setSavingId('');
    }
  };

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-primary-500" />
      </div>
    );
  }

  if (!course) {
    return <p className="py-12 text-center text-gray-600">No se encontró el curso.</p>;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold text-gray-900">Auditoría Competitiva</h1>
        <p className="mt-2 text-gray-600">{course.name}{team ? ` · Team ${team.name}` : ''}</p>
      </header>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}

      {!team && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
          <TriangleAlert className="mb-2 h-5 w-5" />
          <p>Necesitas pertenecer a un Team activo del curso para participar en la auditoría.</p>
        </div>
      )}

      {team && instances.length === 0 && (
        <p className="rounded-xl bg-white p-8 text-center text-gray-600 shadow-sm">
          No hay auditorías abiertas o históricas asignadas a tu Team.
        </p>
      )}

      {instances.map(instance => {
        const rows = participants[instance.id] ?? [];
        return (
          <section key={instance.id} className="space-y-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <header>
              <div className="flex items-center gap-2">
                <Gamepad2 className="h-5 w-5 text-indigo-600" />
                <h2 className="text-xl font-semibold text-gray-900">{instance.display_name}</h2>
                <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
                  {instance.status === 'closed' ? 'Cerrada' : 'Abierta'}
                </span>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-gray-800">{instance.mission}</p>
              {instance.instructions && <p className="mt-2 whitespace-pre-wrap text-sm text-gray-600">{instance.instructions}</p>}
              {instance.acceptance_criteria && (
                <p className="mt-2 rounded bg-gray-50 p-3 text-sm text-gray-700">
                  <strong>Criterios de aceptación:</strong> {instance.acceptance_criteria}
                </p>
              )}
              <p className="mt-2 text-xs text-gray-500">Recompensa fija: +300 XP; si la objeción es fundada, +150 XP.</p>
            </header>

            {rows.length === 0 ? (
              <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-600">
                Tu Team no tiene una asignación en esta instancia.
              </p>
            ) : rows.map(participant => {
              const isAudited = participant.audited_team_id === team?.id &&
                participant.frozen_audited_member_ids.includes(user?.uid ?? '');
              const isAuditor = participant.auditor_team_id === team?.id &&
                participant.frozen_auditor_member_ids.includes(user?.uid ?? '');
              const form = forms[participant.id] ?? EMPTY_FORM;
              const pending = savingId === participant.id;
              return (
                <article key={participant.id} className="space-y-4 rounded-lg border border-gray-200 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-gray-900">
                      {isAudited ? 'Tu Team está siendo auditado' : 'Tu Team es el auditor'}
                    </p>
                    <span className="rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-700">
                      {STATUS_LABELS[participant.status]}
                    </span>
                  </div>

                  {isAudited && participant.status === 'awaiting_submission' && (
                    <div className="space-y-3">
                      <label className="block text-sm font-medium text-gray-700">
                        Resultado de la misión
                        <textarea minLength={3} maxLength={3000} value={form.submissionText} onChange={event => updateForm(participant.id, 'submissionText', event.target.value)} rows={3} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2" />
                      </label>
                      <label className="block text-sm font-medium text-gray-700">
                        Evidencia concreta (enlace o descripción)
                        <textarea minLength={3} maxLength={3000} value={form.submissionEvidence} onChange={event => updateForm(participant.id, 'submissionEvidence', event.target.value)} rows={2} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2" />
                      </label>
                      <button type="button" disabled={pending} onClick={() => void perform(participant, () => gamingPluginService.submitWork(instance.id, participant.id, userProfile!.id, form.submissionText, form.submissionEvidence))} className="inline-flex items-center gap-2 rounded-lg bg-primary-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
                        <Send className="h-4 w-4" /> Enviar entrega
                      </button>
                    </div>
                  )}

                  {participant.submission_text && (
                    <div className="rounded-lg bg-gray-50 p-4 text-sm">
                      <p><strong>Entrega:</strong> {participant.submission_text}</p>
                      <p className="mt-1 whitespace-pre-wrap text-gray-700"><strong>Evidencia:</strong> {participant.submission_evidence}</p>
                    </div>
                  )}

                  {isAuditor && participant.status === 'submitted' && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-2">
                        <button type="button" disabled={pending} onClick={() => void perform(participant, () => gamingPluginService.acceptSubmission(instance.id, participant.id, userProfile!.id))} className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
                          <ShieldCheck className="h-4 w-4" /> Aceptar revisión
                        </button>
                      </div>
                      <label className="block text-sm font-medium text-gray-700">
                        Motivo de objeción
                        <textarea minLength={3} maxLength={2000} value={form.objectionReason} onChange={event => updateForm(participant.id, 'objectionReason', event.target.value)} rows={2} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2" />
                      </label>
                      <label className="block text-sm font-medium text-gray-700">
                        Evidencia concreta de la objeción
                        <textarea minLength={3} maxLength={3000} value={form.objectionEvidence} onChange={event => updateForm(participant.id, 'objectionEvidence', event.target.value)} rows={2} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2" />
                      </label>
                      <button type="button" disabled={pending} onClick={() => void perform(participant, () => gamingPluginService.objectSubmission(instance.id, participant.id, userProfile!.id, form.objectionReason, form.objectionEvidence))} className="rounded-lg border border-amber-300 px-4 py-2 text-sm font-medium text-amber-800 disabled:opacity-50">
                        Presentar única objeción
                      </button>
                    </div>
                  )}

                  {participant.objection_reason && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm">
                      <p><strong>Objeción:</strong> {participant.objection_reason}</p>
                      <p className="mt-1 whitespace-pre-wrap"><strong>Evidencia:</strong> {participant.objection_evidence}</p>
                    </div>
                  )}

                  {isAudited && participant.status === 'objected' && (
                    <div className="space-y-3">
                      <label className="block text-sm font-medium text-gray-700">
                        Respuesta del Team
                        <textarea maxLength={2000} value={form.responseText} onChange={event => updateForm(participant.id, 'responseText', event.target.value)} rows={2} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2" />
                      </label>
                      <label className="block text-sm font-medium text-gray-700">
                        Evidencia para la respuesta (obligatoria si disputan)
                        <textarea maxLength={3000} value={form.responseEvidence} onChange={event => updateForm(participant.id, 'responseEvidence', event.target.value)} rows={2} className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2" />
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" disabled={pending} onClick={() => void perform(participant, () => gamingPluginService.respondToObjection(instance.id, participant.id, userProfile!.id, 'accepted', form.responseText, form.responseEvidence))} className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">Aceptar objeción · +150 XP</button>
                        <button type="button" disabled={pending} onClick={() => void perform(participant, () => gamingPluginService.respondToObjection(instance.id, participant.id, userProfile!.id, 'disputed', form.responseText, form.responseEvidence))} className="rounded-lg border border-indigo-300 px-4 py-2 text-sm font-medium text-indigo-800 disabled:opacity-50">Disputar y pedir resolución</button>
                      </div>
                    </div>
                  )}

                  {participant.response_text && (
                    <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-700">
                      <strong>Respuesta:</strong> {participant.response_text}
                      {participant.response_evidence && <span className="mt-1 block whitespace-pre-wrap"><strong>Evidencia:</strong> {participant.response_evidence}</span>}
                    </p>
                  )}

                  {participant.resolution_note && (
                    <p className="rounded-lg border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-900">
                      <strong>Resolución docente:</strong> {participant.resolution_note}
                      {' · '}Objeción {participant.resolution === 'founded' ? 'fundada' : 'no fundada'}.
                    </p>
                  )}

                  {participant.status === 'scored' && (
                    <p className="rounded-lg bg-green-50 p-4 text-sm font-medium text-green-800">
                      Resultado final: +{participant.score_xp} XP para el Team auditado y cada integrante elegible. La auditoría no otorga XP al Team auditor.
                    </p>
                  )}

                  <details className="border-t border-gray-100 pt-3">
                    <summary className="cursor-pointer text-sm font-medium text-gray-700">
                      Historial ({histories[`${instance.id}:${participant.id}`]?.length ?? 0})
                    </summary>
                    <ol className="mt-3 space-y-2">
                      {(histories[`${instance.id}:${participant.id}`] ?? []).map(event => (
                        <li key={event.id} className="border-l-2 border-indigo-200 pl-3 text-sm">
                          <p className="font-medium text-gray-800">{EVENT_LABELS[event.action]}</p>
                          {event.details && <p className="whitespace-pre-wrap text-gray-600">{event.details}</p>}
                          {event.evidence && <p className="whitespace-pre-wrap text-xs text-gray-500">Evidencia: {event.evidence}</p>}
                          <p className="text-xs text-gray-500">{event.actor_id} · {event.created_at.toDate().toLocaleString()}</p>
                        </li>
                      ))}
                    </ol>
                  </details>
                </article>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}

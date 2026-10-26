import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, X, Check, AlertCircle, User as UserIcon, ChevronRight, Shield } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { localDateStr } from '../../utils/dateLocal';
import { AbsenceJustificationService } from '../../services/absence-justification.service';
import { enrollmentService } from '../../services/enrollment.service';
import { courseService } from '../../services/course.service';
import { userService } from '../../services/user.service';
import type { AbsenceJustification, JustificationType, JustificationCategory } from '../../types/absence-justification.types';
import type { Course } from '../../types/course.types';
import type { User } from '../../types/user.types';

// ============================================================
// LABEL MAPS
// ============================================================
const TYPE_LABELS: Record<JustificationType, string> = {
  session: 'Sesión QR',
  daily_mission: 'Micro-misión diaria',
  both: 'Sesión + Micro-misión',
};

const CATEGORY_LABELS: Record<JustificationCategory, { label: string; emoji: string }> = {
  medical: { label: 'Médica', emoji: '🏥' },
  family: { label: 'Familiar', emoji: '👨‍👩‍👧' },
  academic: { label: 'Académica', emoji: '📚' },
  other: { label: 'Otro', emoji: '📝' },
};

const STATUS_STYLE: Record<string, string> = {
  active: 'bg-green-100 text-green-800 border border-green-300',
  revoked: 'bg-red-100 text-red-700 border border-red-300 line-through',
};

// ============================================================
// FORM STATE
// ============================================================
interface FormState {
  absence_date: string;
  justification_type: JustificationType;
  category: JustificationCategory;
  reason: string;
  protects_streak: boolean;
  adjust_attendance: boolean;
}

const DEFAULT_FORM: FormState = {
  absence_date: localDateStr(),
  justification_type: 'both',
  category: 'medical',
  reason: '',
  protects_streak: true,
  adjust_attendance: true,
};

// ============================================================
// COMPONENT
// ============================================================
export default function JustificacionesPanel() {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const { user: currentUser, userProfile } = useAuth();

  const [course, setCourse] = useState<Course | null>(null);
  const [students, setStudents] = useState<User[]>([]);
  const [selected, setSelected] = useState<User | null>(null);
  const [justifications, setJustifications] = useState<AbsenceJustification[]>([]);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [submitting, setSubmitting] = useState(false);

  const [revokeTarget, setRevokeTarget] = useState<AbsenceJustification | null>(null);
  const [revokeReason, setRevokeReason] = useState('');

  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // ── load course + students ─────────────────────────────
  useEffect(() => {
    if (!courseId) return;
    (async () => {
      setLoading(true);
      const [courseData, enrollments] = await Promise.all([
        courseService.getById(courseId),
        enrollmentService.getCourseEnrollments(courseId),
      ]);
      setCourse(courseData);

      const userDocs = await Promise.all(
        enrollments.map(e => userService.getById(e.user_id))
      );
      setStudents(userDocs.filter(Boolean) as User[]);
      setLoading(false);
    })();
  }, [courseId]);

  // ── load justifications for selected student ───────────
  const loadJustifications = async (student: User) => {
    if (!courseId) return;
    const data = await AbsenceJustificationService.getByStudent(student.id, courseId);
    data.sort((a, b) => b.absence_date.localeCompare(a.absence_date));
    setJustifications(data);
  };

  const selectStudent = (s: User) => {
    setSelected(s);
    setShowForm(false);
    loadJustifications(s);
  };

  // ── submit new justification ───────────────────────────
  const handleSubmit = async () => {
    if (!selected || !courseId || !currentUser || !userProfile) return;
    if (!form.reason.trim()) {
      showToast('err', 'El motivo es obligatorio');
      return;
    }

    setSubmitting(true);
    try {
      await AbsenceJustificationService.create(
        {
          student_id: selected.id,
          course_id: courseId,
          world_id: userProfile.world_id ?? '',
          justification_type: form.justification_type,
          absence_date: form.absence_date,
          reason: form.reason.trim(),
          category: form.category,
          protects_streak: form.protects_streak,
          adjust_attendance: form.adjust_attendance,
        },
        currentUser.uid
      );
      showToast('ok', 'Justificación otorgada correctamente');
      setShowForm(false);
      setForm(DEFAULT_FORM);
      await loadJustifications(selected);
    } catch (e) {
      console.error(e);
      showToast('err', 'Error al crear la justificación');
    } finally {
      setSubmitting(false);
    }
  };

  // ── revoke ─────────────────────────────────────────────
  const handleRevoke = async () => {
    if (!revokeTarget || !currentUser) return;
    if (!revokeReason.trim()) {
      showToast('err', 'Indica el motivo de la revocación');
      return;
    }
    try {
      await AbsenceJustificationService.revoke(
        revokeTarget.id,
        currentUser.uid,
        revokeReason.trim()
      );
      setRevokeTarget(null);
      setRevokeReason('');
      showToast('ok', 'Justificación revocada');
      if (selected) await loadJustifications(selected);
    } catch (e) {
      console.error(e);
      showToast('err', 'Error al revocar');
    }
  };

  const showToast = (type: 'ok' | 'err', msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3500);
  };

  // ── render ─────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-sm font-medium transition-all
            ${toast.type === 'ok' ? 'bg-green-600 text-white' : 'bg-red-600 text-white'}`}
        >
          {toast.type === 'ok' ? <Check size={16} /> : <AlertCircle size={16} />}
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="bg-white dark:bg-[#0d1117] border-b border-gray-200 dark:border-[#1e2535] px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="p-2 rounded-lg hover:bg-gray-100">
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Justificaciones de Ausencia</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">{course?.name ?? courseId}</p>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto p-6 flex gap-6">
        {/* ── SIDEBAR: student list ── */}
        <div className="w-64 shrink-0">
          <div className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden">
            <div className="px-4 py-3 bg-gray-50 border-b border-gray-200">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                Estudiantes ({students.length})
              </p>
            </div>
            <ul className="divide-y divide-gray-100 max-h-[calc(100vh-220px)] overflow-y-auto">
              {students.length === 0 && (
                <li className="px-4 py-6 text-sm text-gray-400 text-center">
                  Sin estudiantes inscritos
                </li>
              )}
              {students.map(s => (
                <li key={s.id}>
                  <button
                    onClick={() => selectStudent(s)}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-indigo-50 transition-colors
                      ${selected?.id === s.id ? 'bg-indigo-50 border-r-2 border-indigo-600' : ''}`}
                  >
                    <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center shrink-0">
                      <UserIcon size={14} className="text-indigo-600" />
                    </div>
                    <span className="text-sm font-medium text-gray-800 truncate">{s.name}</span>
                    <ChevronRight size={14} className="text-gray-400 ml-auto shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* ── MAIN: justifications ── */}
        <div className="flex-1 min-w-0">
          {!selected ? (
            <div className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 p-12 text-center">
              <Shield size={40} className="text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500 text-sm">Selecciona un estudiante para ver sus justificaciones</p>
            </div>
          ) : (
            <>
              {/* Student header */}
              <div className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 p-5 mb-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center">
                    <UserIcon size={18} className="text-indigo-600" />
                  </div>
                  <div>
                    <p className="font-bold text-gray-900 dark:text-white">{selected.name}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{selected.email}</p>
                  </div>
                </div>
                <button
                  onClick={() => { setShowForm(true); setForm(DEFAULT_FORM); }}
                  className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-lg transition-colors"
                >
                  <Plus size={16} />
                  Nueva Justificación
                </button>
              </div>

              {/* New justification form */}
              {showForm && (
                <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-5 mb-4">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold text-indigo-900">Nueva Justificación</h3>
                    <button onClick={() => setShowForm(false)} className="p-1 hover:bg-indigo-200 rounded-lg">
                      <X size={16} className="text-indigo-700" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    {/* Date */}
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Fecha de Ausencia</label>
                      <input
                        type="date"
                        value={form.absence_date}
                        max={localDateStr()}
                        onChange={e => setForm(f => ({ ...f, absence_date: e.target.value }))}
                        className="w-full px-3 py-2 text-sm border border-indigo-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                      />
                    </div>

                    {/* Type */}
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Aplica a</label>
                      <select
                        value={form.justification_type}
                        onChange={e => setForm(f => ({ ...f, justification_type: e.target.value as JustificationType }))}
                        className="w-full px-3 py-2 text-sm border border-indigo-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                      >
                        {(Object.entries(TYPE_LABELS) as [JustificationType, string][]).map(([v, l]) => (
                          <option key={v} value={v}>{l}</option>
                        ))}
                      </select>
                    </div>

                    {/* Category */}
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">Categoría</label>
                      <select
                        value={form.category}
                        onChange={e => setForm(f => ({ ...f, category: e.target.value as JustificationCategory }))}
                        className="w-full px-3 py-2 text-sm border border-indigo-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                      >
                        {(Object.entries(CATEGORY_LABELS) as [JustificationCategory, { label: string; emoji: string }][]).map(([v, { label, emoji }]) => (
                          <option key={v} value={v}>{emoji} {label}</option>
                        ))}
                      </select>
                    </div>

                    {/* Toggles */}
                    <div className="flex flex-col gap-2 justify-center">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.protects_streak}
                          onChange={e => setForm(f => ({ ...f, protects_streak: e.target.checked }))}
                          className="w-4 h-4 rounded accent-indigo-600"
                        />
                        <span className="text-xs font-medium text-gray-700 dark:text-gray-300">🔥 Protege la racha</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.adjust_attendance}
                          onChange={e => setForm(f => ({ ...f, adjust_attendance: e.target.checked }))}
                          className="w-4 h-4 rounded accent-indigo-600"
                        />
                        <span className="text-xs font-medium text-gray-700 dark:text-gray-300">📊 Ajusta % asistencia</span>
                      </label>
                    </div>

                    {/* Reason (full width) */}
                    <div className="col-span-2">
                      <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                        Motivo <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        value={form.reason}
                        onChange={e => setForm(f => ({ ...f, reason: e.target.value }))}
                        placeholder="Ej: Presentó certificado médico por enfermedad..."
                        rows={3}
                        maxLength={500}
                        className="w-full px-3 py-2 text-sm border border-indigo-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white resize-none"
                      />
                      <p className="text-xs text-gray-400 mt-1 text-right">{form.reason.length}/500</p>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 mt-4">
                    <button
                      onClick={() => setShowForm(false)}
                      className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 rounded-lg transition-colors"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={handleSubmit}
                      disabled={submitting}
                      className="px-4 py-2 text-sm font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors disabled:opacity-60"
                    >
                      {submitting ? 'Guardando...' : 'Otorgar Justificación'}
                    </button>
                  </div>
                </div>
              )}

              {/* Justifications list */}
              <div className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden">
                <div className="px-5 py-3 bg-gray-50 border-b border-gray-200">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    Historial ({justifications.length})
                  </p>
                </div>

                {justifications.length === 0 ? (
                  <div className="p-8 text-center text-sm text-gray-400">
                    Sin justificaciones registradas para este estudiante
                  </div>
                ) : (
                  <ul className="divide-y divide-gray-100">
                    {justifications.map(j => (
                      <li key={j.id} className="p-4 hover:bg-gray-50 transition-colors">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <span className="font-semibold text-sm text-gray-900 dark:text-white">{j.absence_date}</span>
                              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_STYLE[j.status]}`}>
                                {j.status === 'active' ? '✓ Activa' : '✗ Revocada'}
                              </span>
                              <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 dark:text-gray-400">
                                {CATEGORY_LABELS[j.category]?.emoji} {CATEGORY_LABELS[j.category]?.label}
                              </span>
                              <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                                {TYPE_LABELS[j.justification_type]}
                              </span>
                            </div>
                            <p className="text-sm text-gray-600 mt-1">{j.reason}</p>
                            <div className="flex gap-3 mt-1 text-xs text-gray-400">
                              {j.protects_streak && <span>🔥 Protege racha</span>}
                              {j.adjust_attendance && <span>📊 Ajusta asistencia</span>}
                            </div>
                            {j.status === 'revoked' && j.revoke_reason && (
                              <p className="text-xs text-red-500 mt-1">Motivo revocación: {j.revoke_reason}</p>
                            )}
                          </div>
                          {j.status === 'active' && (
                            <button
                              onClick={() => { setRevokeTarget(j); setRevokeReason(''); }}
                              className="shrink-0 text-xs px-3 py-1 text-red-600 border border-red-300 rounded-lg hover:bg-red-50 transition-colors"
                            >
                              Revocar
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Revoke confirmation modal */}
      {revokeTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-40 p-4">
          <div className="bg-white dark:bg-[#141828] rounded-xl w-full max-w-md p-6">
            <h3 className="font-bold text-gray-900 mb-2">Revocar Justificación</h3>
            <p className="text-sm text-gray-500 mb-1">
              Ausencia del <strong>{revokeTarget.absence_date}</strong> — {revokeTarget.reason}
            </p>
            <p className="text-xs text-red-600 mb-4">
              Nota: revocar NO deshace el efecto sobre la racha del estudiante.
            </p>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Motivo de revocación <span className="text-red-500">*</span>
            </label>
            <textarea
              value={revokeReason}
              onChange={e => setRevokeReason(e.target.value)}
              rows={2}
              placeholder="Ej: Error al registrar la fecha..."
              className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800/60 text-gray-900 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-400 resize-none mb-4"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRevokeTarget(null)}
                className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 rounded-lg"
              >
                Cancelar
              </button>
              <button
                onClick={handleRevoke}
                className="px-4 py-2 text-sm font-bold bg-red-600 hover:bg-red-700 text-white rounded-lg"
              >
                Confirmar Revocación
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

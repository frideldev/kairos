import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import {
  ArrowLeft, Plus, ChevronLeft, ChevronRight, Check,
  AlertCircle, BookOpen, CheckCircle2
} from 'lucide-react';
import { DailyMissionService } from '../../services/daily-mission.service';
import { courseService } from '../../services/course.service';
import { courseValueService } from '../../services/course-value.service';
import { stageService } from '../../services/stage.service';
import { userService } from '../../services/user.service';
import type {
  DailyMission,
  DailyMissionCompletion,
  CreateDailyMission,
  PendingDailyMissionCompletion
} from '../../types/daily-mission.types';
import type { Course } from '../../types/course.types';
import type { Stage } from '../../types/stage.types';
import type { User } from '../../types/user.types';
import type { CourseValueSetting } from '../../types/course-value.types';
import {
  emptyForm,
  missionToForm,
  offsetDate,
  todayStr,
  type MissionFormState,
} from '../../components/Docente/Bitacora/bitacoraUtils';
import { MissionFormPanel } from '../../components/Docente/Bitacora/MissionFormPanel';
import {
  ApprovalCard,
  MissionCard,
  MissionResponseAccordion,
} from '../../components/Docente/Bitacora/BitacoraCards';

// ══════════════════════════════════════════════════════════
// MAIN COMPONENT
// ══════════════════════════════════════════════════════════
export default function BitacoraPanel() {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const { user: currentUser, userProfile } = useAuth();

  // ── top-level state ──────────────────────────────────────
  const [tab, setTab] = useState<'missions' | 'approvals' | 'responses'>('missions');
  const [course, setCourse] = useState<Course | null>(null);
  const [stages, setStages] = useState<Stage[]>([]);
  const [courseValueSettings, setCourseValueSettings] = useState<CourseValueSetting[]>([]);
  const [courseStudents, setCourseStudents] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingAudience, setLoadingAudience] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // ── missions tab ─────────────────────────────────────────
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [missions, setMissions] = useState<DailyMission[]>([]);
  const [loadingMissions, setLoadingMissions] = useState(false);

  // ── mission form ─────────────────────────────────────────
  const [showForm, setShowForm] = useState(false);
  const [editingMission, setEditingMission] = useState<DailyMission | null>(null);
  const [form, setForm] = useState<MissionFormState>(emptyForm(todayStr(), []));
  const [submitting, setSubmitting] = useState(false);

  // ── approvals tab ────────────────────────────────────────
  const [pending, setPending] = useState<(PendingDailyMissionCompletion & { student_display_name: string })[]>([]);
  const [loadingApprovals, setLoadingApprovals] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<PendingDailyMissionCompletion | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // ── responses tab ────────────────────────────────────────
  const [expandedMissions, setExpandedMissions] = useState<Set<string>>(new Set());
  const [missionResponses, setMissionResponses] = useState<Record<string, (DailyMissionCompletion & { student_display_name: string })[]>>({});
  const [loadingResponses, setLoadingResponses] = useState<Set<string>>(new Set());

  // ── toast helper ─────────────────────────────────────────
  const showToast = (type: 'ok' | 'err', msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3500);
  };

  const activeCourseValues = courseValueSettings.filter(setting => setting.is_active);

  // ── initial load ─────────────────────────────────────────
  useEffect(() => {
    if (!courseId) return;
    let isCurrent = true;
    const loadConfiguration = async () => {
      setLoading(true);
      setLoadError('');
      try {
        const [courseData, stagesData, valueSettings, studentIds] = await Promise.all([
          courseService.getById(courseId),
          stageService.getByCourseId(courseId),
          courseValueService.getForCourse(courseId),
          courseService.getEnrolledStudentIds(courseId),
        ]);
        const students = await Promise.all(studentIds.map(studentId => userService.getById(studentId)));
        if (!isCurrent) return;
        setCourse(courseData);
        setStages(stagesData);
        setCourseValueSettings(valueSettings);
        setCourseStudents(students.filter(
          (student): student is User =>
            student !== null && student.role === 'estudiante' && student.is_active !== false
        ));
        setForm(emptyForm(todayStr(), stagesData, valueSettings));
      } catch (error) {
        console.error('Error loading Bitácora course configuration:', error);
        if (isCurrent) {
          setLoadError('No se pudo cargar la configuración del curso. Intenta nuevamente.');
        }
      } finally {
        if (isCurrent) setLoading(false);
      }
    };
    void loadConfiguration();
    return () => { isCurrent = false; };
  }, [courseId]);

  // ── load missions for date ───────────────────────────────
  const loadMissions = useCallback(async (date: string) => {
    if (!courseId) return;
    setLoadingMissions(true);
    const data = await DailyMissionService.getMissionsByCourseAndDate(courseId, date);
    setMissions(data);
    setLoadingMissions(false);
  }, [courseId]);

  useEffect(() => {
    loadMissions(selectedDate);
    // Clear responses cache when date changes
    setMissionResponses({});
    setExpandedMissions(new Set());
  }, [selectedDate, loadMissions]);

  // ── load approvals ────────────────────────────────────────
  const loadApprovals = useCallback(async () => {
    if (!courseId) return;
    setLoadingApprovals(true);
    const data = await DailyMissionService.getPendingCompletions(courseId);
    // Enrich with student names
    const enriched = await Promise.all(
      data.map(async (p) => {
        const user = await userService.getById(p.user_id);
        return { ...p, student_display_name: user?.name ?? p.user_id };
      })
    );
    setPending(enriched);
    setLoadingApprovals(false);
  }, [courseId]);

  useEffect(() => {
    if (tab === 'approvals') loadApprovals();
  }, [tab, loadApprovals]);

  // ── date navigation ───────────────────────────────────────
  const changeDate = (delta: number) => setSelectedDate(d => offsetDate(d, delta));

  // ── mission form helpers ──────────────────────────────────
  const openCreate = () => {
    if (activeCourseValues.length === 0) {
      showToast('err', 'Configura al menos un valor activo para este curso antes de crear misiones.');
      return;
    }
    setEditingMission(null);
    setForm(emptyForm(selectedDate, stages, courseValueSettings));
    setShowForm(true);
  };

  const openEdit = (m: DailyMission) => {
    setLoadingAudience(true);
    void DailyMissionService.getAssignedStudentIds(m.id)
      .then(assignedStudentIds => {
        setEditingMission(m);
        setForm({
          ...missionToForm(m),
          assigned_student_ids: assignedStudentIds.filter(studentId =>
            courseStudents.some(student => student.id === studentId)
          )
        });
        setShowForm(true);
      })
      .catch(error => {
        console.error('Error loading mission audience:', error);
        showToast('err', 'No se pudo cargar la asignación de la misión.');
      })
      .finally(() => setLoadingAudience(false));
  };

  const closeForm = () => { setShowForm(false); setEditingMission(null); };

  const buildPayload = (): CreateDailyMission => {
    const activeSetting = activeCourseValues.find(setting => setting.value_id === form.value_tag);
    const historicalName = editingMission?.value_tag === form.value_tag
      ? editingMission.value_name_snapshot
      : undefined;
    const valueNameSnapshot = activeSetting?.name_snapshot ?? historicalName;
    const base: CreateDailyMission = {
      course_id: courseId!,
      stage_id: form.stage_id,
      world_id: course?.world_id ?? userProfile?.world_id ?? '',
      title: form.title.trim(),
      description: form.description.trim(),
      ...(form.instructions.trim() ? { instructions: form.instructions.trim() } : {}),
      type: form.type,
      value_tag: form.value_tag,
      audience_type: form.audience_type,
      ...(form.audience_type === 'selected'
        ? { assigned_student_ids: form.assigned_student_ids }
        : {}),
      ...(valueNameSnapshot ? { value_name_snapshot: valueNameSnapshot } : {}),
      day_date: form.day_date,
      xp_reward: parseInt(form.xp_reward, 10) || 5,
      ...(form.xp_bonus_session ? { xp_bonus_session: parseInt(form.xp_bonus_session, 10) } : {}),
      requires_approval: form.requires_approval,
      allow_late_submission: form.allow_late_submission,
      is_session_linked: form.is_session_linked,
    };
    if (form.type === 'multiple_choice') {
      base.options = form.options.filter(o => o.trim() !== '');
    }
    if (form.type === 'reflection') {
      base.min_words = parseInt(form.min_words, 10) || 30;
    }
    return base;
  };

  const handleSubmitMission = async () => {
    if (!currentUser) return;
    if (!form.title.trim()) { showToast('err', 'El título es obligatorio'); return; }
    if (!form.description.trim()) { showToast('err', 'La descripción es obligatoria'); return; }
    if (
      form.audience_type === 'selected' &&
      (
        form.assigned_student_ids.length === 0 ||
        form.assigned_student_ids.some(studentId =>
          !courseStudents.some(student => student.id === studentId)
        )
      )
    ) {
      showToast('err', 'Selecciona uno o más estudiantes actualmente matriculados en el curso.');
      return;
    }
    if (
      !activeCourseValues.some(setting => setting.value_id === form.value_tag) &&
      editingMission?.value_tag !== form.value_tag
    ) {
      showToast('err', 'Selecciona un valor activo configurado para este curso.');
      return;
    }
    if (form.type === 'multiple_choice') {
      const filled = form.options.filter(o => o.trim() !== '');
      if (filled.length < 2) { showToast('err', 'Necesitas al menos 2 opciones'); return; }
    }

    setSubmitting(true);
    try {
      if (editingMission) {
        await DailyMissionService.updateMission(editingMission.id, buildPayload());
        showToast('ok', 'Misión actualizada');
      } else {
        await DailyMissionService.createMission(buildPayload(), currentUser.uid);
        showToast('ok', 'Misión creada');
      }
      closeForm();
      await loadMissions(form.day_date);
      if (form.day_date !== selectedDate) setSelectedDate(form.day_date);
    } catch (e) {
      console.error(e);
      showToast('err', 'Error al guardar la misión');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeactivate = async (m: DailyMission) => {
    await DailyMissionService.deactivateMission(m.id);
    showToast('ok', 'Misión desactivada');
    await loadMissions(selectedDate);
  };

  // ── approvals handlers ────────────────────────────────────
  const handleApprove = async (p: PendingDailyMissionCompletion) => {
    if (!currentUser) return;
    try {
      await DailyMissionService.approveMission(p.id, currentUser.uid);
      showToast('ok', `+${p.xp_pending ?? 0} XP otorgado a ${(p as { student_display_name?: string }).student_display_name ?? p.user_id}`);
      await loadApprovals();
    } catch (e) {
      console.error(e);
      showToast('err', 'Error al aprobar');
    }
  };

  const handleReject = async () => {
    if (!rejectTarget || !currentUser) return;
    if (!rejectReason.trim()) { showToast('err', 'Indica el motivo del rechazo'); return; }
    try {
      await DailyMissionService.rejectMission(rejectTarget.id, currentUser.uid, rejectReason.trim());
      showToast('ok', 'Respuesta rechazada');
      setRejectTarget(null);
      setRejectReason('');
      await loadApprovals();
    } catch (e) {
      console.error(e);
      showToast('err', 'Error al rechazar');
    }
  };

  // ── responses tab handlers ────────────────────────────────────
  const loadMissionResponses = useCallback(async (missionId: string) => {
    if (!courseId || missionResponses[missionId] !== undefined) return;
    setLoadingResponses(prev => new Set(prev).add(missionId));
    try {
      const completions = await DailyMissionService.getCompletionsByMission(missionId, courseId);
      const enriched = await Promise.all(
        completions.map(async (c) => {
          const user = await userService.getById(c.user_id);
          return { ...c, student_display_name: user?.name ?? c.user_id };
        })
      );
      setMissionResponses(prev => ({ ...prev, [missionId]: enriched }));
    } finally {
      setLoadingResponses(prev => { const s = new Set(prev); s.delete(missionId); return s; });
    }
  }, [courseId, missionResponses]);

  const toggleMissionExpand = (missionId: string) => {
    setExpandedMissions(prev => {
      const next = new Set(prev);
      if (next.has(missionId)) {
        next.delete(missionId);
      } else {
        next.add(missionId);
        loadMissionResponses(missionId);
      }
      return next;
    });
  };

  // ── render ────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-orange-500" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center">
        <AlertCircle className="text-red-500" size={32} />
        <p className="text-sm text-gray-600 dark:text-gray-300">{loadError}</p>
        <button onClick={() => navigate(-1)} className="text-sm text-orange-600 hover:underline">
          Volver
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-sm font-medium
          ${toast.type === 'ok' ? 'bg-green-600 text-white' : 'bg-red-600 text-white'}`}>
          {toast.type === 'ok' ? <Check size={16} /> : <AlertCircle size={16} />}
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="bg-white dark:bg-[#0d1117] border-b border-gray-200 dark:border-[#1e2535] px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="p-2 rounded-lg hover:bg-gray-100">
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Bitácora del Héroe</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">{course?.name ?? courseId} · Panel Docente</p>
          </div>
        </div>
      </div>

      {/* Tab bar */}
      <div className="bg-white dark:bg-[#0d1117] border-b border-gray-200 dark:border-[#1e2535]">
        <div className="max-w-5xl mx-auto px-6 flex gap-1">
          {(['missions', 'approvals', 'responses'] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-5 py-3 text-sm font-semibold border-b-2 transition-colors relative
                ${tab === t
                  ? 'border-orange-500 text-orange-600'
                  : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}`}
            >
              {t === 'missions' ? '📖 Misiones del Día' : t === 'approvals' ? '✅ Aprobaciones' : '📊 Respuestas'}
              {t === 'approvals' && pending.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-orange-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1">
                  {pending.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-5xl mx-auto p-6">

        {/* ══ MISSIONS TAB ══ */}
        {tab === 'missions' && (
          <div>
            {activeCourseValues.length === 0 && (
              <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                Este curso todavía no tiene valores activos configurados. Configúralos en el curso para crear nuevas misiones.
              </div>
            )}
            {/* Date navigator */}
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-3 py-2">
                <button onClick={() => changeDate(-1)} className="p-1 hover:bg-gray-100 rounded-lg">
                  <ChevronLeft size={18} />
                </button>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={e => setSelectedDate(e.target.value)}
                  className="text-sm font-semibold text-gray-700 dark:text-gray-100 focus:outline-none bg-transparent dark:bg-transparent"
                />
                <button onClick={() => changeDate(1)} className="p-1 hover:bg-gray-100 rounded-lg">
                  <ChevronRight size={18} />
                </button>
                {selectedDate !== todayStr() && (
                  <button
                    onClick={() => setSelectedDate(todayStr())}
                    className="ml-1 text-xs px-2 py-0.5 bg-orange-100 text-orange-700 rounded-full hover:bg-orange-200"
                  >
                    Hoy
                  </button>
                )}
              </div>
              <button
                onClick={openCreate}
                className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold rounded-xl transition-colors"
              >
                <Plus size={16} /> Nueva Misión
              </button>
            </div>

            {/* Mission form (inline) */}
            {showForm && (
              <MissionFormPanel
                form={form}
                stages={stages}
                students={courseStudents}
                valueSettings={activeCourseValues}
                legacyValue={editingMission && !activeCourseValues.some(
                  setting => setting.value_id === editingMission.value_tag
                ) ? {
                  id: editingMission.value_tag,
                  name: editingMission.value_name_snapshot ??
                    courseValueSettings.find(setting => setting.value_id === editingMission.value_tag)?.name_snapshot ??
                    editingMission.value_tag
                } : undefined}
                editing={!!editingMission}
                submitting={submitting}
                onChange={setForm}
                onSubmit={handleSubmitMission}
                onClose={closeForm}
              />
            )}

            {/* Missions list */}
            {loadingMissions ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-400" />
              </div>
            ) : missions.length === 0 ? (
              <div className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 p-12 text-center">
                <BookOpen size={36} className="text-gray-200 mx-auto mb-3" />
                <p className="text-gray-400 text-sm">Sin misiones para este día</p>
                <button onClick={openCreate} className="mt-3 text-sm text-orange-500 hover:underline">
                  + Crear primera misión
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {missions.map(m => (
                  <MissionCard
                    key={m.id}
                    mission={m}
                    loadingAudience={loadingAudience}
                    valueName={m.value_name_snapshot ??
                      courseValueSettings.find(setting => setting.value_id === m.value_tag)?.name_snapshot ??
                      m.value_tag}
                    onEdit={() => openEdit(m)}
                    onDeactivate={() => handleDeactivate(m)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ══ APPROVALS TAB ══ */}
        {tab === 'approvals' && (
          <div>
            {loadingApprovals ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-400" />
              </div>
            ) : pending.length === 0 ? (
              <div className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 p-12 text-center">
                <CheckCircle2 size={36} className="text-green-300 mx-auto mb-3" />
                <p className="text-gray-500 font-semibold">¡Todo al día!</p>
                <p className="text-gray-400 text-sm mt-1">No hay respuestas pendientes de revisión</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pending.map(p => (
                  <ApprovalCard
                    key={p.id}
                    completion={p}
                    onApprove={() => handleApprove(p)}
                    onReject={() => { setRejectTarget(p); setRejectReason(''); }}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ══ RESPONSES TAB ══ */}
        {tab === 'responses' && (
          <div>
            {/* Date navigator (same as missions tab) */}
            <div className="flex items-center gap-2 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl px-3 py-2 mb-5 w-fit">
              <button onClick={() => changeDate(-1)} className="p-1 hover:bg-gray-100 rounded-lg">
                <ChevronLeft size={18} />
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={e => setSelectedDate(e.target.value)}
                className="text-sm font-semibold text-gray-700 dark:text-gray-100 focus:outline-none bg-transparent dark:bg-transparent"
              />
              <button onClick={() => changeDate(1)} className="p-1 hover:bg-gray-100 rounded-lg">
                <ChevronRight size={18} />
              </button>
              {selectedDate !== todayStr() && (
                <button
                  onClick={() => setSelectedDate(todayStr())}
                  className="ml-1 text-xs px-2 py-0.5 bg-orange-100 text-orange-700 rounded-full hover:bg-orange-200"
                >
                  Hoy
                </button>
              )}
            </div>

            {loadingMissions ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-400" />
              </div>
            ) : missions.length === 0 ? (
              <div className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 p-12 text-center">
                <BookOpen size={36} className="text-gray-200 mx-auto mb-3" />
                <p className="text-gray-400 text-sm">No hay misiones para este día</p>
              </div>
            ) : (
              <div className="space-y-3">
                {missions.map(m => (
                  <MissionResponseAccordion
                    key={m.id}
                    mission={m}
                    expanded={expandedMissions.has(m.id)}
                    loading={loadingResponses.has(m.id)}
                    responses={missionResponses[m.id]}
                    onToggle={() => toggleMissionExpand(m.id)}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Reject modal */}
      {rejectTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-40 p-4">
          <div className="bg-white dark:bg-[#141828] rounded-xl w-full max-w-md p-6">
            <h3 className="font-bold text-gray-900 mb-1">Rechazar respuesta</h3>
            <p className="text-sm text-gray-500 mb-4">
              El estudiante podrá reintentar (máx. 3 intentos).
            </p>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Motivo del rechazo <span className="text-red-500">*</span>
            </label>
            <textarea
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              rows={3}
              placeholder="Ej: La reflexión es muy breve, desarrolla más tu idea..."
              className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800/60 text-gray-900 dark:text-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-400 resize-none mb-4"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 rounded-lg"
              >
                Cancelar
              </button>
              <button
                onClick={handleReject}
                className="px-4 py-2 text-sm font-bold bg-red-600 hover:bg-red-700 text-white rounded-lg"
              >
                Rechazar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


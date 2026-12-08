import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import {
  ArrowLeft, Plus, ChevronLeft, ChevronRight, Check, X,
  AlertCircle, Edit2, EyeOff, BookOpen, Star, List, Zap, Eye,
  Clock, CheckCircle2, XCircle, Save, Users, ChevronDown, ChevronUp
} from 'lucide-react';
import { localDateStr } from '../../utils/dateLocal';

import { DailyMissionService } from '../../services/daily-mission.service';
import { courseService } from '../../services/course.service';
import { courseValueService } from '../../services/course-value.service';
import { stageService } from '../../services/stage.service';
import { userService } from '../../services/user.service';
import type {
  DailyMission,
  DailyMissionCompletion,
  CreateDailyMission,
  DailyMissionAudience,
  DailyMissionType,
  PendingDailyMissionCompletion
} from '../../types/daily-mission.types';
import type { Course } from '../../types/course.types';
import type { Stage } from '../../types/stage.types';
import type { User } from '../../types/user.types';
import type { CourseValueSetting } from '../../types/course-value.types';

// ── constants ────────────────────────────────────────────
const TYPE_LABELS: Record<DailyMissionType, { label: string; icon: React.ReactNode }> = {
  reflection:      { label: 'Reflexión',              icon: <BookOpen size={14} /> },
  rating:          { label: 'Valoración 1-5',          icon: <Star size={14} /> },
  multiple_choice: { label: 'Opción múltiple',         icon: <List size={14} /> },
  challenge:       { label: 'Reto práctico',           icon: <Zap size={14} /> },
  reading:         { label: 'Lectura y comprensión',   icon: <Eye size={14} /> },
};

const VALUE_COLORS: Record<string, string> = {
  responsabilidad: 'bg-orange-100 text-orange-700',
  innovacion:      'bg-yellow-100 text-yellow-700',
  resiliencia:     'bg-purple-100 text-purple-700',
  proactividad:    'bg-blue-100 text-blue-700',
  colaboracion:    'bg-green-100 text-green-700',
  perseverancia:   'bg-red-100 text-red-700',
  comunicacion:    'bg-teal-100 text-teal-700',
  creatividad:     'bg-pink-100 text-pink-700',
};

function offsetDate(base: string, days: number): string {
  const d = new Date(base + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return localDateStr(d);
}

function todayStr(): string {
  return localDateStr();
}

// ── form state ───────────────────────────────────────────
interface MissionFormState {
  title: string;
  description: string;
  instructions: string;
  type: DailyMissionType;
  options: string[];   // for multiple_choice
  min_words: string;   // for reflection
  value_tag: string;
  audience_type: DailyMissionAudience;
  assigned_student_ids: string[];
  stage_id: string;
  day_date: string;
  xp_reward: string;
  xp_bonus_session: string;
  requires_approval: boolean;
  allow_late_submission: boolean;
  is_session_linked: boolean;
}

const emptyForm = (
  date: string,
  stages: Stage[],
  valueSettings: CourseValueSetting[] = []
): MissionFormState => ({
  title: '',
  description: '',
  instructions: '',
  type: 'reflection',
  options: ['', '', '', ''],
  min_words: '30',
  value_tag: valueSettings.find(setting =>
    setting.value_id === 'responsabilidad' && setting.is_active
  )?.value_id ?? valueSettings.find(setting => setting.is_active)?.value_id ?? '',
  audience_type: 'course',
  assigned_student_ids: [],
  stage_id: stages.find(s => s.is_active)?.id ?? stages[0]?.id ?? '',
  day_date: date,
  xp_reward: '5',
  xp_bonus_session: '',
  requires_approval: false,
  allow_late_submission: true,
  is_session_linked: false,
});

function missionToForm(m: DailyMission): MissionFormState {
  return {
    title: m.title,
    description: m.description,
    instructions: m.instructions ?? '',
    type: m.type,
    options: m.options?.length ? [...m.options, ...Array(4).fill('')].slice(0, 4) : ['', '', '', ''],
    min_words: String(m.min_words ?? 30),
    value_tag: m.value_tag,
    audience_type: m.audience_type ?? 'course',
    assigned_student_ids: [],
    stage_id: m.stage_id,
    day_date: m.day_date,
    xp_reward: String(m.xp_reward ?? 5),
    xp_bonus_session: m.xp_bonus_session ? String(m.xp_bonus_session) : '',
    requires_approval: m.requires_approval,
    allow_late_submission: m.allow_late_submission,
    is_session_linked: m.is_session_linked,
  };
}

// ── helpers ───────────────────────────────────────────────
function renderResponsePreview(p: PendingDailyMissionCompletion): React.ReactNode {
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
        {[1, 2, 3, 4, 5].map(n => (
          <Star key={n} size={16}
            className={n <= (p.response_rating ?? 0) ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'} />
        ))}
      </div>
    );
  }
  if (p.response_option) {
    return <span className="text-sm font-semibold text-indigo-700">Opción: {p.response_option}</span>;
  }
  return <span className="text-sm text-gray-400 italic">Sin respuesta registrada</span>;
}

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

// ══════════════════════════════════════════════════════════
// MISSION FORM PANEL
// ══════════════════════════════════════════════════════════
interface MissionFormPanelProps {
  form: MissionFormState;
  stages: Stage[];
  students: User[];
  valueSettings: CourseValueSetting[];
  legacyValue?: { id: string; name: string };
  editing: boolean;
  submitting: boolean;
  onChange: (f: MissionFormState) => void;
  onSubmit: () => void;
  onClose: () => void;
}

function MissionFormPanel({
  form,
  stages,
  students,
  valueSettings,
  legacyValue,
  editing,
  submitting,
  onChange,
  onSubmit,
  onClose
}: MissionFormPanelProps) {
  const set = (patch: Partial<MissionFormState>) => onChange({ ...form, ...patch });

  // Shared input class — matches .input-field semantics but slightly smaller
  const inputCls =
    'w-full px-3 py-2.5 text-sm border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-gray-900 dark:text-gray-100 rounded-xl placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 dark:focus:border-orange-500 transition-all';
  const selectCls =
    'w-full px-3 py-2.5 text-sm border border-gray-200 dark:border-white/10 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 dark:focus:border-orange-500 transition-all';
  const labelCls = 'block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1.5';

  return (
    <div className="bg-white dark:bg-white/3 border border-gray-200 dark:border-white/10 rounded-2xl p-6 mb-5 shadow-sm">

      {/* ── Header ── */}
      <div className="flex items-start gap-3 pb-5 mb-5 border-b border-gray-100 dark:border-white/10">
        <div className="p-2.5 bg-orange-100 dark:bg-orange-900/30 rounded-xl shrink-0">
          <BookOpen size={18} className="text-orange-600 dark:text-orange-400" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-gray-900 dark:text-white text-base">
            {editing ? 'Editar misión del día' : 'Nueva misión del día'}
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Completa los campos y publica la misión para tus estudiantes
          </p>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 hover:bg-gray-100 dark:hover:bg-white/5 rounded-lg transition-colors shrink-0"
        >
          <X size={16} className="text-gray-500 dark:text-gray-400" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4">

        {/* ─── Sección: Contenido ─── */}
        <div className="col-span-2">
          <p className="text-[11px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-widest mb-3">
            Contenido
          </p>
        </div>

        {/* Title */}
        <div className="col-span-2">
          <label className={labelCls}>Título <span className="text-red-500">*</span></label>
          <input
            type="text"
            value={form.title}
            onChange={e => set({ title: e.target.value })}
            placeholder="Ej: ¿Qué aprendí hoy?"
            maxLength={120}
            className={inputCls}
          />
        </div>

        {/* Description */}
        <div className="col-span-2">
          <label className={labelCls}>Pregunta / Instrucción <span className="text-red-500">*</span></label>
          <textarea
            value={form.description}
            onChange={e => set({ description: e.target.value })}
            placeholder="Escribe la instrucción o pregunta principal para el estudiante..."
            rows={3}
            maxLength={600}
            className={`${inputCls} resize-none`}
          />
          <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1 text-right">
            {form.description.length}/600
          </p>
        </div>

        {/* Instructions (optional) */}
        <div className="col-span-2">
          <label className={labelCls}>
            Instrucciones adicionales{' '}
            <span className="text-gray-400 dark:text-gray-500 normal-case font-normal">(opcional)</span>
          </label>
          <textarea
            value={form.instructions}
            onChange={e => set({ instructions: e.target.value })}
            placeholder="Contexto extra, recursos, ejemplos..."
            rows={2}
            maxLength={400}
            className={`${inputCls} resize-none`}
          />
        </div>

        {/* ─── Sección: Respuesta ─── */}
        <div className="col-span-2 mt-1">
          <p className="text-[11px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-widest mb-3">
            Tipo de respuesta
          </p>
        </div>

        {/* Type */}
        <div>
          <label className={labelCls}>Tipo</label>
          <select
            value={form.type}
            onChange={e => set({ type: e.target.value as DailyMissionType })}
            className={selectCls}
          >
            {(Object.entries(TYPE_LABELS) as [DailyMissionType, { label: string }][]).map(([v, { label }]) => (
              <option key={v} value={v}>{label}</option>
            ))}
          </select>
        </div>

        {/* Value tag */}
        <div>
          <label className={labelCls}>Competencia / Valor</label>
          <select
            value={form.value_tag}
            onChange={e => set({ value_tag: e.target.value })}
            className={selectCls}
          >
            {valueSettings.map(setting => (
              <option key={setting.value_id} value={setting.value_id}>{setting.name_snapshot}</option>
            ))}
            {legacyValue && (
              <option value={legacyValue.id}>{legacyValue.name} (histórico)</option>
            )}
          </select>
        </div>

        {/* Audience */}
        <div className="col-span-2">
          <label className={labelCls}>Destinatarios</label>
          <div className="space-y-2 rounded-xl border border-gray-200 dark:border-white/10 p-3">
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
              <input
                type="radio"
                name="daily-mission-audience"
                checked={form.audience_type === 'course'}
                onChange={() => set({
                  audience_type: 'course',
                  assigned_student_ids: []
                })}
                className="accent-orange-500"
              />
              Todo el curso
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
              <input
                type="radio"
                name="daily-mission-audience"
                checked={form.audience_type === 'selected'}
                onChange={() => set({ audience_type: 'selected' })}
                className="accent-orange-500"
              />
              Estudiantes seleccionados
            </label>
            {form.audience_type === 'selected' && (
              <div className="max-h-48 overflow-y-auto rounded-lg border border-gray-100 dark:border-white/10">
                {students.length === 0 ? (
                  <p className="p-3 text-xs text-gray-500">No hay estudiantes matriculados disponibles.</p>
                ) : students.map(student => (
                  <label
                    key={student.id}
                    className="flex items-center gap-2 border-b border-gray-100 dark:border-white/5 px-3 py-2 text-sm last:border-0"
                  >
                    <input
                      type="checkbox"
                      checked={form.assigned_student_ids.includes(student.id)}
                      onChange={event => set({
                        assigned_student_ids: event.target.checked
                          ? [...new Set([...form.assigned_student_ids, student.id])]
                          : form.assigned_student_ids.filter(id => id !== student.id)
                      })}
                      className="accent-orange-500"
                    />
                    <span className="text-gray-800 dark:text-gray-200">{student.name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Min words (only reflection) */}
        {form.type === 'reflection' && (
          <div>
            <label className={labelCls}>Mínimo de palabras</label>
            <input
              type="number"
              min={0}
              max={500}
              value={form.min_words}
              onChange={e => set({ min_words: e.target.value })}
              className={inputCls}
            />
          </div>
        )}

        {/* Options (only multiple_choice) */}
        {form.type === 'multiple_choice' && (
          <div className="col-span-2">
            <label className={labelCls}>Opciones (mínimo 2)</label>
            <div className="space-y-2">
              {form.options.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400 text-xs flex items-center justify-center font-bold shrink-0">
                    {['A','B','C','D'][idx]}
                  </span>
                  <input
                    type="text"
                    value={opt}
                    onChange={e => {
                      const opts = [...form.options];
                      opts[idx] = e.target.value;
                      set({ options: opts });
                    }}
                    placeholder={`Opción ${['A','B','C','D'][idx]}`}
                    className={inputCls}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ─── Sección: Configuración ─── */}
        <div className="col-span-2 mt-1">
          <p className="text-[11px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-widest mb-3">
            Configuración
          </p>
        </div>

        {/* Date */}
        <div>
          <label className={labelCls}>Fecha disponible</label>
          <input
            type="date"
            value={form.day_date}
            onChange={e => set({ day_date: e.target.value })}
            className={inputCls}
          />
        </div>

        {/* Stage */}
        <div>
          <label className={labelCls}>Etapa del curso</label>
          <select
            value={form.stage_id}
            onChange={e => set({ stage_id: e.target.value })}
            className={selectCls}
          >
            {stages.map(s => (
              <option key={s.id} value={s.id}>
                {s.name}{s.is_active ? ' ✓ activa' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* XP reward */}
        <div>
          <label className={labelCls}>XP base <span className="text-red-500">*</span></label>
          <div className="relative">
            <input
              type="number"
              min={1}
              max={100}
              value={form.xp_reward}
              onChange={e => set({ xp_reward: e.target.value })}
              className={inputCls}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-orange-500 font-bold pointer-events-none">XP</span>
          </div>
        </div>

        {/* XP bonus session */}
        <div>
          <label className={labelCls}>
            XP bono en clase{' '}
            <span className="text-gray-400 dark:text-gray-500 normal-case font-normal">(opcional)</span>
          </label>
          <div className="relative">
            <input
              type="number"
              min={0}
              max={50}
              value={form.xp_bonus_session}
              onChange={e => set({ xp_bonus_session: e.target.value })}
              placeholder="0"
              className={inputCls}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-orange-500 font-bold pointer-events-none">XP</span>
          </div>
        </div>

        {/* ─── Opciones ─── */}
        <div className="col-span-2">
          <p className="text-[11px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-widest mb-3">
            Opciones
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { key: 'requires_approval', emoji: '🔍', label: 'Requiere aprobación manual', hint: 'El docente revisa antes de otorgar XP' },
              { key: 'allow_late_submission', emoji: '⏰', label: 'Entrega tardía', hint: 'Los estudiantes pueden responder fuera de la fecha' },
              { key: 'is_session_linked', emoji: '🔗', label: 'Solo en sesión', hint: 'Solo disponible mientras la clase está activa' },
            ].map(({ key, emoji, label, hint }) => {
              const checked = form[key as keyof MissionFormState] as boolean;
              return (
                <label
                  key={key}
                  className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                    checked
                      ? 'border-orange-300 dark:border-orange-700 bg-orange-50 dark:bg-orange-950/30'
                      : 'border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={e => set({ [key]: e.target.checked } as Partial<MissionFormState>)}
                    className="mt-0.5 w-4 h-4 rounded accent-orange-500 cursor-pointer shrink-0"
                  />
                  <div>
                    <p className="text-xs font-semibold text-gray-800 dark:text-gray-200">
                      {emoji} {label}
                    </p>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">{hint}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Footer ── */}
      <div className="flex items-center justify-end gap-3 mt-6 pt-5 border-t border-gray-100 dark:border-white/10">
        <button
          onClick={onClose}
          className="px-4 py-2.5 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 rounded-xl transition-colors"
        >
          Cancelar
        </button>
        <button
          onClick={onSubmit}
          disabled={submitting}
          className="flex items-center gap-2 px-5 py-2.5 text-sm font-bold rounded-xl transition-all
            bg-linear-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600
            text-white shadow-[0_4px_16px_-2px_rgba(249,115,22,0.35)]
            hover:shadow-[0_6px_20px_-2px_rgba(249,115,22,0.45)]
            disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {submitting ? (
            <>
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Guardando...
            </>
          ) : editing ? (
            <><Save size={15} /> Guardar cambios</>
          ) : (
            <><BookOpen size={15} /> Crear misión</>
          )}
        </button>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════
// MISSION CARD
// ══════════════════════════════════════════════════════════
interface MissionCardProps {
  mission: DailyMission;
  loadingAudience: boolean;
  valueName: string;
  onEdit: () => void;
  onDeactivate: () => void;
}

function MissionCard({
  mission,
  loadingAudience,
  valueName,
  onEdit,
  onDeactivate
}: MissionCardProps) {
  const typeInfo = TYPE_LABELS[mission.type];
  return (
    <div className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 p-4 hover:border-orange-200 transition-colors">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="font-bold text-gray-900 text-sm">{mission.title}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${VALUE_COLORS[mission.value_tag] ?? 'bg-gray-100 text-gray-600'}`}>
              {valueName}
            </span>
            <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 dark:text-gray-400">
              {typeInfo.icon} {typeInfo.label}
            </span>
            {mission.requires_approval && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">🔍 Revisión</span>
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

// ══════════════════════════════════════════════════════════
// APPROVAL CARD
// ══════════════════════════════════════════════════════════
interface ApprovalCardProps {
  completion: PendingDailyMissionCompletion & { student_display_name: string };
  onApprove: () => void;
  onReject: () => void;
}

function ApprovalCard({ completion: p, onApprove, onReject }: ApprovalCardProps) {
  return (
    <div className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 p-4">
      <div className="flex items-start justify-between gap-4 mb-3">
        <div>
          <p className="font-bold text-gray-900 text-sm">{p.student_display_name}</p>
          <p className="text-xs text-gray-500 mt-0.5">
            <span className={`mr-1 px-2 py-0.5 rounded-full text-xs font-medium ${VALUE_COLORS[p.mission_value_tag] ?? 'bg-gray-100 text-gray-600'}`}>
              {p.mission_value_name ?? p.mission_value_tag}
            </span>
            {p.mission_title}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Clock size={12} className="text-gray-400" />
          <span className="text-xs text-gray-400">
            {p.completed_at?.toDate().toLocaleDateString('es', { day: 'numeric', month: 'short' })}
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

// ══════════════════════════════════════════════════════════
// MISSION RESPONSE ACCORDION
// ══════════════════════════════════════════════════════════
interface MissionResponseAccordionProps {
  mission: DailyMission;
  expanded: boolean;
  loading: boolean;
  responses?: (DailyMissionCompletion & { student_display_name: string })[];
  onToggle: () => void;
}

function getStatusBadge(status: string): { label: string; cls: string } {
  switch (status) {
    case 'auto_approved': return { label: '✓ Auto', cls: 'bg-green-100 text-green-700' };
    case 'approved':      return { label: '✓ Aprobado', cls: 'bg-green-100 text-green-700' };
    case 'pending_approval': return { label: '⏳ Pendiente', cls: 'bg-orange-100 text-orange-700' };
    case 'rejected':      return { label: '✗ Rechazado', cls: 'bg-red-100 text-red-700' };
    default: return { label: status, cls: 'bg-gray-100 text-gray-600' };
  }
}

function renderResponseContent(c: DailyMissionCompletion): React.ReactNode {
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
        {[1, 2, 3, 4, 5].map(n => (
          <Star key={n} size={16}
            className={n <= (c.response_rating ?? 0) ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'} />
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

function MissionResponseAccordion({ mission, expanded, loading, responses, onToggle }: MissionResponseAccordionProps) {
  const typeInfo = TYPE_LABELS[mission.type];
  const count = responses?.length ?? 0;

  return (
    <div className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden">
      {/* Header — click to toggle */}
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors text-left"
      >
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="font-bold text-gray-900 dark:text-white text-sm truncate">{mission.title}</span>
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${VALUE_COLORS[mission.value_tag] ?? 'bg-gray-100 text-gray-600'}`}>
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

      {/* Body */}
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
              {responses.map(c => {
                const { label, cls } = getStatusBadge(c.approval_status);
                const submittedAt = c.completed_at?.toDate?.();
                return (
                  <div
                    key={c.id}
                    className="bg-gray-50 dark:bg-white/5 rounded-lg border border-gray-100 dark:border-white/10 px-3 py-2.5"
                  >
                    {/* Row: avatar + name + time + status */}
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 rounded-full bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 text-xs font-bold flex items-center justify-center shrink-0">
                          {c.student_display_name.charAt(0).toUpperCase()}
                        </div>
                        <span className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                          {c.student_display_name}
                        </span>
                        {c.is_late_submission && (
                          <span className="text-xs px-1.5 py-0.5 bg-yellow-100 text-yellow-700 rounded-full shrink-0">⏰ Tardía</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {submittedAt && (
                          <span className="text-xs text-gray-400">
                            {submittedAt.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                        <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${cls}`}>
                          {label}
                        </span>
                      </div>
                    </div>

                    {/* Response content */}
                    {renderResponseContent(c)}

                    {/* Rejection reason */}
                    {c.approval_status === 'rejected' && c.rejection_reason && (
                      <p className="mt-1.5 text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/30 rounded px-2 py-1">
                        <span className="font-semibold">Motivo:</span> {c.rejection_reason}
                      </p>
                    )}

                    {/* XP info */}
                    <div className="flex gap-3 mt-1.5 text-xs text-gray-400">
                      {c.xp_earned > 0 && <span>✨ {c.xp_earned} XP otorgado</span>}
                      {c.xp_pending && c.xp_pending > 0 && <span>⏳ {c.xp_pending} XP pendiente</span>}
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

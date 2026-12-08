import React, { useCallback, useContext, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Flame, Trophy, Calendar, ArrowLeft, BookOpen,
  CheckCircle, Clock, XCircle, ChevronDown, ChevronUp,
  Star, Send, AlertCircle, ChevronLeft, ChevronRight
} from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { DailyMissionService } from '../../services/daily-mission.service';
import { localDateStr } from '../../utils/dateLocal';
import { courseService } from '../../services/course.service';
import { userService } from '../../services/user.service';
import { StreakService } from '../../services/streak.service';
import StreakHeatmap from '../../components/Bitacora/StreakHeatmap';
import ShieldPanel from '../../components/Bitacora/ShieldPanel';
import type { DailyMission, DailyMissionCompletion } from '../../types/daily-mission.types';
import type { Course } from '../../types/course.types';
import type { StreakData } from '../../types/user.types';

// ─── Mission form state ────────────────────────────────────────────────────

interface FormState {
  responseText: string;
  responseRating: number;
  responseOption: string;
}

const DEFAULT_FORM: FormState = { responseText: '', responseRating: 0, responseOption: '' };

// ─── Inline mission form ───────────────────────────────────────────────────

interface MissionFormProps {
  mission: DailyMission;
  onSubmit: (data: FormState) => Promise<void>;
  submitting: boolean;
}

const MissionForm: React.FC<MissionFormProps> = ({ mission, onSubmit, submitting }) => {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [error, setError] = useState('');

  const validate = (): string => {
    if (mission.type === 'reflection' || mission.type === 'challenge') {
      if (!form.responseText.trim()) return 'Escribe tu respuesta antes de enviar';
      const words = form.responseText.trim().split(/\s+/).length;
      const min = mission.min_words ?? 0;
      if (min > 0 && words < min) return `Escribe al menos ${min} palabras (tienes ${words})`;
    }
    if (mission.type === 'rating' && form.responseRating === 0)
      return 'Selecciona una puntuación';
    if (mission.type === 'multiple_choice' && !form.responseOption)
      return 'Selecciona una opción';
    return '';
  };

  const handleSubmit = async () => {
    const err = validate();
    if (err) { setError(err); return; }
    setError('');
    await onSubmit(form);
  };

  return (
    <div className="mt-3 pt-3 border-t border-gray-200 dark:border-white/10 space-y-3">

      {mission.type === 'reflection' || mission.type === 'challenge' ? (
        <div>
          <textarea
            value={form.responseText}
            onChange={e => setForm(f => ({ ...f, responseText: e.target.value }))}
            placeholder={
              mission.type === 'reflection'
                ? 'Escribe tu reflexión aquí...'
                : 'Describe cómo resolviste el reto...'
            }
            rows={4}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800/60 text-gray-900 dark:text-gray-100 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-orange-400 placeholder:text-gray-400 dark:placeholder:text-gray-500"
          />
          {mission.min_words && mission.min_words > 0 && (
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
              Palabras: {form.responseText.trim() ? form.responseText.trim().split(/\s+/).length : 0}
              {' '}/ mín. {mission.min_words}
            </p>
          )}
        </div>
      ) : null}

      {mission.type === 'rating' && (
        <div>
          <p className="text-sm text-gray-600 dark:text-gray-300 mb-2">Selecciona tu puntuación:</p>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map(n => (
              <button
                key={n}
                onClick={() => setForm(f => ({ ...f, responseRating: n }))}
                className={[
                  'w-10 h-10 rounded-full border-2 font-semibold text-sm transition-colors',
                  form.responseRating === n
                    ? 'bg-orange-500 border-orange-500 text-white'
                    : 'bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:border-orange-400'
                ].join(' ')}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="flex gap-2 mt-1">
            {['Muy bajo', '', '', '', 'Muy alto'].map((label, i) => (
              <span key={i} className="w-10 text-center text-[10px] text-gray-400 dark:text-gray-500">{label}</span>
            ))}
          </div>
          <textarea
            value={form.responseText}
            onChange={e => setForm(f => ({ ...f, responseText: e.target.value }))}
            placeholder="Comentario adicional (opcional)..."
            rows={2}
            className="w-full mt-2 px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800/60 text-gray-900 dark:text-gray-100 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-orange-400 placeholder:text-gray-400 dark:placeholder:text-gray-500"
          />
        </div>
      )}

      {mission.type === 'multiple_choice' && (
        <div className="space-y-2">
          {(mission.options ?? []).map((opt, idx) => {
            const letters = ['A', 'B', 'C', 'D'];
            const letter = letters[idx] ?? String(idx + 1);
            return (
              <button
                key={idx}
                onClick={() => setForm(f => ({ ...f, responseOption: letter }))}
                className={[
                  'w-full text-left flex items-center gap-3 px-4 py-3 border-2 rounded-lg transition-colors text-sm',
                  form.responseOption === letter
                    ? 'bg-orange-50 dark:bg-orange-950/40 border-orange-400 text-orange-900 dark:text-orange-200'
                    : 'bg-white dark:bg-white/5 border-gray-200 dark:border-white/10 text-gray-800 dark:text-gray-200 hover:border-gray-300 dark:hover:border-white/20'
                ].join(' ')}
              >
                <span className={[
                  'w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0',
                  form.responseOption === letter ? 'bg-orange-500 text-white' : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
                ].join(' ')}>
                  {letter}
                </span>
                {opt}
              </button>
            );
          })}
        </div>
      )}

      {mission.type === 'reading' && (
        <div className="space-y-3">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={form.responseText === 'confirmed'}
              onChange={e => setForm(f => ({
                ...f,
                responseText: e.target.checked ? 'confirmed' : ''
              }))}
              className="mt-0.5 w-4 h-4 accent-orange-500"
            />
            <span className="text-sm text-gray-700 dark:text-gray-200">
              Leí el contenido y lo comprendí
            </span>
          </label>
          <textarea
            value={form.responseText === 'confirmed' ? '' : form.responseText === '' ? '' : form.responseText}
            onChange={e => {
              if (form.responseText !== 'confirmed')
                setForm(f => ({ ...f, responseText: e.target.value }));
            }}
            placeholder="Comentario o pregunta (opcional)..."
            rows={2}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800/60 text-gray-900 dark:text-gray-100 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-orange-400 placeholder:text-gray-400 dark:placeholder:text-gray-500"
          />
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/40 rounded-lg px-3 py-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      <button
        onClick={handleSubmit}
        disabled={submitting}
        className="w-full px-4 py-2 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white rounded-lg transition-colors text-sm font-medium flex items-center justify-center gap-2"
      >
        <Send className="w-4 h-4" />
        {submitting ? 'Enviando...' : 'Enviar respuesta'}
      </button>
    </div>
  );
};

// ─── Mission card ──────────────────────────────────────────────────────────

interface MissionCardProps {
  mission: DailyMission;
  completion: DailyMissionCompletion | undefined;
  onComplete: (mission: DailyMission, data: FormState) => Promise<void>;
  isPastDate?: boolean;
  isFutureDate?: boolean;
}

const TYPE_LABELS: Record<string, string> = {
  reflection: 'Reflexión',
  rating: 'Valoración',
  multiple_choice: 'Opción múltiple',
  challenge: 'Reto',
  reading: 'Lectura'
};

const VALUE_COLORS: Record<string, string> = {
  responsabilidad: 'bg-orange-100 text-orange-700',
  innovacion: 'bg-yellow-100 text-yellow-700',
  resiliencia: 'bg-purple-100 text-purple-700',
  puntualidad: 'bg-blue-100 text-blue-700',
  proactividad: 'bg-green-100 text-green-700'
};

// ─── Completed response viewer ─────────────────────────────────────────────

const STATUS_LABEL: Record<string, string> = {
  auto_approved:    'Aprobada automáticamente',
  pending_approval: 'Pendiente de revisión',
  approved:         'Aprobada',
  rejected:         'Rechazada',
};

const CompletedResponseView: React.FC<{
  mission: DailyMission;
  completion: DailyMissionCompletion;
}> = ({ mission, completion }) => {
  const renderContent = () => {
    if (mission.type === 'reflection' || mission.type === 'challenge') {
      return (
        <p className="text-sm text-gray-700 dark:text-gray-200 whitespace-pre-wrap wrap-break-word">
          {completion.response_text}
        </p>
      );
    }
    if (mission.type === 'rating') {
      return (
        <div className="space-y-1">
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map(n => (
              <span
                key={n}
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                  n <= (completion.response_rating ?? 0)
                    ? 'bg-orange-500 text-white'
                    : 'bg-gray-200 dark:bg-gray-700 text-gray-400'
                }`}
              >{n}</span>
            ))}
          </div>
          {completion.response_text && (
            <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">{completion.response_text}</p>
          )}
        </div>
      );
    }
    if (mission.type === 'multiple_choice') {
      const idx = ['A', 'B', 'C', 'D'].indexOf(completion.response_option ?? '');
      return (
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-full bg-orange-500 text-white flex items-center justify-center text-xs font-bold shrink-0">
            {completion.response_option}
          </span>
          <span className="text-sm text-gray-700 dark:text-gray-200">
            {idx >= 0 && mission.options?.[idx] ? mission.options[idx] : `Opción ${completion.response_option}`}
          </span>
        </div>
      );
    }
    if (mission.type === 'reading') {
      return (
        <p className="text-sm text-gray-700 dark:text-gray-200">
          {completion.response_text === 'confirmed' ? '✓ Lectura confirmada' : completion.response_text}
        </p>
      );
    }
    return null;
  };

  return (
    <div className="mt-2 mb-3 bg-indigo-50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800/40 rounded-lg p-3">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">Tu respuesta</span>
        <div className="flex items-center gap-1.5 text-[10px] text-indigo-500 dark:text-indigo-400 flex-wrap justify-end">
          <span>{STATUS_LABEL[completion.approval_status] ?? completion.approval_status}</span>
          {completion.is_late_submission && <span>· Tardía</span>}
          {completion.xp_earned > 0 && (
            <span className="text-green-600 dark:text-green-400">· +{completion.xp_earned} XP</span>
          )}
        </div>
      </div>
      {renderContent()}
      {completion.rejection_reason && (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400 border-t border-red-200 dark:border-red-800/30 pt-2">
          Motivo del rechazo: {completion.rejection_reason}
        </p>
      )}
    </div>
  );
};

const MissionCard: React.FC<MissionCardProps> = ({ mission, completion, onComplete, isPastDate = false, isFutureDate = false }) => {
  const [expanded, setExpanded] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const isDone = completion && completion.approval_status !== 'rejected';
  const isPending = completion?.approval_status === 'pending_approval';
  const isRejected = completion?.approval_status === 'rejected';
  const canRetry = isRejected &&
    (completion?.retry_count ?? 0) < 2 &&
    mission.student_can_submit !== false;
  const canSubmit = mission.student_can_submit !== false && (!isDone || canRetry);

  const statusIcon = isDone && !isPending
    ? <CheckCircle className="w-5 h-5 text-green-500" />
    : isPending
    ? <Clock className="w-5 h-5 text-yellow-500" />
    : isRejected
    ? <XCircle className="w-5 h-5 text-red-500" />
    : <BookOpen className="w-5 h-5 text-orange-400" />;

  const handleSubmit = async (data: FormState) => {
    setSubmitting(true);
    await onComplete(mission, data);
    setSubmitting(false);
    setSuccessMsg('¡Enviado!');
    setExpanded(false);
  };

  return (
    <div className={[
      'border rounded-xl overflow-hidden transition-colors',
      isDone && !isPending ? 'border-green-200 bg-green-50/30' :
      isPending ? 'border-yellow-200 bg-yellow-50/30' :
      isRejected && !canRetry ? 'border-red-200 bg-red-50/30 opacity-60' :
      'border-gray-200 dark:border-white/10 bg-white dark:bg-white/5'
    ].join(' ')}>
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full text-left px-5 py-4 flex items-start gap-3"
      >
        <div className="mt-0.5 shrink-0">{statusIcon}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="font-semibold text-gray-900 dark:text-white text-sm">{mission.title}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full ${VALUE_COLORS[mission.value_tag] ?? 'bg-gray-100 text-gray-600'}`}>
              {mission.value_name_snapshot ?? mission.value_tag}
            </span>
            <span className="text-xs text-gray-400">{TYPE_LABELS[mission.type] ?? mission.type}</span>
          </div>
          <p className="text-xs text-gray-600 dark:text-gray-400">{mission.description}</p>
          <div className="flex items-center gap-3 mt-1.5 text-xs">
            <span className="flex items-center gap-1 text-orange-600">
              <Star className="w-3 h-3" /> +{mission.xp_reward} XP
            </span>
            {isPending && <span className="text-yellow-600">Pendiente de revisión</span>}
            {isRejected && <span className="text-red-600">Rechazada{canRetry ? ' — puedes reintentar' : ''}</span>}
            {isRejected && completion?.rejection_reason && (
              <span className="text-gray-500 italic truncate">{completion.rejection_reason}</span>
            )}
            {successMsg && <span className="text-green-600">{successMsg}</span>}
          </div>
        </div>
        {expanded
          ? <ChevronUp className="w-4 h-4 text-gray-400 shrink-0 mt-1" />
          : <ChevronDown className="w-4 h-4 text-gray-400 shrink-0 mt-1" />}
      </button>

      {expanded && (
        <div className="px-5 pb-4">
          {mission.instructions && (
            <p className="text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-white/5 rounded-lg px-3 py-2 mb-3">
              {mission.instructions}
            </p>
          )}

          {/* Show what the student already submitted */}
          {completion && (
            <CompletedResponseView mission={mission} completion={completion} />
          )}

          {/* Form section */}
          {canSubmit && (
            isFutureDate ? null :
            isPastDate && !mission.allow_late_submission ? (
              <p className="text-xs text-gray-400 dark:text-gray-500 text-center py-2 italic">
                Esta misión no admite entregas tardías
              </p>
            ) : (
              <>
                {isPastDate && !canRetry && (
                  <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 rounded-lg px-3 py-2 mb-3">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    Entrega tardía — suma XP pero no cuenta para la racha
                  </div>
                )}
                <MissionForm
                  mission={mission}
                  onSubmit={handleSubmit}
                  submitting={submitting}
                />
              </>
            )
          )}
        </div>
      )}
    </div>
  );
};

// ─── Main page ─────────────────────────────────────────────────────────────

export default function BitacoraPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const authContext = useContext(AuthContext);
  const currentUser = authContext?.user;
  const { refreshUserProfile } = authContext!;

  const [userProfile, setUserProfile] = useState(authContext?.userProfile ?? null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState(courseId ?? '');
  const [missions, setMissions] = useState<DailyMission[]>([]);
  const [completions, setCompletions] = useState<DailyMissionCompletion[]>([]);
  const [streak, setStreak] = useState<StreakData | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  const today = localDateStr();
  const [selectedDate, setSelectedDate] = useState(today);

  // Earliest day the student can navigate back to
  const minDate = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return localDateStr(d);
  })();

  const goPrevDay = () => {
    const d = new Date(selectedDate + 'T00:00:00');
    d.setDate(d.getDate() - 1);
    const nd = localDateStr(d);
    if (nd >= minDate) { setSelectedDate(nd); setFeedback(''); }
  };

  const goNextDay = () => {
    const d = new Date(selectedDate + 'T00:00:00');
    d.setDate(d.getDate() + 1);
    const nd = localDateStr(d);
    if (nd <= today) { setSelectedDate(nd); setFeedback(''); }
  };

  const loadData = useCallback(async (date: string) => {
    if (!selectedCourseId || !currentUser) return;
    setLoading(true);
    try {
      const c = await DailyMissionService.getCompletionsByUser(currentUser.uid, selectedCourseId);
      const m = await DailyMissionService.getStudentMissionsByCourseAndDate(
        selectedCourseId,
        date,
        currentUser.uid,
        c.map(completion => completion.daily_mission_id)
      );
      setMissions(m);
      setCompletions(c);
    } catch (e) {
      console.error('Bitácora loadData error:', e);
    } finally {
      setLoading(false);
    }
  }, [currentUser, selectedCourseId]);

  useEffect(() => {
    let active = true;
    if (!currentUser || !selectedCourseId) {
      setStreak(null);
      return;
    }
    void StreakService.getStreakData(currentUser.uid, selectedCourseId)
      .then(data => {
        if (active) setStreak(data);
      })
      .catch(error => {
        console.error('Bitacora streak load error:', error);
      });
    return () => {
      active = false;
    };
  }, [currentUser, selectedCourseId]);

  // Load enrolled courses and sync profile
  useEffect(() => {
    if (!currentUser) return;
    (async () => {
      const profile = await userService.getById(currentUser.uid);
      setUserProfile(profile);

      const enrolled = await courseService.getEnrolledByUserId(currentUser.uid);
      if (enrolled.length === 0) { setLoading(false); return; }
      setCourses(enrolled);

      const initial = courseId ?? enrolled[0]?.id ?? '';
      setSelectedCourseId(initial);
    })();
  }, [currentUser, courseId]);

  // Load missions + completions when course or selected date changes
  useEffect(() => {
    loadData(selectedDate);
  }, [loadData, selectedDate]);

  const handleComplete = async (mission: DailyMission, data: FormState) => {
    if (!currentUser) return;
    setFeedback('');

    const res = await DailyMissionService.completeMission({
      user_id: currentUser.uid,
      daily_mission_id: mission.id,
      ...(data.responseText ? { response_text: data.responseText } : {}),
      ...(data.responseRating ? { response_rating: data.responseRating } : {}),
      ...(data.responseOption ? { response_option: data.responseOption } : {})
    });

    setFeedback(res.message);
    if (res.success) {
      await refreshUserProfile();
      const profile = await userService.getById(currentUser.uid);
      setUserProfile(profile);
      if (selectedCourseId) {
        setStreak(await StreakService.getStreakData(currentUser.uid, selectedCourseId));
      }
      await loadData(selectedDate);
    }
  };

  const getCompletion = (missionId: string) =>
    completions.find(c => c.daily_mission_id === missionId);

  const completedCount = missions.filter(m => {
    const c = getCompletion(m.id);
    return c && c.approval_status !== 'rejected';
  }).length;

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Back */}
      <button
        onClick={() => navigate('/estudiante/dashboard')}
        className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Volver al Dashboard
      </button>

      {/* Header + streak stats */}
      <div className="bg-linear-to-br from-orange-50 to-amber-50 dark:from-orange-950/30 dark:to-amber-950/20 border border-orange-200 dark:border-orange-800/40 rounded-xl p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 bg-orange-500/15 rounded-xl">
            <Flame className="w-6 h-6 text-orange-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Bitácora del Héroe</h1>
            <p className="text-sm text-gray-600 dark:text-gray-400">Tu diario de actividad diaria</p>
          </div>
        </div>

        {/* Streak counters */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          <div className="bg-white dark:bg-white/5 rounded-lg p-3 text-center border border-orange-100 dark:border-orange-800/30">
            <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">
              {streak?.current_streak ?? 0}
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Racha actual</div>
          </div>
          <div className="bg-white dark:bg-white/5 rounded-lg p-3 text-center border border-orange-100 dark:border-orange-800/30">
            <div className="flex items-center justify-center gap-1 text-2xl font-bold text-yellow-600 dark:text-yellow-400">
              <Trophy className="w-5 h-5" />
              {streak?.longest_streak ?? 0}
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Récord</div>
          </div>
          <div className="bg-white dark:bg-white/5 rounded-lg p-3 text-center border border-orange-100 dark:border-orange-800/30">
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">
              {streak?.total_streak_days ?? 0}
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Días totales</div>
          </div>
        </div>

        {/* Heatmap */}
        {streak && (
          <div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-2 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              Últimos 14 días
            </p>
            <StreakHeatmap activityLog={streak.activity_log} days={14} />
            <div className="flex items-center gap-4 mt-2 text-[10px] text-gray-400 dark:text-gray-500">
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-green-500 inline-block" /> Activo</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-yellow-400 inline-block" /> Escudo</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-blue-300 inline-block" /> Justificado</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-gray-100 inline-block" /> Sin actividad</span>
            </div>
          </div>
        )}

        {/* Milestones reached */}
        {streak && streak.milestones_reached.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {streak.milestones_reached.sort((a, b) => a - b).map(m => (
              <span
                key={m}
                className="flex items-center gap-1 bg-orange-100 text-orange-700 text-xs px-2.5 py-1 rounded-full font-medium"
              >
                <Trophy className="w-3 h-3" /> {m} días
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Shield panel */}
      {streak && currentUser && userProfile && (
        <ShieldPanel
          userId={currentUser.uid}
          courseId={selectedCourseId}
          streak={streak}
          userXP={userProfile.xp_total ?? 0}
          onUpdated={async () => {
            await refreshUserProfile();
            const profile = await userService.getById(currentUser.uid);
            setUserProfile(profile);
            setStreak(await StreakService.getStreakData(currentUser.uid, selectedCourseId));
          }}
        />
      )}

      {/* Course selector (if multiple) */}
      {courses.length > 1 && (
        <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-4">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 block">
            Curso
          </label>
          <select
            value={selectedCourseId}
            onChange={e => {
              setSelectedCourseId(e.target.value);
              navigate(`/estudiante/bitacora/${e.target.value}`, { replace: true });
            }}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
          >
            {courses.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      )}

      {/* Missions section */}
      <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-6 shadow-sm">
        {/* Section header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-orange-500" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              {selectedDate === today ? 'Misiones de hoy' : 'Misiones del día'}
            </h2>
          </div>
          {!loading && missions.length > 0 && (
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {completedCount}/{missions.length} completadas
            </span>
          )}
        </div>

        {/* Date navigator */}
        <div className="flex items-center justify-between bg-gray-50 dark:bg-white/5 rounded-lg px-3 py-2 mb-5">
          <button
            onClick={goPrevDay}
            disabled={selectedDate <= minDate}
            className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Día anterior"
          >
            <ChevronLeft className="w-5 h-5 text-gray-500 dark:text-gray-400" />
          </button>
          <div className="text-center">
            <p className="text-sm font-medium text-gray-800 dark:text-white capitalize">
              {selectedDate === today
                ? 'Hoy'
                : new Date(selectedDate + 'T00:00:00').toLocaleDateString('es', {
                    weekday: 'long', day: 'numeric', month: 'long'
                  })}
            </p>
            {selectedDate !== today && (
              <button
                onClick={() => { setSelectedDate(today); setFeedback(''); }}
                className="text-xs text-orange-500 hover:text-orange-600 underline"
              >
                Ir a hoy
              </button>
            )}
          </div>
          <button
            onClick={goNextDay}
            disabled={selectedDate >= today}
            className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Día siguiente"
          >
            <ChevronRight className="w-5 h-5 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        {feedback && (
          <div className="mb-4 text-sm text-gray-700 dark:text-gray-200 bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800/40 rounded-lg px-4 py-3">
            {feedback}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500" />
          </div>
        ) : missions.length === 0 ? (
          <div className="text-center py-10 text-gray-400 dark:text-gray-500">
            <Calendar className="w-10 h-10 mx-auto mb-3 opacity-40" />
            <p className="font-medium">Sin misiones</p>
            <p className="text-sm mt-1">
              {selectedDate < today
                ? 'No se encontraron misiones para este día'
                : 'Tu docente aún no ha publicado misiones del día'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {missions.map(m => (
              <MissionCard
                key={m.id}
                mission={m}
                completion={getCompletion(m.id)}
                onComplete={handleComplete}
                isPastDate={selectedDate < today}
                isFutureDate={selectedDate > today}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

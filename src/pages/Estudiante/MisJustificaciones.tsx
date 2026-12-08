import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Shield, ChevronDown, ChevronUp } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { AbsenceJustificationService } from '../../services/absence-justification.service';
import { courseService } from '../../services/course.service';
import type { AbsenceJustification, JustificationType, JustificationCategory } from '../../types/absence-justification.types';
import type { Course } from '../../types/course.types';

// ── label maps ────────────────────────────────────────────
const TYPE_LABELS: Record<JustificationType, string> = {
  session: 'Sesión QR',
  daily_mission: 'Micro-misión',
  both: 'Sesión + Micro-misión',
};

const CATEGORY_LABELS: Record<JustificationCategory, { label: string; emoji: string }> = {
  medical: { label: 'Médica', emoji: '🏥' },
  family: { label: 'Familiar', emoji: '👨‍👩‍👧' },
  academic: { label: 'Académica', emoji: '📚' },
  other: { label: 'Otro', emoji: '📝' },
};

// ── group by course ───────────────────────────────────────
interface CourseGroup {
  course: Course | null;
  courseId: string;
  items: AbsenceJustification[];
}

function groupByCourse(
  justifications: AbsenceJustification[],
  courseMap: Map<string, Course>
): CourseGroup[] {
  const map = new Map<string, AbsenceJustification[]>();
  for (const j of justifications) {
    const arr = map.get(j.course_id) ?? [];
    arr.push(j);
    map.set(j.course_id, arr);
  }
  return Array.from(map.entries()).map(([courseId, items]) => ({
    courseId,
    course: courseMap.get(courseId) ?? null,
    items: items.sort((a, b) => b.absence_date.localeCompare(a.absence_date)),
  }));
}

// ── component ─────────────────────────────────────────────
export default function MisJustificaciones() {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();

  const [groups, setGroups] = useState<CourseGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!currentUser) return;
    (async () => {
      setLoading(true);
      const justifications = await AbsenceJustificationService.getByStudent(currentUser.uid);

      // Load courses for all referenced courseIds
      const courseIds = [...new Set(justifications.map(j => j.course_id))];
      const courseDocs = await Promise.all(courseIds.map(id => courseService.getById(id)));
      const courseMap = new Map<string, Course>();
      courseDocs.forEach(c => { if (c) courseMap.set(c.id, c); });

      const gs = groupByCourse(justifications, courseMap);
      setGroups(gs);
      // Expand all groups by default
      setExpanded(new Set(gs.map(g => g.courseId)));
      setLoading(false);
    })();
  }, [currentUser]);

  const toggle = (courseId: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(courseId)) {
        next.delete(courseId);
      } else {
        next.add(courseId);
      }
      return next;
    });
  };

  const total = groups.reduce((acc, g) => acc + g.items.length, 0);
  const active = groups.reduce((acc, g) => acc + g.items.filter(j => j.status === 'active').length, 0);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white dark:bg-[#0d1117] border-b border-gray-200 dark:border-[#1e2535] px-6 py-4">
        <div className="max-w-3xl mx-auto flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="p-2 rounded-lg hover:bg-gray-100">
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Mis Justificaciones</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">Registro de ausencias justificadas por tus docentes</p>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto p-6">
        {/* Stats bar */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-lg">🛡️</div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{total}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Total justificaciones</p>
            </div>
          </div>
          <div className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center text-lg">✅</div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{active}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Activas actualmente</p>
            </div>
          </div>
        </div>

        {/* Empty state */}
        {groups.length === 0 && (
          <div className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 p-12 text-center">
            <Shield size={40} className="text-gray-200 mx-auto mb-3" />
            <p className="font-semibold text-gray-500 mb-1">Sin justificaciones aún</p>
            <p className="text-sm text-gray-400">
              Cuando un docente otorgue una justificación por tu ausencia, aparecerá aquí.
            </p>
          </div>
        )}

        {/* Grouped by course */}
        <div className="space-y-4">
          {groups.map(g => (
            <div key={g.courseId} className="bg-white dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden">
              {/* Course header */}
              <button
                onClick={() => toggle(g.courseId)}
                className="w-full flex items-center justify-between px-5 py-4 hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-linear-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-sm font-bold">
                    {g.course?.name?.charAt(0) ?? '?'}
                  </div>
                  <div className="text-left">
                    <p className="font-semibold text-gray-900 text-sm">{g.course?.name ?? g.courseId}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {g.items.length} justificación{g.items.length !== 1 ? 'es' : ''}
                      {' · '}
                      <span className="text-green-600">
                        {g.items.filter(j => j.status === 'active').length} activas
                      </span>
                    </p>
                  </div>
                </div>
                {expanded.has(g.courseId)
                  ? <ChevronUp size={16} className="text-gray-400" />
                  : <ChevronDown size={16} className="text-gray-400" />
                }
              </button>

              {/* Items */}
              {expanded.has(g.courseId) && (
                <ul className="divide-y divide-gray-100 border-t border-gray-100">
                  {g.items.map(j => (
                    <li key={j.id} className="px-5 py-4">
                      <div className="flex items-start gap-3">
                        {/* Status dot */}
                        <div className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${j.status === 'active' ? 'bg-green-500' : 'bg-gray-300'}`} />

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className="font-semibold text-sm text-gray-900 dark:text-white">{j.absence_date}</span>
                            <span
                              className={`text-xs px-2 py-0.5 rounded-full font-medium
                                ${j.status === 'active'
                                  ? 'bg-green-100 text-green-800 border border-green-300'
                                  : 'bg-gray-100 text-gray-500 border border-gray-200'
                                }`}
                            >
                              {j.status === 'active' ? '✓ Activa' : '✗ Revocada'}
                            </span>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 dark:text-gray-400">
                              {CATEGORY_LABELS[j.category]?.emoji} {CATEGORY_LABELS[j.category]?.label}
                            </span>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                              {TYPE_LABELS[j.justification_type]}
                            </span>
                          </div>

                          <p className="text-sm text-gray-600 dark:text-gray-400">{j.reason}</p>

                          <div className="flex flex-wrap gap-3 mt-1">
                            {j.protects_streak && (
                              <span className="text-xs text-orange-600">🔥 Racha protegida</span>
                            )}
                            {j.adjust_attendance && (
                              <span className="text-xs text-blue-600">📊 Asistencia ajustada</span>
                            )}
                          </div>

                          {j.status === 'revoked' && j.revoke_reason && (
                            <p className="text-xs text-red-500 mt-1 italic">
                              Revocada: {j.revoke_reason}
                            </p>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

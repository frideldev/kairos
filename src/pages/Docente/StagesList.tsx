import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  CalendarRange,
  Target,
  Edit2,
  Trash2,
  ChevronDown,
  ChevronUp,
  AlertTriangle
} from 'lucide-react';
import { stageService } from '../../services/stage.service';
import { missionService } from '../../services/mission.service';
import { StageStatusBadge } from '../../components/StageStatusBadge';
import { StageForm } from './StageForm';
import type { Stage, StageWithMissions } from '../../types/stage.types';
import type { Course } from '../../types/course.types';

interface StagesListProps {
  course: Course;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getDaysRemaining(stage: Stage): { text: string; urgent: boolean } {
  const now = new Date();
  const end = stage.end_date.toDate();
  const diff = end.getTime() - now.getTime();
  if (diff <= 0) return { text: '', urgent: false };
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
  return { text: `${days}d restantes`, urgent: days <= 3 };
}

export function StagesList({ course }: StagesListProps) {
  const navigate = useNavigate();
  const [stages, setStages] = useState<StageWithMissions[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingStage, setEditingStage] = useState<Stage | null>(null);
  const [expandedHistory, setExpandedHistory] = useState(false);
  const [overlaps, setOverlaps] = useState<Set<string>>(new Set());

  const loadStages = useCallback(async () => {
    try {
      setLoading(true);
      const [raw, courseMissions] = await Promise.all([
        stageService.getByCourseIdWithStatus(course.id),
        missionService.getByCourseId(course.id)
      ]);

      const missionCounts = new Map<string, number>();
      courseMissions.forEach(mission => {
        if (mission.stage_id) {
          missionCounts.set(
            mission.stage_id,
            (missionCounts.get(mission.stage_id) ?? 0) + 1
          );
        }
      });
      const enriched: StageWithMissions[] = raw.map(stage => ({
        ...stage,
        mission_count: missionCounts.get(stage.id) ?? 0
      }));

      setStages(enriched);

      // Detectar solapamientos
      const pairs = stageService.findOverlaps(enriched);
      const ids = new Set(pairs.flat());
      setOverlaps(ids);
    } catch (err) {
      console.error('Error loading stages and mission counts:', err);
    } finally {
      setLoading(false);
    }
  }, [course.id]);

  useEffect(() => { loadStages(); }, [loadStages]);

  const handleDelete = async (stage: StageWithMissions) => {
    const missionCount = stage.mission_count ?? 0;
    const warning = missionCount > 0
      ? `Esta etapa tiene ${missionCount} misión(es) asignada(s). Las misiones quedarán sin etapa.\n\n¿Eliminar de todas formas?`
      : `¿Eliminar la etapa "${stage.name}"? Esta acción no se puede deshacer.`;
    if (!window.confirm(warning)) return;
    try {
      await stageService.softDelete(stage.id);
      await loadStages();
    } catch (err) {
      console.error('Error deleting stage:', err);
      alert('Error al eliminar la etapa.');
    }
  };

  const handleSaved = () => {
    setShowForm(false);
    setEditingStage(null);
    loadStages();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-500" />
      </div>
    );
  }

  const activeStages  = stages.filter(s => s.status === 'active');
  const upcomingStages = stages.filter(s => s.status === 'upcoming');
  const pastStages     = stages.filter(s => s.status === 'past');

  const renderStageCard = (stage: StageWithMissions) => (
    <div
      key={stage.id}
      className={`border rounded-xl p-5 transition-all ${
        overlaps.has(stage.id)
          ? 'border-amber-300 bg-amber-50'
          : stage.status === 'active'
          ? 'border-green-300 bg-green-50/30 shadow-sm'
          : 'border-gray-200 bg-white'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        {/* Left info */}
        <div className="flex items-start gap-3 min-w-0">
          <div className={`mt-0.5 p-1.5 rounded-lg shrink-0 ${
            stage.status === 'active'   ? 'bg-green-100' :
            stage.status === 'upcoming' ? 'bg-blue-100'  : 'bg-gray-100'
          }`}>
            <CalendarRange className={`w-5 h-5 ${
              stage.status === 'active'   ? 'text-green-600' :
              stage.status === 'upcoming' ? 'text-blue-600'  : 'text-gray-500'
            }`} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-semibold text-gray-900 truncate">{stage.name}</h3>
              <StageStatusBadge status={stage.status} size="sm" />
              {overlaps.has(stage.id) && (
                <span className="inline-flex items-center gap-1 text-xs text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                  <AlertTriangle className="w-3 h-3" /> Solapamiento
                </span>
              )}
            </div>
            {stage.description && (
              <p className="text-sm text-gray-600 mt-0.5 line-clamp-2">{stage.description}</p>
            )}
            <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
              <span>
                {formatDate(stage.start_date.toDate())} → {formatDate(stage.end_date.toDate())}
              </span>
              {stage.status === 'active' && (() => {
                const { text, urgent } = getDaysRemaining(stage);
                return text ? (
                  <span className={`font-medium ${urgent ? 'text-red-600 animate-pulse' : 'text-green-600'}`}>
                    {text}
                  </span>
                ) : null;
              })()}
            </div>
            <div className="flex items-center gap-1 mt-2 text-sm text-gray-500">
              <Target className="w-3.5 h-3.5" />
              {stage.mission_count === 0 ? (
                <span className="text-amber-600 flex items-center gap-1">
                  Sin misiones —{' '}
                  <button
                    onClick={() => navigate(`/docente/cursos/${course.id}/misiones?stage=${stage.id}`)}
                    className="underline hover:text-amber-700 transition-colors"
                  >
                    añadir ahora
                  </button>
                </span>
              ) : (
                <span>{stage.mission_count} misión{stage.mission_count !== 1 ? 'es' : ''}</span>
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => navigate(`/docente/cursos/${course.id}/misiones?stage=${stage.id}`)}
            className="p-2 text-gray-500 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
            title="Ver misiones de esta etapa"
          >
            <Target className="w-4 h-4" />
          </button>
          <button
            onClick={() => { setEditingStage(stage); setShowForm(true); }}
            className="p-2 text-gray-500 hover:text-secondary-600 hover:bg-secondary-50 rounded-lg transition-colors"
            title="Editar etapa"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleDelete(stage)}
            className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            title="Eliminar etapa"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-gray-900">Etapas del Curso</h2>
          <p className="text-sm text-gray-500 mt-1">
            Cada etapa agrupa misiones en un periodo de tiempo definido.
          </p>
        </div>
        <button
          onClick={() => { setEditingStage(null); setShowForm(true); }}
          className="flex items-center gap-2 px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white rounded-lg transition-colors text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          Nueva Etapa
        </button>
      </div>

      {stages.length === 0 ? (
        <div className="text-center py-16 border-2 border-dashed border-gray-200 rounded-xl">
          <CalendarRange className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500 font-medium mb-1">No hay etapas creadas</p>
          <p className="text-sm text-gray-400 mb-5">
            Crea una etapa para organizar las misiones por periodos de tiempo
          </p>
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 mx-auto px-5 py-2.5 bg-primary-500 hover:bg-primary-600 text-white rounded-lg transition-colors text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Crear primera etapa
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Etapa(s) en curso */}
          {activeStages.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-green-700 uppercase tracking-wide">
                🟢 En Curso
              </h3>
              {activeStages.map(renderStageCard)}
            </section>
          )}

          {/* Próximas */}
          {upcomingStages.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-blue-700 uppercase tracking-wide">
                🔵 Próximas
              </h3>
              {upcomingStages.map(renderStageCard)}
            </section>
          )}

          {/* Sin etapa activa */}
          {activeStages.length === 0 && upcomingStages.length === 0 && pastStages.length > 0 && (
            <div className="flex items-center gap-2 p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-sm text-yellow-800">
              <AlertTriangle className="w-4 h-4 shrink-0 text-yellow-500" />
              No hay ninguna etapa activa actualmente.
            </div>
          )}

          {/* Historial */}
          {pastStages.length > 0 && (
            <section className="space-y-3">
              <button
                onClick={() => setExpandedHistory(v => !v)}
                className="flex items-center gap-2 text-sm font-semibold text-gray-500 uppercase tracking-wide hover:text-gray-700 transition-colors"
              >
                {expandedHistory ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                📦 Historial ({pastStages.length})
              </button>
              {expandedHistory && (
                <div className="space-y-3 pl-2 border-l-2 border-gray-200">
                  {pastStages.map(renderStageCard)}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* Modal */}
      {showForm && (
        <StageForm
          courseId={course.id}
          worldId={course.world_id}
          stage={editingStage}
          existingStages={stages}
          onClose={() => { setShowForm(false); setEditingStage(null); }}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}

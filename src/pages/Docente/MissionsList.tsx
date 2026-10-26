import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Plus, Target, Search, Edit, Eye,
  ChevronDown, ChevronUp, CalendarRange, Layers
} from 'lucide-react';
import { missionService } from '../../services/mission.service';
import { courseService } from '../../services/course.service';
import { stageService } from '../../services/stage.service';
import { StageStatusBadge } from '../../components/StageStatusBadge';
import type { Mission } from '../../types/mission.types';
import type { Course } from '../../types/course.types';
import type { StageWithMissions } from '../../types/stage.types';

interface MissionCardProps {
  mission: Mission;
  courseId: string;
  onNavigate: (id: string) => void;
  onEdit: (id: string) => void;
}

function getTimeStatus(mission: Mission) {
  const now = new Date();
  const start = mission.start_time.toDate();
  const end = mission.end_time.toDate();
  if (now < start) return { text: 'Próxima', color: 'bg-blue-100 text-blue-700' };
  if (now > end)   return { text: 'Finalizada', color: 'bg-gray-100 text-gray-700' };
  const hours = Math.floor((end.getTime() - now.getTime()) / (1000 * 60 * 60));
  if (hours < 24)  return { text: `${hours}h restantes`, color: 'bg-orange-100 text-orange-700' };
  const days = Math.floor(hours / 24);
  return { text: `${days}d restantes`, color: 'bg-green-100 text-green-700' };
}

function MissionCard({ mission, courseId: _courseId, onNavigate, onEdit }: MissionCardProps) {
  const timeStatus = getTimeStatus(mission);
  return (
    <div className="bg-white rounded-lg border border-gray-200 hover:border-primary-300 hover:shadow-md transition-all p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div className="w-9 h-9 bg-secondary-100 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
            <Target className="w-5 h-5 text-secondary-600" />
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold text-gray-900 truncate">{mission.title}</h3>
            {mission.description && (
              <p className="text-sm text-gray-500 line-clamp-1 mt-0.5">{mission.description}</p>
            )}
            <div className="flex flex-wrap gap-1.5 mt-2">
              <span className={`px-2 py-0.5 rounded-full text-xs ${timeStatus.color}`}>
                {timeStatus.text}
              </span>
              <span className="px-2 py-0.5 bg-primary-100 text-primary-700 rounded-full text-xs">
                {mission.xp_reward} XP
              </span>
              {mission.syndicate_xp && mission.syndicate_xp > 0 && (
                <span className="px-2 py-0.5 bg-orange-100 text-orange-700 rounded-full text-xs">
                  {mission.syndicate_xp} XP Sind.
                </span>
              )}
              {mission.is_secret && (
                <span className="px-2 py-0.5 bg-purple-100 text-purple-700 rounded-full text-xs">
                  Secreta
                </span>
              )}
              {mission.requires_approval && (
                <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full text-xs">
                  Aprobación
                </span>
              )}
            </div>
            <p className="text-xs text-gray-400 mt-1.5">
              {mission.start_time.toDate().toLocaleDateString('es-ES')} →{' '}
              {mission.end_time.toDate().toLocaleDateString('es-ES')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => onNavigate(mission.id)}
            className="p-2 text-secondary-600 hover:bg-secondary-50 rounded-lg transition-colors"
            title="Ver detalles"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => onEdit(mission.id)}
            className="p-2 text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
            title="Editar"
          >
            <Edit className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function MissionsList() {
  const navigate = useNavigate();
  const { courseId } = useParams();
  const [searchParams] = useSearchParams();
  const preselectedStageId = searchParams.get('stage') ?? null;

  const [course, setCourse] = useState<Course | null>(null);
  const [allMissions, setAllMissions] = useState<Mission[]>([]);
  const [stages, setStages] = useState<StageWithMissions[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedHistory, setExpandedHistory] = useState(false);
  const [highlightedStageId, setHighlightedStageId] = useState<string | null>(preselectedStageId);

  const loadData = useCallback(async (cId: string) => {
    try {
      setLoading(true);
      const [courseData, missionsData, stagesData] = await Promise.all([
        courseService.getById(cId),
        missionService.getByCourseId(cId),
        stageService.getByCourseIdWithStatus(cId)
      ]);
      setCourse(courseData);
      setAllMissions(missionsData);
      setStages(stagesData);
    } catch (err) {
      console.error('Error loading missions:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (courseId) loadData(courseId);
  }, [courseId, loadData]);

  // Auto-expand history if preselected stage is in history
  useEffect(() => {
    if (!preselectedStageId || !stages.length) return;
    const stage = stages.find(s => s.id === preselectedStageId);
    if (stage?.status === 'past') setExpandedHistory(true);
  }, [preselectedStageId, stages]);

  const filterBySearch = (missions: Mission[]) => {
    if (!searchTerm.trim()) return missions;
    const term = searchTerm.toLowerCase();
    return missions.filter(m =>
      m.title.toLowerCase().includes(term) ||
      m.description?.toLowerCase().includes(term)
    );
  };

  const missionsByStage = (stageId: string) =>
    filterBySearch(allMissions.filter(m => m.stage_id === stageId));

  const unstagedMissions = filterBySearch(allMissions.filter(m => !m.stage_id));

  const activeStages    = stages.filter(s => s.status === 'active');
  const upcomingStages  = stages.filter(s => s.status === 'upcoming');
  const pastStages      = stages.filter(s => s.status === 'past');
  const noStagesAtAll   = stages.length === 0;

  const handleNavigate = (id: string) => navigate(`/docente/misiones/${id}`);
  const handleEdit     = (id: string) => navigate(`/docente/cursos/${courseId}/misiones/${id}/editar`);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500" />
      </div>
    );
  }

  const renderStageSection = (stage: StageWithMissions, missions: Mission[]) => {
    const isHighlighted = highlightedStageId === stage.id;
    return (
      <section
        key={stage.id}
        id={`stage-${stage.id}`}
        className={`space-y-3 rounded-xl p-4 transition-all ${
          isHighlighted ? 'ring-2 ring-primary-400 bg-primary-50/30' : ''
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 flex-wrap">
            <CalendarRange className={`w-4 h-4 ${
              stage.status === 'active'   ? 'text-green-600' :
              stage.status === 'upcoming' ? 'text-blue-600'  : 'text-gray-400'
            }`} />
            <span className="font-semibold text-gray-800">{stage.name}</span>
            <StageStatusBadge status={stage.status} size="sm" />
            <span className="text-xs text-gray-400">
              {stage.start_date.toDate().toLocaleDateString('es-ES')} →{' '}
              {stage.end_date.toDate().toLocaleDateString('es-ES')}
            </span>
          </div>
          <button
            onClick={() => navigate(`/docente/cursos/${courseId}/misiones/nueva`)}
            className="flex items-center gap-1 text-xs text-primary-600 hover:text-primary-700 transition-colors shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Añadir misión
          </button>
        </div>

        {missions.length === 0 ? (
          <p className="text-sm text-gray-400 italic pl-7">Sin misiones asignadas a esta etapa.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 pl-2">
            {missions.map(m => (
              <MissionCard
                key={m.id}
                mission={m}
                courseId={courseId!}
                onNavigate={handleNavigate}
                onEdit={handleEdit}
              />
            ))}
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Misiones</h1>
          {course && <p className="text-gray-600 mt-1">Curso: {course.name}</p>}
        </div>
        <button
          onClick={() => navigate(`/docente/cursos/${courseId}/misiones/nueva`)}
          className="flex items-center gap-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Nueva Misión
        </button>
      </div>

      {/* Search */}
      <div className="bg-white rounded-lg shadow p-4 space-y-2">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar misiones..."
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
        </div>
        {highlightedStageId && (
          <p className="flex items-center gap-2 text-sm text-primary-700">
            <CalendarRange className="w-4 h-4" />
            Etapa resaltada desde acceso directo.{' '}
            <button className="underline hover:no-underline" onClick={() => setHighlightedStageId(null)}>
              Quitar
            </button>
          </p>
        )}
      </div>

      {/* Empty state */}
      {allMissions.length === 0 && (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <Target className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No hay misiones creadas</h3>
          <p className="text-gray-500 mb-6">Comienza creando la primera misión para este curso</p>
          <button
            onClick={() => navigate(`/docente/cursos/${courseId}/misiones/nueva`)}
            className="bg-primary-500 text-white px-6 py-2 rounded-lg hover:bg-primary-600 transition-colors"
          >
            Crear Misión
          </button>
        </div>
      )}

      {/* ── Sin etapas configuradas: lista plana ─────────────────────────── */}
      {noStagesAtAll && allMissions.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
            <Layers className="w-4 h-4 shrink-0 text-blue-500" />
            Este curso aún no tiene etapas. Puedes crearlas desde la pestaña{' '}
            <button
              className="font-semibold underline hover:no-underline"
              onClick={() => navigate(`/docente/cursos/${courseId}`)}
            >
              Etapas
            </button>{' '}
            del curso para organizar estas misiones.
          </div>
          <div className="grid grid-cols-1 gap-3">
            {filterBySearch(allMissions).map(m => (
              <MissionCard
                key={m.id} mission={m} courseId={courseId!}
                onNavigate={handleNavigate} onEdit={handleEdit}
              />
            ))}
          </div>
        </div>
      )}

      {/* ── Con etapas ───────────────────────────────────────────────────── */}
      {!noStagesAtAll && allMissions.length > 0 && (
        <div className="space-y-6">
          {/* En curso */}
          {activeStages.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-bold text-green-700 uppercase tracking-widest pl-1">
                🟢 Etapa en curso
              </h2>
              {activeStages.map(s => renderStageSection(s, missionsByStage(s.id)))}
            </div>
          )}

          {/* Próximas */}
          {upcomingStages.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-bold text-blue-700 uppercase tracking-widest pl-1">
                🔵 Próximas etapas
              </h2>
              {upcomingStages.map(s => renderStageSection(s, missionsByStage(s.id)))}
            </div>
          )}

          {/* Historial */}
          {pastStages.length > 0 && (
            <div className="space-y-3">
              <button
                onClick={() => setExpandedHistory(v => !v)}
                className="flex items-center gap-2 text-xs font-bold text-gray-500 uppercase tracking-widest hover:text-gray-700 transition-colors pl-1"
              >
                {expandedHistory
                  ? <ChevronUp className="w-4 h-4" />
                  : <ChevronDown className="w-4 h-4" />}
                📦 Historial ({pastStages.length} etapa{pastStages.length !== 1 ? 's' : ''})
              </button>
              {expandedHistory && (
                <div className="space-y-4 pl-2 border-l-2 border-gray-200">
                  {pastStages.map(s => renderStageSection(s, missionsByStage(s.id)))}
                </div>
              )}
            </div>
          )}

          {/* Sin etapa asignada (legacy) */}
          {unstagedMissions.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2 pl-1">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                  ⚠️ Sin etapa asignada ({unstagedMissions.length})
                </span>
                <span className="text-xs text-gray-400">— edítalas para asignarlas</span>
              </div>
              <div className="grid grid-cols-1 gap-3 pl-2 border-l-2 border-dashed border-gray-200">
                {unstagedMissions.map(m => (
                  <MissionCard
                    key={m.id} mission={m} courseId={courseId!}
                    onNavigate={handleNavigate} onEdit={handleEdit}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

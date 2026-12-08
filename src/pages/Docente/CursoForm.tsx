import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { courseService } from '../../services/course.service';
import { useAuth } from '../../hooks/useAuth';
import CourseModuleSettings from '../../components/Courses/CourseModuleSettings';
import CourseValueSettingsEditor from '../../components/Courses/CourseValueSettingsEditor';
import { DEFAULT_COURSE_MODULES, normalizeCourseModules } from '../../constants/courseModules';
import { worldMembershipService } from '../../services/world-membership.service';
import { worldService } from '../../services/world.service';
import type { World, WorldCategory } from '../../types/world.types';
import type { CourseValueSettingDraft } from '../../types/course-value.types';
import { courseValueService } from '../../services/course-value.service';
import {
  DEFAULT_PROACTIVITY_WEIGHTS
} from '../../utils/entrepreneurship-thermometer';

export default function CursoForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { userProfile } = useAuth();
  const isEditing = !!id;

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    is_active: true,
    modules: DEFAULT_COURSE_MODULES,
    thermometer_proactivity_weights: DEFAULT_PROACTIVITY_WEIGHTS
  });
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(isEditing);
  const [worlds, setWorlds] = useState<World[]>([]);
  const [worldId, setWorldId] = useState('');
  const [worldCategory, setWorldCategory] = useState<WorldCategory>();
  const [valueSettings, setValueSettings] = useState<CourseValueSettingDraft[]>([]);
  const [streakValueId, setStreakValueId] = useState('responsabilidad');
  const [rankingValueId, setRankingValueId] = useState('');
  const [valueSettingsReady, setValueSettingsReady] = useState(false);
  const showEntrepreneurshipThermometer = worldCategory === 'emprendimiento';

  const handleValueSettingsChange = useCallback((settings: CourseValueSettingDraft[]) => {
    setValueSettings(settings);
  }, []);
  const handleValueSettingsReady = useCallback((ready: boolean) => {
    setValueSettingsReady(ready);
  }, []);

  useEffect(() => {
    if (userProfile?.id) {
      void loadWorlds(userProfile.id);
    }
    if (isEditing && id) {
      loadCourse(id);
    }
  }, [id, isEditing, userProfile?.id]);

  const loadWorlds = async (userId: string) => {
    try {
      const memberships = await worldMembershipService.getByUserId(userId);
      const activeWorlds = await Promise.all(
        memberships
          .filter(membership => membership.role === 'docente' && membership.is_active)
          .map(membership => worldService.getById(membership.world_id))
      );
      setWorlds(activeWorlds.filter((world): world is World => world !== null && world.is_active));
    } catch (error) {
      console.error('Error loading docente worlds:', error);
      alert('No se pudieron cargar tus mundos. Verifica tu acceso e inténtalo de nuevo.');
    }
  };

  const loadCourse = async (courseId: string) => {
    try {
      setLoadingData(true);
      const course = await courseService.getById(courseId);
      if (course) {
        setWorldId(course.world_id);
        const world = await worldService.getById(course.world_id);
        setWorldCategory(world?.category);
        setFormData({
          name: course.name,
          description: course.description || '',
          is_active: course.is_active,
          modules: normalizeCourseModules(course.modules),
          thermometer_proactivity_weights: course.thermometer_proactivity_weights ??
            DEFAULT_PROACTIVITY_WEIGHTS
        });
        setStreakValueId(course.streak_value_id ?? 'responsabilidad');
        setRankingValueId(course.ranking_value_id ?? '');
      }
    } catch (error) {
      console.error('Error loading course:', error);
      alert('Error al cargar el curso');
    } finally {
      setLoadingData(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      alert('El nombre es obligatorio');
      return;
    }

    if (!userProfile?.id || (!isEditing && !worldId)) {
      alert('Selecciona un mundo activo donde tengas acceso como docente.');
      return;
    }
    if (!valueSettingsReady) {
      alert('Espera a que se cargue el catálogo de valores del curso.');
      return;
    }
    const weights = formData.thermometer_proactivity_weights;
    if (showEntrepreneurshipThermometer &&
      weights.resilience + weights.initiative + weights.companionship !== 100
    ) {
      alert('Los pesos de Proactividad Disciplinada deben sumar 100%.');
      return;
    }

    let courseRecordSaved = false;
    try {
      setLoading(true);
      
      if (isEditing && id) {
        await courseService.update(id, formData);
        courseRecordSaved = true;
        await courseValueService.saveForCourse(
          id,
          valueSettings,
          userProfile.id,
          formData.modules.qrAttendance,
          streakValueId,
          rankingValueId
        );
      } else {
        const newCourseId = await courseService.create({
          world_id: worldId,
          docente_id: userProfile.id,
          name: formData.name,
          description: formData.description,
          is_active: formData.is_active,
          modules: formData.modules,
          thermometer_proactivity_weights: formData.thermometer_proactivity_weights
        });
        courseRecordSaved = true;
        try {
          await courseValueService.saveForCourse(
            newCourseId,
            valueSettings,
            userProfile.id,
            formData.modules.qrAttendance,
            streakValueId,
            rankingValueId
          );
        } catch (settingsError) {
          console.error('Error saving new course value settings:', settingsError);
          alert('El curso se creó, pero no se pudo guardar su configuración de valores. Completa el ajuste desde la pantalla de edición.');
          navigate(`/docente/cursos/${newCourseId}/editar`);
          return;
        }
      }
      
      navigate('/docente/cursos');
    } catch (error) {
      console.error('Error saving course:', error);
      alert(courseRecordSaved
        ? 'El curso se guardó, pero no se pudo guardar la configuración de valores. Revisa el catálogo e inténtalo de nuevo.'
        : 'Error al guardar el curso');
    } finally {
      setLoading(false);
    }
  };

  if (loadingData) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center space-x-4">
        <button
          onClick={() => navigate('/docente/cursos')}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            {isEditing ? 'Editar Curso' : 'Nuevo Curso'}
          </h1>
          <p className="text-gray-600 mt-2">
            {isEditing ? 'Actualiza la información del curso' : 'Crea una nueva aventura de aprendizaje'}
          </p>
        </div>
      </div>

      {!isEditing && (
        <div>
          <label htmlFor="course-world" className="mb-2 block text-sm font-medium text-gray-700">
            Mundo del curso <span className="text-red-500">*</span>
          </label>
          <select
            id="course-world"
            required
            value={worldId}
            onChange={event => {
              const nextWorldId = event.target.value;
              setWorldId(nextWorldId);
              setWorldCategory(worlds.find(world => world.id === nextWorldId)?.category);
            }}
            className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-transparent focus:ring-2 focus:ring-primary-500"
          >
            <option value="">Selecciona un mundo</option>
            {worlds.map(world => (
              <option key={world.id} value={world.id}>{world.name}</option>
            ))}
          </select>
          {worlds.length === 0 && (
            <p className="mt-1 text-sm text-amber-700">
              No tienes membresía activa de docente en ningún mundo. Solicita una invitación a Admin.
            </p>
          )}
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow p-6 space-y-6">
        {/* Name */}
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-2">
            Nombre del curso <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            id="name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            placeholder="Ej: Matemáticas Avanzadas"
            required
          />
          <p className="text-sm text-gray-500 mt-1">
            Este será el nombre visible para los estudiantes
          </p>
        </div>

        {/* Description */}
        <div>
          <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
            Descripción
          </label>
          <textarea
            id="description"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            rows={4}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            placeholder="Describe de qué trata este curso..."
          />
          <p className="text-sm text-gray-500 mt-1">
            Ayuda a los estudiantes a entender qué aprenderán en este curso
          </p>
        </div>

        {/* Is Active */}
        <div className="flex items-start space-x-3">
          <input
            type="checkbox"
            id="is_active"
            checked={formData.is_active}
            onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
            className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500 mt-1"
          />
          <div>
            <label htmlFor="is_active" className="text-sm font-medium text-gray-700">
              Curso activo
            </label>
            <p className="text-sm text-gray-500 mt-1">
              Los estudiantes solo pueden ver cursos activos
            </p>
          </div>
        </div>

        <CourseModuleSettings
          value={formData.modules}
          onChange={modules => {
            setFormData(previous => ({ ...previous, modules }));
            setValueSettings(previous => previous.map(setting =>
              setting.value_id === 'puntualidad'
                ? { ...setting, is_active: modules.qrAttendance }
                : setting
            ));
          }}
        />
        <CourseValueSettingsEditor
          courseId={id}
          modules={formData.modules}
          streakValueId={streakValueId}
          rankingValueId={rankingValueId}
          proactivityWeights={formData.thermometer_proactivity_weights}
          showEntrepreneurshipThermometer={showEntrepreneurshipThermometer}
          onChange={handleValueSettingsChange}
          onStreakValueIdChange={setStreakValueId}
          onRankingValueIdChange={setRankingValueId}
          onProactivityWeightsChange={weights => setFormData(previous => ({
            ...previous,
            thermometer_proactivity_weights: weights
          }))}
          onReadyChange={handleValueSettingsReady}
        />

        {/* Actions */}
        <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
          <button
            type="button"
            onClick={() => navigate('/docente/cursos')}
            className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={loading || !valueSettingsReady}
            className="flex items-center space-x-2 bg-primary-500 text-white px-6 py-2 rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save className="w-5 h-5" />
            <span>{loading ? 'Guardando...' : isEditing ? 'Actualizar' : 'Crear Curso'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

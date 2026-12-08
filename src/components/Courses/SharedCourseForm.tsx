import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Users, Globe } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { courseService } from '../../services/course.service';
import { userService } from '../../services/user.service';
import { worldService } from '../../services/world.service';
import { worldMembershipService } from '../../services/world-membership.service';
import { courseValueService } from '../../services/course-value.service';
import CourseModuleSettings from './CourseModuleSettings';
import CourseValueSettingsEditor from './CourseValueSettingsEditor';
import { DEFAULT_COURSE_MODULES, normalizeCourseModules } from '../../constants/courseModules';
import { DEFAULT_PROACTIVITY_WEIGHTS } from '../../utils/entrepreneurship-thermometer';
import type { User } from '../../types/user.types';
import type { World } from '../../types/world.types';
import type { CourseValueSettingDraft } from '../../types/course-value.types';

interface SharedCourseFormProps {
  mode: 'admin' | 'docente';
}

export default function SharedCourseForm({ mode }: SharedCourseFormProps) {
  const navigate = useNavigate();
  const { id } = useParams();
  const { userProfile } = useAuth();
  const isEditing = !!id;
  const isAdminMode = mode === 'admin';
  const backRoute = isAdminMode ? '/admin/cursos' : '/docente/cursos';

  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(isAdminMode || isEditing);
  const [dataError, setDataError] = useState('');
  const [valueSettings, setValueSettings] = useState<CourseValueSettingDraft[]>([]);
  const [streakValueId, setStreakValueId] = useState('responsabilidad');
  const [rankingValueId, setRankingValueId] = useState('');
  const [valueSettingsReady, setValueSettingsReady] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    world_id: '',
    docente_id: '',
    is_active: true,
    modules: DEFAULT_COURSE_MODULES,
    thermometer_proactivity_weights: DEFAULT_PROACTIVITY_WEIGHTS,
  });

  const [worlds, setWorlds] = useState<World[]>([]);
  const [allDocentes, setAllDocentes] = useState<User[]>([]);
  const [filteredDocentes, setFilteredDocentes] = useState<User[]>([]);

  const showEntrepreneurshipThermometer = worlds.some(
    (world) => world.id === formData.world_id && world.category === 'emprendimiento'
  );

  const handleValueSettingsChange = useCallback((settings: CourseValueSettingDraft[]) => {
    setValueSettings(settings);
  }, []);

  const handleValueSettingsReady = useCallback((ready: boolean) => {
    setValueSettingsReady(ready);
  }, []);

  useEffect(() => {
    const loadInitialData = async () => {
      try {
        setLoadingData(isAdminMode || isEditing);

        if (isAdminMode) {
          const [worldsData, usersData] = await Promise.all([
            worldService.getAll([]),
            userService.getAll([]),
          ]);
          const activeWorlds = worldsData.filter((w) => w.is_active);
          const activeDocentes = usersData.filter((u) => u.role === 'docente' && u.is_active);
          setWorlds(activeWorlds);
          setAllDocentes(activeDocentes);

          if (id) {
            const course = await courseService.getById(id);
            if (!course) {
              alert('Curso no encontrado');
              navigate(backRoute);
              return;
            }
            const courseWorld = worldsData.find((w) => w.id === course.world_id);
            if (courseWorld && !activeWorlds.some((w) => w.id === courseWorld.id)) {
              setWorlds([...activeWorlds, courseWorld]);
            }
            setFormData({
              name: course.name,
              description: course.description || '',
              world_id: course.world_id,
              docente_id: course.docente_id,
              is_active: course.is_active,
              modules: normalizeCourseModules(course.modules),
              thermometer_proactivity_weights:
                course.thermometer_proactivity_weights ?? DEFAULT_PROACTIVITY_WEIGHTS,
            });
            setStreakValueId(course.streak_value_id ?? 'responsabilidad');
            setRankingValueId(course.ranking_value_id ?? '');
          }
        } else {
          if (userProfile?.id) {
            const memberships = await worldMembershipService.getByUserId(userProfile.id);
            const activeWorlds = await Promise.all(
              memberships
                .filter((m) => m.role === 'docente' && m.is_active)
                .map((m) => worldService.getById(m.world_id))
            );
            setWorlds(activeWorlds.filter((w): w is World => w !== null && w.is_active));
          }

          if (id) {
            const course = await courseService.getById(id);
            if (course) {
              const world = await worldService.getById(course.world_id);
              if (world) {
                setWorlds((prev) =>
                  prev.some((w) => w.id === world.id) ? prev : [...prev, world]
                );
              }
              setFormData({
                name: course.name,
                description: course.description || '',
                world_id: course.world_id,
                docente_id: course.docente_id,
                is_active: course.is_active,
                modules: normalizeCourseModules(course.modules),
                thermometer_proactivity_weights:
                  course.thermometer_proactivity_weights ?? DEFAULT_PROACTIVITY_WEIGHTS,
              });
              setStreakValueId(course.streak_value_id ?? 'responsabilidad');
              setRankingValueId(course.ranking_value_id ?? '');
            }
          }
        }
      } catch (error) {
        console.error('Error loading course form data:', error);
        alert('Error al cargar los datos');
      } finally {
        setLoadingData(false);
      }
    };

    void loadInitialData();
  }, [backRoute, id, isAdminMode, isEditing, navigate, userProfile?.id]);

  useEffect(() => {
    if (!isAdminMode || loadingData) return;
    if (!formData.world_id) {
      setFilteredDocentes([]);
      return;
    }

    let active = true;
    const loadWorldDocentes = async () => {
      try {
        setDataError('');
        const memberships = await worldMembershipService.getByWorldId(formData.world_id);
        const activeTeacherIds = new Set(
          memberships
            .filter((m) => m.role === 'docente' && m.is_active)
            .map((m) => m.user_id)
        );
        const docentes = allDocentes.filter(
          (docente) => activeTeacherIds.has(docente.id) || docente.world_id === formData.world_id
        );
        if (!active) return;
        setFilteredDocentes(docentes);
        if (formData.docente_id && !docentes.some((d) => d.id === formData.docente_id)) {
          setFormData((prev) => ({ ...prev, docente_id: '' }));
        }
      } catch (error) {
        console.error('Error loading docentes for world:', error);
        if (active) setDataError('No se pudieron cargar los docentes con acceso a este mundo.');
      }
    };

    void loadWorldDocentes();
    return () => {
      active = false;
    };
  }, [allDocentes, formData.docente_id, formData.world_id, isAdminMode, loadingData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      alert('El nombre del curso es requerido');
      return;
    }

    if (!formData.world_id) {
      alert('Debes seleccionar un mundo');
      return;
    }

    if (isAdminMode && !formData.docente_id) {
      alert('Debes seleccionar un Docente');
      return;
    }

    if (!userProfile?.id) {
      alert('No se pudo identificar al usuario autenticado.');
      return;
    }

    if (!valueSettingsReady) {
      alert('Espera a que se cargue el catálogo de valores del curso.');
      return;
    }

    const weights = formData.thermometer_proactivity_weights;
    if (
      showEntrepreneurshipThermometer &&
      weights.resilience + weights.initiative + weights.companionship !== 100
    ) {
      alert('Los pesos de Proactividad Disciplinada deben sumar 100%.');
      return;
    }

    let courseRecordSaved = false;
    try {
      setLoading(true);

      if (isEditing && id) {
        await courseService.update(id, {
          name: formData.name,
          description: formData.description,
          is_active: formData.is_active,
          modules: formData.modules,
          thermometer_proactivity_weights: formData.thermometer_proactivity_weights,
          ...(isAdminMode
            ? {
                docente_id: formData.docente_id,
                world_id: formData.world_id,
              }
            : {}),
        });
        courseRecordSaved = true;
        await courseValueService.saveForCourse(
          id,
          valueSettings,
          userProfile.id,
          formData.modules.qrAttendance,
          streakValueId,
          rankingValueId
        );
        if (isAdminMode) alert('Curso actualizado exitosamente');
      } else {
        const targetDocenteId = isAdminMode ? formData.docente_id : userProfile.id;
        const newCourseId = await courseService.create({
          world_id: formData.world_id,
          docente_id: targetDocenteId,
          name: formData.name,
          description: formData.description,
          is_active: formData.is_active,
          modules: formData.modules,
          thermometer_proactivity_weights: formData.thermometer_proactivity_weights,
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
          alert(
            'El curso se creó, pero no se pudo guardar su configuración de valores. Completa el ajuste desde la pantalla de edición.'
          );
          navigate(
            isAdminMode ? `/admin/cursos/${newCourseId}/edit` : `/docente/cursos/${newCourseId}/editar`
          );
          return;
        }
        if (isAdminMode) alert('Curso creado exitosamente');
      }

      navigate(backRoute);
    } catch (error) {
      console.error('Error saving course:', error);
      alert(
        courseRecordSaved
          ? 'El curso se guardó, pero no se pudo guardar la configuración de valores. Revisa el catálogo e inténtalo de nuevo.'
          : 'Error al guardar el curso'
      );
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
      <div className="flex items-center space-x-4">
        <button
          onClick={() => navigate(backRoute)}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            {isEditing ? 'Editar Curso' : 'Nuevo Curso'}
          </h1>
          <p className="text-gray-600 mt-2">
            {isEditing
              ? isAdminMode
                ? 'Actualiza la información y reasigna el docente'
                : 'Actualiza la información del curso'
              : isAdminMode
              ? 'Configura un nuevo curso y sus módulos'
              : 'Crea una nueva aventura de aprendizaje'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow p-6 space-y-6">
        {dataError && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
            {dataError}
          </p>
        )}

        {(isAdminMode || !isEditing) && (
          <div>
            <label htmlFor="world_id" className="block text-sm font-medium text-gray-700 mb-2">
              <Globe className="w-4 h-4 inline mr-2" />
              Mundo del curso *
            </label>
            <select
              id="world_id"
              value={formData.world_id}
              onChange={(e) => setFormData({ ...formData, world_id: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              required
            >
              <option value="">Selecciona un mundo</option>
              {worlds.map((world) => (
                <option key={world.id} value={world.id}>
                  {world.name}
                </option>
              ))}
            </select>
            {isAdminMode && (
              <p className="text-sm text-gray-500 mt-1">
                Los docentes se filtrarán según el mundo seleccionado
              </p>
            )}
          </div>
        )}

        {isAdminMode && (
          <div>
            <label htmlFor="docente_id" className="block text-sm font-medium text-gray-700 mb-2">
              <Users className="w-4 h-4 inline mr-2" />
              Docente Asignado *
            </label>
            <select
              id="docente_id"
              value={formData.docente_id}
              onChange={(e) => setFormData({ ...formData, docente_id: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              required
              disabled={!formData.world_id}
            >
              <option value="">Selecciona un Docente</option>
              {filteredDocentes.map((docente) => (
                <option key={docente.id} value={docente.id}>
                  {docente.name} ({docente.email})
                </option>
              ))}
            </select>
            {!formData.world_id && (
              <p className="text-sm text-amber-600 mt-1">Primero selecciona un mundo</p>
            )}
            {formData.world_id && filteredDocentes.length === 0 && (
              <p className="text-sm text-red-600 mt-1">No hay docentes disponibles en este mundo</p>
            )}
          </div>
        )}

        <div>
          <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-2">
            Nombre del Curso *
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
        </div>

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
            placeholder="Describe el curso y sus objetivos..."
          />
        </div>

        <CourseModuleSettings
          value={formData.modules}
          onChange={(modules) => {
            setFormData((previous) => ({ ...previous, modules }));
            setValueSettings((previous) =>
              previous.map((setting) =>
                setting.value_id === 'puntualidad'
                  ? { ...setting, is_active: modules.qrAttendance }
                  : setting
              )
            );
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
          onProactivityWeightsChange={(weights) =>
            setFormData((previous) => ({
              ...previous,
              thermometer_proactivity_weights: weights,
            }))
          }
          onReadyChange={handleValueSettingsReady}
        />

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

        <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
          <button
            type="button"
            onClick={() => navigate(backRoute)}
            className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={
              loading ||
              !formData.world_id ||
              (isAdminMode && !formData.docente_id) ||
              !valueSettingsReady
            }
            className="flex items-center space-x-2 bg-primary-500 text-white px-6 py-2 rounded-lg hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>{loading ? 'Guardando...' : 'Guardar Cambios'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

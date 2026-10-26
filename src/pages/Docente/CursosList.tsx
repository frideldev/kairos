import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, BookOpen, Users, Target, CalendarRange } from 'lucide-react';
import { courseService } from '../../services/course.service';
import { stageService } from '../../services/stage.service';
import { useAuth } from '../../hooks/useAuth';
import type { Course } from '../../types/course.types';
import type { Stage } from '../../types/stage.types';

export default function CursosList() {
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [activeStages, setActiveStages] = useState<Map<string, Stage>>(new Map());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userProfile?.id) {
      loadCourses();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile?.id]);

  const loadCourses = async () => {
    if (!userProfile?.id) return;

    try {
      setLoading(true);
      const data = await courseService.getByDocenteId(userProfile.id);
      setCourses(data);
      // Load active stage for each course in parallel
      const stageEntries = await Promise.all(
        data.map(async c => {
          const s = await stageService.getActiveByCourseId(c.id);
          return [c.id, s] as [string, Stage | null];
        })
      );
      const map = new Map<string, Stage>();
      stageEntries.forEach(([id, s]) => { if (s) map.set(id, s); });
      setActiveStages(map);
    } catch (error) {
      console.error('Error loading courses:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Mis Cursos</h1>
          <p className="text-gray-600 mt-2">Gestiona tus aventuras de aprendizaje</p>
        </div>
        <button
          onClick={() => navigate('/docente/cursos/nuevo')}
          className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
        >
          <Plus className="w-5 h-5" />
          <span>Nuevo Curso</span>
        </button>
      </div>

      {/* Courses Grid */}
      {courses.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <BookOpen className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No tienes cursos</h3>
          <p className="text-gray-600 mb-6">Comienza creando tu primer curso</p>
          <button
            onClick={() => navigate('/docente/cursos/nuevo')}
            className="bg-primary-500 text-white px-6 py-2 rounded-lg hover:bg-primary-600 transition-colors"
          >
            Crear Curso
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((course) => (
            <div
              key={course.id}
              className="bg-white rounded-lg shadow hover:shadow-lg transition-shadow overflow-hidden cursor-pointer"
              onClick={() => navigate(`/docente/cursos/${course.id}`)}
            >
              {/* Course Header */}
              <div className="bg-linear-to-br from-primary-500 to-primary-600 p-6 text-white">
                <div className="flex items-start justify-between mb-4">
                  <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <span className={`text-xs px-2 py-1 rounded-full ${
                    course.is_active 
                      ? 'bg-white/20 text-white' 
                      : 'bg-gray-100 text-gray-700'
                  }`}>
                    {course.is_active ? 'Activo' : 'Inactivo'}
                  </span>
                </div>
                <h3 className="text-xl font-bold mb-2">{course.name}</h3>
                {course.description && (
                  <p className="text-primary-100 text-sm line-clamp-2">
                    {course.description}
                  </p>
                )}
                {/* Etapa activa */}
                {activeStages.has(course.id) && (
                  <div className="flex items-center gap-1.5 mt-2 text-xs text-white/90 bg-white/15 rounded-full px-2.5 py-1 w-fit">
                    <CalendarRange className="w-3.5 h-3.5" />
                    <span className="truncate max-w-[160px]">{activeStages.get(course.id)!.name}</span>
                  </div>
                )}
              </div>

              {/* Course Stats */}
              <div className="p-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center space-x-2 text-sm">
                    <Users className="w-4 h-4 text-gray-400" />
                    <span className="text-gray-600">0 estudiantes</span>
                  </div>
                  <div className="flex items-center space-x-2 text-sm">
                    <Target className="w-4 h-4 text-gray-400" />
                    <span className="text-gray-600">0 misiones</span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="px-4 pb-4">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/docente/cursos/${course.id}`);
                  }}
                  className="w-full bg-gray-100 text-gray-700 py-2 rounded-lg hover:bg-gray-200 transition-colors text-sm font-medium"
                >
                  Ver detalles
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

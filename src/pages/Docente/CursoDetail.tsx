import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Edit, 
  Users, 
  Target, 
  TrendingUp, 
  Plus,
  Settings,
  Gift,
  QrCode,
  Lightbulb,
  Award,
  BookOpen,
  Gamepad2,
  Tv
} from 'lucide-react';
import { courseService } from '../../services/course.service';
import { missionService } from '../../services/mission.service';
import { BadgesPanel } from '../../components/BadgesPanel';
import { StagesList } from './StagesList';
import { auth } from '../../config/firebase';
import { enrollmentService } from '../../services/enrollment.service';
import { syndicateService } from '../../services/syndicate.service';
import type { Course } from '../../types/course.types';
import type { Mission } from '../../types/mission.types';
import { isCourseModuleEnabled } from '../../constants/courseModules';

export default function CursoDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState<Course | null>(null);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [studentCount, setStudentCount] = useState(0);
  const [teamCount, setTeamCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'missions' | 'stages' | 'students' | 'insignias'>('overview');

  useEffect(() => {
    if (id) {
      loadCourseData(id);
    }
  }, [id]);

  const loadCourseData = async (courseId: string) => {
    try {
      setLoading(true);
      const [courseData, missionsData] = await Promise.all([
        courseService.getById(courseId),
        missionService.getByCourseId(courseId)
      ]);

      setCourse(courseData);
      setMissions(missionsData);
      if (courseData) {
        const [enrolledStudents, teams] = await Promise.all([
          enrollmentService.countStudentsInCourse(courseId),
          isCourseModuleEnabled(courseData.modules, 'teams')
            ? syndicateService.getByCourseId(courseId)
            : Promise.resolve([])
        ]);
        setStudentCount(enrolledStudents);
        setTeamCount(teams.length);
      } else {
        setStudentCount(0);
        setTeamCount(0);
      }
    } catch (error) {
      console.error('Error loading course data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTimeRemaining = (endTime: { toDate: () => Date }) => {
    const now = new Date().getTime();
    const end = endTime.toDate().getTime();
    const diff = end - now;
    
    if (diff <= 0) return { text: 'Finalizada', color: 'text-red-600' };
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    if (hours < 24) return { text: `${hours}h restantes`, color: 'text-orange-600' };
    
    const days = Math.floor(hours / 24);
    return { text: `${days}d restantes`, color: 'text-green-600' };
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-600 mb-4">Curso no encontrado</p>
        <button
          onClick={() => navigate('/docente/cursos')}
          className="bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600"
        >
          Volver a mis cursos
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-start space-x-4">
          <button
            onClick={() => navigate('/docente/cursos')}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors mt-1"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center space-x-3 mb-2">
              <h1 className="text-3xl font-bold text-gray-900">{course.name}</h1>
              <span className={`text-sm px-3 py-1 rounded-full ${
                course.is_active 
                  ? 'bg-green-100 text-green-700' 
                  : 'bg-gray-100 text-gray-700'
              }`}>
                {course.is_active ? 'Activo' : 'Inactivo'}
              </span>
            </div>
            {course.description && (
              <p className="text-gray-600">{course.description}</p>
            )}
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => navigate(`/docente/cursos/${id}/editar`)}
            className="flex items-center space-x-2 px-4 py-2 text-secondary-600 hover:bg-secondary-50 rounded-lg transition-colors"
          >
            <Edit className="w-4 h-4" />
            <span>Editar</span>
          </button>
          <button
            onClick={() => navigate(`/docente/cursos/${id}/editar`)}
            className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <Settings className="w-5 h-5" />
            <span>Configurar módulos</span>
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Estudiantes</p>
              <p className="text-3xl font-bold text-gray-900">{studentCount}</p>
            </div>
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <Users className="w-6 h-6 text-purple-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Misiones</p>
              <p className="text-3xl font-bold text-gray-900">{missions.length}</p>
            </div>
            <div className="w-12 h-12 bg-secondary-100 rounded-lg flex items-center justify-center">
              <Target className="w-6 h-6 text-secondary-600" />
            </div>
          </div>
        </div>

        {isCourseModuleEnabled(course.modules, 'teams') && <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Teams</p>
              <p className="text-3xl font-bold text-gray-900">{teamCount}</p>
            </div>
            <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
              <Users className="w-6 h-6 text-orange-600" />
            </div>
          </div>
        </div>}

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Progreso</p>
              <p className="text-3xl font-bold text-gray-900">0%</p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <div className="flex space-x-8">
          <button
            onClick={() => setActiveTab('overview')}
            className={`pb-4 border-b-2 transition-colors ${
              activeTab === 'overview'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            <span className="font-medium">Vista General</span>
          </button>
          <button
            onClick={() => setActiveTab('missions')}
            className={`pb-4 border-b-2 transition-colors ${
              activeTab === 'missions'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            <span className="font-medium">Misiones ({missions.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('stages')}
            className={`pb-4 border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === 'stages'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            <span className="font-medium">Etapas</span>
          </button>
          <button
            onClick={() => setActiveTab('students')}
            className={`pb-4 border-b-2 transition-colors ${
              activeTab === 'students'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            <span className="font-medium">Estudiantes ({studentCount})</span>
          </button>
          <button
            onClick={() => setActiveTab('insignias')}
            className={`pb-4 border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === 'insignias'
                ? 'border-purple-500 text-purple-600'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            <Award className="w-4 h-4" />
            <span className="font-medium">Insignias</span>
          </button>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Acciones Rápidas</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
              <button
                onClick={() => navigate(`/docente/cursos/${id}/misiones/nueva`)}
                className="p-4 bg-linear-to-br from-primary-500 to-primary-600 text-white rounded-lg hover:shadow-lg transition-shadow text-left"
              >
                <Plus className="w-6 h-6 mb-2" />
                <h3 className="font-semibold mb-1">Crear Misión</h3>
                <p className="text-sm text-primary-100">Nueva aventura</p>
              </button>
              
              <button
                onClick={() => navigate(`/docente/cursos/${id}/panel-tv`)}
                className="p-4 bg-linear-to-br from-secondary-500 to-secondary-700 text-white rounded-lg hover:shadow-lg transition-shadow text-left"
              >
                <Tv className="w-6 h-6 mb-2" />
                <h3 className="font-semibold mb-1">Panel TV</h3>
                <p className="text-sm text-secondary-100">Proyecta la clase en vivo</p>
              </button>

              {isCourseModuleEnabled(course.modules, 'qrAttendance') && <button
                onClick={() => navigate(`/docente/cursos/${id}/sesiones`)}
                className="p-4 bg-linear-to-br from-green-500 to-green-600 text-white rounded-lg hover:shadow-lg transition-shadow text-left"
              >
                <QrCode className="w-6 h-6 mb-2" />
                <h3 className="font-semibold mb-1">Sesiones QR</h3>
                <p className="text-sm text-green-100">Control de asistencia</p>
              </button>}
              
              {isCourseModuleEnabled(course.modules, 'softSkills') && <button
                onClick={() => navigate(`/docente/cursos/${id}/soft-skills`)}
                className="p-4 bg-linear-to-br from-purple-500 to-purple-600 text-white rounded-lg hover:shadow-lg transition-shadow text-left"
              >
                <Lightbulb className="w-6 h-6 mb-2" />
                <h3 className="font-semibold mb-1">Soft Skills</h3>
                <p className="text-sm text-purple-100">XP Manual</p>
              </button>}

              {isCourseModuleEnabled(course.modules, 'gaming') && <button
                onClick={() => navigate(`/docente/cursos/${id}/gaming`)}
                className="p-4 bg-linear-to-br from-indigo-500 to-indigo-600 text-white rounded-lg hover:shadow-lg transition-shadow text-left"
              >
                <Gamepad2 className="w-6 h-6 mb-2" />
                <h3 className="font-semibold mb-1">Kairos Gaming</h3>
                <p className="text-sm text-indigo-100">Plugins e instancias</p>
              </button>}
              
              <button
                onClick={() => navigate(`/docente/cursos/${id}/monitoreo`)}
                className="p-4 bg-linear-to-br from-secondary-500 to-secondary-600 text-white rounded-lg hover:shadow-lg transition-shadow text-left"
              >
                <TrendingUp className="w-6 h-6 mb-2" />
                <h3 className="font-semibold mb-1">Ver Progreso</h3>
                <p className="text-sm text-secondary-100">Matriz de progreso</p>
              </button>
              
              <button
                onClick={() => navigate(`/docente/cursos/${id}/recompensas-misiones`)}
                className="p-4 bg-linear-to-br from-yellow-500 to-yellow-600 text-white rounded-lg hover:shadow-lg transition-shadow text-left"
              >
                <Gift className="w-6 h-6 mb-2" />
                <h3 className="font-semibold mb-1">Recompensas XP</h3>
                <p className="text-sm text-yellow-100">XP de misiones</p>
              </button>
              
              <button
                onClick={() => navigate(`/docente/cursos/${id}/estudiantes`)}
                className="p-4 bg-linear-to-br from-purple-500 to-purple-600 text-white rounded-lg hover:shadow-lg transition-shadow text-left"
              >
                <Users className="w-6 h-6 mb-2" />
                <h3 className="font-semibold mb-1">Gestionar Estudiantes</h3>
                <p className="text-sm text-purple-100">Inscribir o remover</p>
              </button>

              {isCourseModuleEnabled(course.modules, 'teams') && <button
                onClick={() => navigate(`/docente/cursos/${id}/syndicates`)}
                className="p-4 bg-linear-to-br from-orange-500 to-orange-600 text-white rounded-lg hover:shadow-lg transition-shadow text-left"
              >
                <Users className="w-6 h-6 mb-2" />
                <h3 className="font-semibold mb-1">Gestionar Teams</h3>
                <p className="text-sm text-orange-100">Administrar equipos del curso</p>
              </button>}

              <button
                onClick={() => navigate(`/docente/cursos/${id}/bitacora`)}
                className="p-4 bg-linear-to-br from-orange-500 to-orange-600 text-white rounded-lg hover:shadow-lg transition-shadow text-left"
              >
                <BookOpen className="w-6 h-6 mb-2" />
                <h3 className="font-semibold mb-1">Bitácora</h3>
                <p className="text-sm text-orange-100">Misiones diarias</p>
              </button>

              {isCourseModuleEnabled(course.modules, 'justifications') && <button
                onClick={() => navigate(`/docente/cursos/${id}/justificaciones`)}
                className="p-4 bg-linear-to-br from-indigo-500 to-indigo-600 text-white rounded-lg hover:shadow-lg transition-shadow text-left"
              >
                <Award className="w-6 h-6 mb-2" />
                <h3 className="font-semibold mb-1">Justificaciones</h3>
                <p className="text-sm text-indigo-100">Ausencias justificadas</p>
              </button>}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'missions' && (
        <div className="bg-white rounded-lg shadow">
          <div className="p-6 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-xl font-semibold text-gray-900">Misiones del Curso</h2>
            <button
              onClick={() => navigate(`/docente/cursos/${id}/misiones/nueva`)}
              className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva Misión</span>
            </button>
          </div>
          <div className="p-6">
            {missions.length === 0 ? (
              <div className="text-center py-12">
                <Target className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-500 mb-4">No hay misiones creadas</p>
                <button
                  onClick={() => navigate(`/docente/cursos/${id}/misiones/nueva`)}
                  className="bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600"
                >
                  Crear primera misión
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {missions.map((mission) => {
                  const timeInfo = getTimeRemaining(mission.end_time);
                  return (
                    <div
                      key={mission.id}
                      className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:border-primary-300 hover:shadow-md transition-all cursor-pointer"
                      onClick={() => navigate(`/docente/misiones/${mission.id}`)}
                    >
                      <div className="flex items-center space-x-4">
                        <div className="w-12 h-12 bg-secondary-100 rounded-lg flex items-center justify-center">
                          <Target className="w-6 h-6 text-secondary-600" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-900">{mission.title}</h3>
                          {mission.description && (
                            <p className="text-sm text-gray-600 line-clamp-1">{mission.description}</p>
                          )}
                          <div className="flex items-center space-x-3 mt-1">
                            <span className={`text-xs ${timeInfo.color}`}>
                              {timeInfo.text}
                            </span>
                            {mission.is_secret && (
                              <span className="text-xs px-2 py-0.5 bg-purple-100 text-purple-700 rounded-full">
                                Secreta
                              </span>
                            )}
                            {mission.syndicate_xp && (
                              <span className="text-xs px-2 py-0.5 bg-orange-100 text-orange-700 rounded-full">
                                XP Sindicato
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-sm ${
                        mission.is_active
                          ? 'bg-green-100 text-green-700'
                          : 'bg-gray-100 text-gray-700'
                      }`}>
                        {mission.is_active ? 'Activa' : 'Inactiva'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'stages' && course && (
        <div className="bg-white rounded-lg shadow p-6">
          <StagesList course={course} />
        </div>
      )}

      {activeTab === 'students' && (
        <div className="bg-white rounded-lg shadow p-6">
          <div className="text-center py-12">
            <Users className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-500 mb-4">No hay estudiantes inscritos</p>
            <button className="bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600">
              Inscribir estudiantes
            </button>
          </div>
        </div>
      )}

      {activeTab === 'insignias' && auth.currentUser && course && (
        <BadgesPanel
          courseId={course.id}
          worldId={course.world_id}
          currentUserId={auth.currentUser.uid}
          softSkillsEnabled={isCourseModuleEnabled(course.modules, 'softSkills')}
          rankingValueId={course.ranking_value_id ?? ''}
        />
      )}
    </div>
  );
}

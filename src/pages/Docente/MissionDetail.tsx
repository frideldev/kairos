import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Edit, 
  Clock, 
  Award,
  ListChecks,
  Users,
  TrendingUp,
  CheckCircle,
  XCircle
} from 'lucide-react';
import { missionService } from '../../services/mission.service';
import { taskService } from '../../services/task.service';
import { courseService } from '../../services/course.service';
import type { Mission } from '../../types/mission.types';
import type { Task } from '../../types/task.types';
import type { Course } from '../../types/course.types';

export default function MissionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [mission, setMission] = useState<Mission | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'tasks' | 'progress'>('overview');

  useEffect(() => {
    if (id) {
      loadMissionData(id);
    }
  }, [id]);

  const loadMissionData = async (missionId: string) => {
    try {
      setLoading(true);
      const missionData = await missionService.getById(missionId);
      
      if (missionData) {
        setMission(missionData);
        
        const [tasksData, courseData] = await Promise.all([
          taskService.getByMissionId(missionId),
          courseService.getById(missionData.course_id)
        ]);
        
        setTasks(tasksData.sort((a, b) => a.order - b.order));
        setCourse(courseData);
      }
    } catch (error) {
      console.error('Error loading mission:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTimeStatus = () => {
    if (!mission) return { text: '', color: '', icon: Clock };

    const now = new Date();
    const start = mission.start_time.toDate();
    const end = mission.end_time.toDate();

    if (now < start) {
      return { 
        text: 'Próxima', 
        color: 'text-blue-600 bg-blue-50',
        icon: Clock
      };
    }
    if (now > end) {
      return { 
        text: 'Finalizada', 
        color: 'text-gray-600 bg-gray-50',
        icon: XCircle
      };
    }

    const diff = end.getTime() - now.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    
    if (hours < 24) {
      return { 
        text: `${hours}h restantes`, 
        color: 'text-orange-600 bg-orange-50',
        icon: Clock
      };
    }

    const days = Math.floor(hours / 24);
    return { 
      text: `${days}d restantes`, 
      color: 'text-green-600 bg-green-50',
      icon: CheckCircle
    };
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  if (!mission) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-600 mb-4">Misión no encontrada</p>
        <button
          onClick={() => navigate(-1)}
          className="bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600"
        >
          Volver
        </button>
      </div>
    );
  }

  const timeStatus = getTimeStatus();
  const StatusIcon = timeStatus.icon;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-start space-x-4">
          <button
            onClick={() => navigate(`/docente/cursos/${mission.course_id}`)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors mt-1"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center space-x-3 mb-2">
              <h1 className="text-3xl font-bold text-gray-900">{mission.title}</h1>
              <div className={`flex items-center space-x-2 px-3 py-1 rounded-full ${timeStatus.color}`}>
                <StatusIcon className="w-4 h-4" />
                <span className="text-sm font-medium">{timeStatus.text}</span>
              </div>
            </div>
            {mission.description && (
              <p className="text-gray-600 mb-2">{mission.description}</p>
            )}
            {course && (
              <p className="text-sm text-gray-500">Curso: {course.name}</p>
            )}
          </div>
        </div>
        <button
          onClick={() => navigate(`/docente/cursos/${mission.course_id}/misiones/${id}/editar`)}
          className="flex items-center space-x-2 px-4 py-2 text-secondary-600 hover:bg-secondary-50 rounded-lg transition-colors"
        >
          <Edit className="w-4 h-4" />
          <span>Editar</span>
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">XP Total</p>
              <p className="text-3xl font-bold text-gray-900">
                {mission.xp_reward + tasks.reduce((sum, t) => sum + t.xp_value, 0)}
              </p>
            </div>
            <div className="w-12 h-12 bg-primary-100 rounded-lg flex items-center justify-center">
              <Award className="w-6 h-6 text-primary-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Tareas</p>
              <p className="text-3xl font-bold text-gray-900">{tasks.length}</p>
            </div>
            <div className="w-12 h-12 bg-secondary-100 rounded-lg flex items-center justify-center">
              <ListChecks className="w-6 h-6 text-secondary-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Estudiantes</p>
              <p className="text-3xl font-bold text-gray-900">0</p>
            </div>
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <Users className="w-6 h-6 text-purple-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Completitud</p>
              <p className="text-3xl font-bold text-gray-900">0%</p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Badges */}
      <div className="flex flex-wrap gap-2">
        <span className="px-3 py-1 bg-primary-100 text-primary-700 rounded-full text-sm font-medium">
          {mission.xp_reward} XP Base
        </span>
        {mission.syndicate_xp && mission.syndicate_xp > 0 && (
          <span className="px-3 py-1 bg-orange-100 text-orange-700 rounded-full text-sm font-medium">
            {mission.syndicate_xp} XP Sindicato
          </span>
        )}
        {mission.is_secret && (
          <span className="px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-sm font-medium">
            Misión Secreta
          </span>
        )}
        {mission.requires_approval && (
          <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-medium">
            Requiere Aprobación
          </span>
        )}
        <span className={`px-3 py-1 rounded-full text-sm font-medium ${
          mission.is_active
            ? 'bg-green-100 text-green-700'
            : 'bg-gray-100 text-gray-700'
        }`}>
          {mission.is_active ? 'Activa' : 'Inactiva'}
        </span>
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
            onClick={() => setActiveTab('tasks')}
            className={`pb-4 border-b-2 transition-colors ${
              activeTab === 'tasks'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            <span className="font-medium">Tareas ({tasks.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('progress')}
            className={`pb-4 border-b-2 transition-colors ${
              activeTab === 'progress'
                ? 'border-primary-500 text-primary-600'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            <span className="font-medium">Progreso</span>
          </button>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Timeline */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Cronología</h2>
            <div className="space-y-4">
              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center mt-1">
                  <Clock className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="font-medium text-gray-900">Inicio</p>
                  <p className="text-sm text-gray-600">
                    {mission.start_time.toDate().toLocaleString('es-ES', {
                      dateStyle: 'full',
                      timeStyle: 'short'
                    })}
                  </p>
                </div>
              </div>
              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center mt-1">
                  <Clock className="w-5 h-5 text-red-600" />
                </div>
                <div>
                  <p className="font-medium text-gray-900">Fin</p>
                  <p className="text-sm text-gray-600">
                    {mission.end_time.toDate().toLocaleString('es-ES', {
                      dateStyle: 'full',
                      timeStyle: 'short'
                    })}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Summary */}
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Resumen</h2>
            <dl className="grid grid-cols-2 gap-4">
              <div>
                <dt className="text-sm text-gray-600">Total de Tareas</dt>
                <dd className="text-lg font-semibold text-gray-900">{tasks.length}</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-600">XP por Tareas</dt>
                <dd className="text-lg font-semibold text-gray-900">
                  {tasks.reduce((sum, t) => sum + t.xp_value, 0)} XP
                </dd>
              </div>
              <div>
                <dt className="text-sm text-gray-600">XP Base Misión</dt>
                <dd className="text-lg font-semibold text-gray-900">{mission.xp_reward} XP</dd>
              </div>
              <div>
                <dt className="text-sm text-gray-600">XP Total Posible</dt>
                <dd className="text-lg font-semibold text-primary-600">
                  {mission.xp_reward + tasks.reduce((sum, t) => sum + t.xp_value, 0)} XP
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {activeTab === 'tasks' && (
        <div className="bg-white rounded-lg shadow">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-xl font-semibold text-gray-900">Tareas de la Misión</h2>
          </div>
          <div className="p-6">
            {tasks.length === 0 ? (
              <div className="text-center py-12">
                <ListChecks className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-500">No hay tareas en esta misión</p>
              </div>
            ) : (
              <div className="space-y-3">
                {tasks.map((task, index) => (
                  <div
                    key={task.id}
                    className="flex items-start space-x-4 p-4 border border-gray-200 rounded-lg hover:border-primary-300 transition-colors"
                  >
                    <div className="w-8 h-8 bg-secondary-100 rounded-full flex items-center justify-center shrink-0">
                      <span className="text-sm font-semibold text-secondary-600">
                        {index + 1}
                      </span>
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900 mb-1">{task.title}</h3>
                      {task.description && (
                        <p className="text-sm text-gray-600 mb-2">{task.description}</p>
                      )}
                      <div className="flex items-center space-x-4">
                        <span className="text-xs px-2 py-1 bg-primary-100 text-primary-700 rounded-full">
                          {task.xp_value} XP
                        </span>
                        <span className={`text-xs px-2 py-1 rounded-full ${
                          task.is_active
                            ? 'bg-green-100 text-green-700'
                            : 'bg-gray-100 text-gray-700'
                        }`}>
                          {task.is_active ? 'Activa' : 'Inactiva'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'progress' && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Progreso de Estudiantes</h2>
          <div className="text-center py-12">
            <TrendingUp className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-500 mb-2">Funcionalidad en desarrollo</p>
            <p className="text-sm text-gray-400">
              La matriz de progreso estará disponible en la Fase 5
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { Target, Filter, Search, Edit, Eye, BookOpen, Calendar, Clock } from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { missionService } from '../../services/mission.service';
import { courseService } from '../../services/course.service';
import { userService } from '../../services/user.service';
import type { Mission } from '../../types/mission.types';
import type { Course } from '../../types/course.types';

interface MissionWithCourse extends Mission {
  course?: Course;
}

type FilterType = 'all' | 'active' | 'finished' | 'secret';

export default function AllMissions() {
  const authContext = useContext(AuthContext);
  if (!authContext) throw new Error('AuthContext required');
  const { user: currentUser } = authContext;

  const navigate = useNavigate();
  const [missions, setMissions] = useState<MissionWithCourse[]>([]);
  const [filteredMissions, setFilteredMissions] = useState<MissionWithCourse[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<string>('all');

  useEffect(() => {
    if (currentUser) {
      loadData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  useEffect(() => {
    applyFilters();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missions, filter, searchTerm, selectedCourse]);

  const loadData = async () => {
    if (!currentUser) return;

    try {
      setLoading(true);

      // Get user data
      const userData = await userService.getById(currentUser.uid);
      if (!userData) return;

      // Load all courses from this docente's world
      const allCourses = await courseService.getAll();
      const worldCourses = allCourses.filter(
        c => c.world_id === userData.world_id && c.docente_id === currentUser.uid
      );
      setCourses(worldCourses);

      // Load all missions from all courses
      let allMissions: MissionWithCourse[] = [];
      for (const course of worldCourses) {
        const courseMissions = await missionService.getByCourseId(course.id);
        const enrichedMissions = courseMissions.map(m => ({
          ...m,
          course
        }));
        allMissions = [...allMissions, ...enrichedMissions];
      }

      setMissions(allMissions);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...missions];

    // Apply course filter
    if (selectedCourse !== 'all') {
      filtered = filtered.filter(m => m.course_id === selectedCourse);
    }

    // Apply status filter
    const now = new Date();
    switch (filter) {
      case 'active':
        filtered = filtered.filter(m => {
          const end = m.end_time.toDate();
          return m.is_active && end > now;
        });
        break;
      case 'finished':
        filtered = filtered.filter(m => {
          const end = m.end_time.toDate();
          return end <= now;
        });
        break;
      case 'secret':
        filtered = filtered.filter(m => m.is_secret);
        break;
    }

    // Apply search
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(m =>
        m.title.toLowerCase().includes(term) ||
        m.description?.toLowerCase().includes(term) ||
        m.course?.name.toLowerCase().includes(term)
      );
    }

    setFilteredMissions(filtered);
  };

  const getTimeStatus = (mission: Mission) => {
    const now = new Date();
    const start = mission.start_time.toDate();
    const end = mission.end_time.toDate();

    if (now < start) {
      return { text: 'Próxima', color: 'bg-blue-100 text-blue-700' };
    }
    if (now > end) {
      return { text: 'Finalizada', color: 'bg-gray-100 text-gray-700' };
    }

    const diff = end.getTime() - now.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    
    if (hours < 24) {
      return { text: `${hours}h restantes`, color: 'bg-orange-100 text-orange-700' };
    }

    const days = Math.floor(hours / 24);
    return { text: `${days}d restantes`, color: 'bg-green-100 text-green-700' };
  };

  const formatDate = (timestamp: { toDate: () => Date } | null) => {
    if (!timestamp) return '-';
    const date = timestamp.toDate();
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).format(date);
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
          <h1 className="text-3xl font-bold text-gray-900">Todas las Misiones</h1>
          <p className="text-gray-600 mt-2">
            Gestiona las misiones de tus cursos
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Misiones</p>
              <p className="text-2xl font-bold text-gray-900">{missions.length}</p>
            </div>
            <Target className="w-8 h-8 text-primary-500" />
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Activas</p>
              <p className="text-2xl font-bold text-green-600">
                {missions.filter(m => {
                  const now = new Date();
                  const end = m.end_time.toDate();
                  return m.is_active && end > now;
                }).length}
              </p>
            </div>
            <Clock className="w-8 h-8 text-green-500" />
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Finalizadas</p>
              <p className="text-2xl font-bold text-gray-600">
                {missions.filter(m => {
                  const now = new Date();
                  const end = m.end_time.toDate();
                  return end <= now;
                }).length}
              </p>
            </div>
            <Calendar className="w-8 h-8 text-gray-500" />
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Cursos</p>
              <p className="text-2xl font-bold text-secondary-600">{courses.length}</p>
            </div>
            <BookOpen className="w-8 h-8 text-secondary-500" />
          </div>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar misiones..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />
          </div>

          {/* Course Filter */}
          <select
            value={selectedCourse}
            onChange={(e) => setSelectedCourse(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          >
            <option value="all">Todos los cursos</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.name}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <div className="flex items-center space-x-2">
            <Filter className="w-5 h-5 text-gray-500" />
            {(['all', 'active', 'finished', 'secret'] as FilterType[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                  filter === f
                    ? 'bg-primary-500 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {f === 'all' ? 'Todas' : 
                 f === 'active' ? 'Activas' : 
                 f === 'finished' ? 'Finalizadas' : 'Secretas'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Missions List */}
      {filteredMissions.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <Target className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            {searchTerm || filter !== 'all' || selectedCourse !== 'all'
              ? 'No se encontraron misiones'
              : 'No tienes misiones creadas'}
          </h3>
          <p className="text-gray-600 mb-6">
            {searchTerm || filter !== 'all' || selectedCourse !== 'all'
              ? 'Intenta cambiar los filtros de búsqueda'
              : 'Crea tu primera misión desde la sección de cursos'}
          </p>
          <button
            onClick={() => navigate('/docente/cursos')}
            className="inline-flex items-center space-x-2 bg-primary-500 text-white px-6 py-2 rounded-lg hover:bg-primary-600 transition-colors"
          >
            <BookOpen className="w-5 h-5" />
            <span>Ir a Cursos</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredMissions.map((mission) => {
            const timeStatus = getTimeStatus(mission);
            return (
              <div
                key={mission.id}
                className="bg-white rounded-lg shadow hover:shadow-md transition-shadow p-6"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {mission.title}
                      </h3>
                      {mission.is_secret && (
                        <span className="px-2 py-1 bg-purple-100 text-purple-700 text-xs rounded-full">
                          Secreta
                        </span>
                      )}
                      <span className={`px-2 py-1 text-xs rounded-full ${timeStatus.color}`}>
                        {timeStatus.text}
                      </span>
                    </div>
                    
                    {mission.course && (
                      <div className="flex items-center space-x-2 text-sm text-gray-600 mb-2">
                        <BookOpen className="w-4 h-4" />
                        <span>{mission.course.name}</span>
                      </div>
                    )}

                    {mission.description && (
                      <p className="text-gray-600 text-sm mb-3 line-clamp-2">
                        {mission.description}
                      </p>
                    )}

                    <div className="flex items-center space-x-6 text-sm text-gray-500">
                      <div className="flex items-center space-x-1">
                        <Calendar className="w-4 h-4" />
                        <span>Inicio: {formatDate(mission.start_time)}</span>
                      </div>
                      <div className="flex items-center space-x-1">
                        <Clock className="w-4 h-4" />
                        <span>Fin: {formatDate(mission.end_time)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 ml-4">
                    <button
                      onClick={() => navigate(`/docente/misiones/${mission.id}`)}
                      className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                      title="Ver detalles"
                    >
                      <Eye className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => navigate(`/docente/cursos/${mission.course_id}/misiones/${mission.id}/editar`)}
                      className="p-2 text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                      title="Editar"
                    >
                      <Edit className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

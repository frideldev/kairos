import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Target, Users, TrendingUp, Plus, Clock, AlertCircle, QrCode } from 'lucide-react';
import { courseService } from '../../services/course.service';
import { missionService } from '../../services/mission.service';
import { progressService } from '../../services/progress.service';
import { stageService } from '../../services/stage.service';
import { enrollmentService } from '../../services/enrollment.service';
import { useAuth } from '../../hooks/useAuth';
import AprobacionXP from '../../components/AprobacionXP';
import type { Course } from '../../types/course.types';
import type { Mission } from '../../types/mission.types';
import type { Stage } from '../../types/stage.types';

interface Stats {
  totalCourses: number;
  activeMissions: number;
  totalStudents: number;
  completionRate: number;
  pendingApprovals: number;
}

export default function DocenteDashboard() {
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const [stats, setStats] = useState<Stats>({
    totalCourses: 0,
    activeMissions: 0,
    totalStudents: 0,
    completionRate: 0,
    pendingApprovals: 0
  });
  const [loading, setLoading] = useState(true);
  const [recentCourses, setRecentCourses] = useState<Course[]>([]);
  const [activeMissions, setActiveMissions] = useState<Mission[]>([]);
  const [courseActiveStages, setCourseActiveStages] = useState<Map<string, Stage>>(new Map());
  const [showApprovals, setShowApprovals] = useState(false);
  const [selectedCourseForApprovals, setSelectedCourseForApprovals] = useState<string | null>(null);

  useEffect(() => {
    if (userProfile?.id) {
      loadData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile?.id]);

  const loadData = async () => {
    if (!userProfile?.id) return;

    try {
      setLoading(true);
      const startTime = performance.now();
      
      // Get my courses
      const courses = await courseService.getByDocenteId(userProfile.id);
      
      // Get active missions from my courses in parallel
      const missionsPromises = courses.map(course => 
        missionService.getActiveByCourseId(course.id)
      );
      const missionsArrays = await Promise.all(missionsPromises);
      const allMissions = missionsArrays.flat();

      // Count pending approvals - OPTIMIZED: parallel queries
      const missionsWithApproval = allMissions.filter((m: Mission) => m.requires_approval);
      const [pendingApprovalsArrays, enrollmentsPerCourse] = await Promise.all([
        Promise.all(missionsWithApproval.map(mission =>
          progressService.getPendingApprovalsByMission(mission.id)
        )),
        Promise.all(courses.map(c => enrollmentService.getCourseEnrollments(c.id)))
      ]);
      const totalPendingApprovals = pendingApprovalsArrays.reduce((sum, arr) => sum + arr.length, 0);
      // Estudiantes únicos entre todos mis cursos
      const uniqueStudentIds = new Set(enrollmentsPerCourse.flat().map(e => e.user_id));
      
      setStats({
        totalCourses: courses.length,
        activeMissions: allMissions.length,
        totalStudents: uniqueStudentIds.size,
        completionRate: 0,
        pendingApprovals: totalPendingApprovals
      });
      
      setRecentCourses(courses.slice(0, 5));
      setActiveMissions(allMissions.slice(0, 5));

      // Load active stage for each course
      const stageEntries = await Promise.all(
        courses.slice(0, 5).map(async c => {
          const s = await stageService.getActiveByCourseId(c.id);
          return [c.id, s] as [string, Stage | null];
        })
      );
      const stagesMap = new Map<string, Stage>();
      stageEntries.forEach(([id, s]) => { if (s) stagesMap.set(id, s); });
      setCourseActiveStages(stagesMap);

      const endTime = performance.now();
      const loadTime = ((endTime - startTime) / 1000).toFixed(2);
      console.log(`⚡ Dashboard cargado en ${loadTime}s`);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const StatCard = ({ 
    icon: Icon, 
    title, 
    value, 
    color,
    suffix = ''
  }: { 
    icon: React.ElementType; 
    title: string; 
    value: number; 
    color: string;
    suffix?: string;
  }) => (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-600 mb-1">{title}</p>
          <p className="text-3xl font-bold text-gray-900">
            {value}{suffix}
          </p>
        </div>
        <div className={`w-12 h-12 rounded-lg ${color} flex items-center justify-center`}>
          <Icon className="w-6 h-6 text-white" />
        </div>
      </div>
    </div>
  );

  const getTimeRemaining = (endTime: { toDate: () => Date }) => {
    const now = new Date().getTime();
    const end = endTime.toDate().getTime();
    const diff = end - now;
    
    if (diff <= 0) return 'Finalizada';
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    if (hours < 24) return `${hours}h restantes`;
    
    const days = Math.floor(hours / 24);
    return `${days}d restantes`;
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
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Dashboard Docente</h1>
        <p className="text-gray-600 mt-2">
          Bienvenido, {userProfile?.name || 'Docente'}
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          icon={BookOpen}
          title="Mis Cursos"
          value={stats.totalCourses}
          color="bg-primary-500"
        />
        <StatCard
          icon={Target}
          title="Misiones Activas"
          value={stats.activeMissions}
          color="bg-secondary-500"
        />
        <StatCard
          icon={Users}
          title="Estudiantes"
          value={stats.totalStudents}
          color="bg-purple-500"
        />
        <StatCard
          icon={TrendingUp}
          title="Tasa de Completitud"
          value={stats.completionRate}
          color="bg-green-500"
          suffix="%"
        />
      </div>

      {/* Pending Approvals Alert */}
      {stats.pendingApprovals > 0 && (
        <div className="bg-linear-to-r from-yellow-50 to-orange-50 border-l-4 border-yellow-500 rounded-lg p-6 shadow-md">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-yellow-500 rounded-lg">
              <Clock className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-gray-900 mb-1">
                {stats.pendingApprovals} {stats.pendingApprovals === 1 ? 'tarea pendiente' : 'tareas pendientes'} de aprobación
              </h3>
              <p className="text-gray-700 mb-3">
                Tus estudiantes están esperando que revises y apruebes sus tareas completadas.
              </p>
              <button
                onClick={() => {
                  setShowApprovals(!showApprovals);
                  if (!showApprovals && recentCourses.length > 0) {
                    setSelectedCourseForApprovals(recentCourses[0].id);
                  }
                }}
                className="px-6 py-2 bg-yellow-500 hover:bg-yellow-600 text-white rounded-lg transition-colors font-medium flex items-center gap-2"
              >
                <AlertCircle className="w-5 h-5" />
                {showApprovals ? 'Ocultar aprobaciones' : 'Revisar ahora'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Approvals Section - Always visible */}
      {recentCourses.length > 0 && (
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Aprobación de Tareas</h2>
              <p className="text-sm text-gray-600 mt-1">
                Revisa y aprueba las tareas completadas por tus estudiantes
                {stats.pendingApprovals > 0 && (
                  <span className="ml-2 px-2 py-1 bg-yellow-100 text-yellow-800 rounded-full text-xs font-semibold">
                    {stats.pendingApprovals} pendientes
                  </span>
                )}
              </p>
            </div>
            <select
              value={selectedCourseForApprovals || recentCourses[0]?.id}
              onChange={(e) => setSelectedCourseForApprovals(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              {recentCourses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.name}
                </option>
              ))}
            </select>
          </div>
          <AprobacionXP 
            courseId={selectedCourseForApprovals || recentCourses[0]?.id} 
            docenteId={userProfile!.id}
          />
        </div>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <button
          onClick={() => navigate('/docente/cursos/nuevo')}
          className="p-6 bg-linear-to-br from-primary-500 to-primary-600 rounded-lg shadow-lg hover:shadow-xl transition-shadow text-left"
        >
          <Plus className="w-8 h-8 text-white mb-3" />
          <h3 className="text-xl font-semibold text-white mb-2">Crear Curso</h3>
          <p className="text-primary-100">Crea una nueva aventura de aprendizaje</p>
        </button>
        
        {recentCourses.length > 0 && (
          <>
            <button
              onClick={() => navigate(`/docente/cursos/${recentCourses[0].id}/sesiones`)}
              className="p-6 bg-linear-to-br from-green-500 to-green-600 rounded-lg shadow-lg hover:shadow-xl transition-shadow text-left"
            >
              <QrCode className="w-8 h-8 text-white mb-3" />
              <h3 className="text-xl font-semibold text-white mb-2">Sesiones QR</h3>
              <p className="text-green-100">Gestiona asistencia con códigos QR</p>
            </button>
          </>
        )}
        
        <button
          onClick={() => navigate('/docente/cursos')}
          className="p-6 bg-linear-to-br from-secondary-500 to-secondary-600 rounded-lg shadow-lg hover:shadow-xl transition-shadow text-left"
        >
          <BookOpen className="w-8 h-8 text-white mb-3" />
          <h3 className="text-xl font-semibold text-white mb-2">Ver Todos los Cursos</h3>
          <p className="text-secondary-100">Gestiona tus cursos existentes</p>
        </button>
      </div>

      {/* Recent Courses */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900">Mis Cursos Recientes</h2>
          <button
            onClick={() => navigate('/docente/cursos')}
            className="text-primary-600 hover:text-primary-700 text-sm font-medium"
          >
            Ver todos
          </button>
        </div>
        <div className="p-6">
          {recentCourses.length === 0 ? (
            <div className="text-center py-8">
              <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-3" />
              <p className="text-gray-500 mb-4">No tienes cursos creados</p>
              <button
                onClick={() => navigate('/docente/cursos/nuevo')}
                className="bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600"
              >
                Crear mi primer curso
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {recentCourses.map((course) => (
                <div
                  key={course.id}
                  onClick={() => navigate(`/docente/cursos/${course.id}`)}
                  className="p-4 border border-gray-200 rounded-lg hover:border-primary-300 hover:shadow-md transition-all cursor-pointer"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-10 h-10 bg-primary-100 rounded-lg flex items-center justify-center">
                      <BookOpen className="w-5 h-5 text-primary-600" />
                    </div>
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      course.is_active 
                        ? 'bg-green-100 text-green-700' 
                        : 'bg-gray-100 text-gray-700'
                    }`}>
                      {course.is_active ? 'Activo' : 'Inactivo'}
                    </span>
                  </div>
                  <h3 className="font-semibold text-gray-900 mb-1">{course.name}</h3>
                  {course.description && (
                    <p className="text-sm text-gray-600 line-clamp-2">{course.description}</p>
                  )}
                  {courseActiveStages.has(course.id) && (
                    <div className="flex items-center gap-1 mt-2 text-xs text-green-700 bg-green-50 rounded-full px-2 py-0.5 w-fit">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500 shrink-0" />
                      <span className="truncate max-w-[150px]">{courseActiveStages.get(course.id)!.name}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Active Missions */}
      {activeMissions.length > 0 && (
        <div className="bg-white rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-xl font-semibold text-gray-900">Misiones Activas</h2>
          </div>
          <div className="p-6">
            <div className="space-y-3">
              {activeMissions.map((mission) => (
                <div
                  key={mission.id}
                  className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-secondary-100 rounded-lg flex items-center justify-center">
                      <Target className="w-5 h-5 text-secondary-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900">{mission.title}</h3>
                      <p className="text-sm text-gray-600">
                        {getTimeRemaining(mission.end_time)}
                      </p>
                    </div>
                  </div>
                  {mission.is_secret && (
                    <span className="px-2 py-1 bg-purple-100 text-purple-700 text-xs rounded-full">
                      Secreta
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

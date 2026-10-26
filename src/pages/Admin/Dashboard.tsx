import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Globe, BookOpen } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { worldService } from '../../services/world.service';
import { userService } from '../../services/user.service';
import { courseService } from '../../services/course.service';
import type { World } from '../../types/world.types';

interface Stats {
  totalWorlds: number;
  activeWorlds: number;
  totalDocentes: number;
  totalEstudiantes: number;
  totalCourses: number;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<Stats>({
    totalWorlds: 0,
    activeWorlds: 0,
    totalDocentes: 0,
    totalEstudiantes: 0,
    totalCourses: 0
  });
  const [loading, setLoading] = useState(true);
  const [recentWorlds, setRecentWorlds] = useState<World[]>([]);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      setLoading(true);
      
      // Get all worlds
      const worlds = await worldService.getAll([]);
      const activeWorlds = worlds.filter(w => w.is_active);
      
      // Get all users
      const users = await userService.getAll([]);
      const docentes = users.filter(u => u.role === 'docente' && u.is_active);
      const estudiantes = users.filter(u => u.role === 'estudiante' && u.is_active);
      
      // Get all courses
      const courses = await courseService.getAll([]);
      
      setStats({
        totalWorlds: worlds.length,
        activeWorlds: activeWorlds.length,
        totalDocentes: docentes.length,
        totalEstudiantes: estudiantes.length,
        totalCourses: courses.length
      });
      
      // Get recent worlds (last 5)
      setRecentWorlds(activeWorlds.slice(0, 5));
    } catch (error) {
      console.error('Error loading stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const StatCard = ({ 
    icon: Icon, 
    title, 
    value, 
    color 
  }: { 
    icon: LucideIcon;
    title: string; 
    value: number; 
    color: string;
  }) => (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-600 mb-1">{title}</p>
          <p className="text-3xl font-bold text-gray-900">{value}</p>
        </div>
        <div className={`w-12 h-12 rounded-lg ${color} flex items-center justify-center`}>
          <Icon className="w-6 h-6 text-white" />
        </div>
      </div>
    </div>
  );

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
        <h1 className="text-3xl font-bold text-gray-900">Dashboard Administrador</h1>
        <p className="text-gray-600 mt-2">Vista general del sistema Kairós</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          icon={Globe}
          title="Mundos activos"
          value={stats.activeWorlds}
          color="bg-primary-500"
        />
        <StatCard
          icon={Users}
          title="Docentes"
          value={stats.totalDocentes}
          color="bg-secondary-500"
        />
        <StatCard
          icon={Users}
          title="Estudiantes"
          value={stats.totalEstudiantes}
          color="bg-purple-500"
        />
        <StatCard
          icon={BookOpen}
          title="Cursos"
          value={stats.totalCourses}
          color="bg-orange-500"
        />
      </div>

      {/* Recent Worlds */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">Mundos recientes</h2>
        </div>
        <div className="p-6">
          {recentWorlds.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No hay mundos creados</p>
          ) : (
            <div className="space-y-4">
              {recentWorlds.map((world) => (
                <div
                  key={world.id}
                  className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div>
                    <h3 className="font-semibold text-gray-900">{world.name}</h3>
                    {world.description && (
                      <p className="text-sm text-gray-600 mt-1">{world.description}</p>
                    )}
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="px-3 py-1 bg-primary-100 text-primary-700 rounded-full text-sm font-medium">
                      Activo
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Link
          to="/admin/worlds"
          className="block p-6 bg-linear-to-br from-primary-500 to-primary-600 rounded-lg shadow-lg hover:shadow-xl transition-shadow"
        >
          <Globe className="w-8 h-8 text-white mb-3" />
          <h3 className="text-xl font-semibold text-white mb-2">Gestionar mundos</h3>
          <p className="text-primary-100">Crear y administrar mundos virtuales</p>
        </Link>
        
        <Link
          to="/admin/docentes"
          className="block p-6 bg-linear-to-br from-secondary-500 to-secondary-600 rounded-lg shadow-lg hover:shadow-xl transition-shadow"
        >
          <Users className="w-8 h-8 text-white mb-3" />
          <h3 className="text-xl font-semibold text-white mb-2">Gestionar Docentes</h3>
          <p className="text-secondary-100">Administrar profesores del sistema</p>
        </Link>

        <Link
          to="/admin/cursos"
          className="block p-6 bg-linear-to-br from-orange-500 to-orange-600 rounded-lg shadow-lg hover:shadow-xl transition-shadow"
        >
          <BookOpen className="w-8 h-8 text-white mb-3" />
          <h3 className="text-xl font-semibold text-white mb-2">Gestionar Cursos</h3>
          <p className="text-orange-100">Eliminar y reasignar docentes</p>
        </Link>
      </div>
    </div>
  );
}

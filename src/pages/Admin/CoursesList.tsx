import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Search, Edit, Trash2, Users, Globe } from 'lucide-react';
import { courseService } from '../../services/course.service';
import { userService } from '../../services/user.service';
import { worldService } from '../../services/world.service';
import type { Course } from '../../types/course.types';
import type { User } from '../../types/user.types';
import type { World } from '../../types/world.types';

interface CourseWithDetails extends Course {
  docenteName: string;
  worldName: string;
}

export default function AdminCoursesList() {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<CourseWithDetails[]>([]);
  const [filteredCourses, setFilteredCourses] = useState<CourseWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedWorld, setSelectedWorld] = useState<string>('all');
  const [selectedDocente, setSelectedDocente] = useState<string>('all');
  const [worlds, setWorlds] = useState<World[]>([]);
  const [docentes, setDocentes] = useState<User[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    applyFilters();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, selectedWorld, selectedDocente, courses]);

  const loadData = async () => {
    try {
      setLoading(true);

      // Load all courses
      const allCourses = await courseService.getAll([]);
      
      // Load worlds and docentes
      const allWorlds = await worldService.getAll([]);
      const allUsers = await userService.getAll([]);
      const allDocentes = allUsers.filter(u => u.role === 'docente');

      setWorlds(allWorlds);
      setDocentes(allDocentes);

      // Enrich courses with docente and world names
      const enrichedCourses: CourseWithDetails[] = allCourses.map(course => {
        const docente = allDocentes.find(d => d.id === course.docente_id);
        const world = allWorlds.find(w => w.id === course.world_id);
        
        return {
          ...course,
          docenteName: docente ? docente.name : 'Docente no encontrado',
          worldName: world ? world.name : 'World no encontrado'
        };
      });

      setCourses(enrichedCourses);
    } catch (error) {
      console.error('Error loading courses:', error);
      alert('Error al cargar los cursos');
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...courses];

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(course =>
        course.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        course.docenteName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        course.worldName.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // World filter
    if (selectedWorld !== 'all') {
      filtered = filtered.filter(course => course.world_id === selectedWorld);
    }

    // Docente filter
    if (selectedDocente !== 'all') {
      filtered = filtered.filter(course => course.docente_id === selectedDocente);
    }

    setFilteredCourses(filtered);
  };

  const handleDelete = async (courseId: string, courseName: string) => {
    if (!window.confirm(`¿Estás seguro de eliminar el curso "${courseName}"?\n\nEsta acción no se puede deshacer.`)) {
      return;
    }

    try {
      await courseService.delete(courseId);
      alert('Curso eliminado exitosamente');
      loadData();
    } catch (error) {
      console.error('Error deleting course:', error);
      alert('Error al eliminar el curso');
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
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Gestión de Cursos</h1>
        <p className="text-gray-600 mt-2">Administra todos los cursos del sistema</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Search */}
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Search className="w-4 h-4 inline mr-2" />
              Buscar
            </label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por nombre, docente o mundo..."
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            />
          </div>

          {/* Filtro de mundo */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Globe className="w-4 h-4 inline mr-2" />
              Mundo
            </label>
            <select
              value={selectedWorld}
              onChange={(e) => setSelectedWorld(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            >
              <option value="all">Todos</option>
              {worlds.map(world => (
                <option key={world.id} value={world.id}>{world.name}</option>
              ))}
            </select>
          </div>

          {/* Docente Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <Users className="w-4 h-4 inline mr-2" />
              Docente
            </label>
            <select
              value={selectedDocente}
              onChange={(e) => setSelectedDocente(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
            >
              <option value="all">Todos</option>
              {docentes.map(docente => (
                <option key={docente.id} value={docente.id}>
                  {docente.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Results count */}
        <div className="mt-4 flex items-center justify-between">
          <p className="text-sm text-gray-600">
            Mostrando <span className="font-semibold">{filteredCourses.length}</span> de <span className="font-semibold">{courses.length}</span> cursos
          </p>
          {(searchTerm || selectedWorld !== 'all' || selectedDocente !== 'all') && (
            <button
              onClick={() => {
                setSearchTerm('');
                setSelectedWorld('all');
                setSelectedDocente('all');
              }}
              className="text-sm text-primary-600 hover:text-primary-700"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      </div>

      {/* Courses List */}
      {filteredCourses.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <BookOpen className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No se encontraron cursos</h3>
          <p className="text-gray-600">
            {searchTerm || selectedWorld !== 'all' || selectedDocente !== 'all'
              ? 'Intenta con otros filtros'
              : 'No hay cursos creados en el sistema'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="overflow-x-auto" role="region" aria-label="Tabla de cursos" tabIndex={0}>
          <table className="min-w-[44rem] divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Curso
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Mundo
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Docente
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Estado
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredCourses.map((course) => (
                <tr key={course.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{course.name}</div>
                      {course.description && (
                        <div className="text-sm text-gray-500 mt-1 line-clamp-1">{course.description}</div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center text-sm text-gray-900">
                      <Globe className="w-4 h-4 mr-2 text-gray-400" />
                      {course.worldName}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center text-sm text-gray-900">
                      <Users className="w-4 h-4 mr-2 text-gray-400" />
                      {course.docenteName}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                        course.is_active
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {course.is_active ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right text-sm font-medium">
                    <div className="flex items-center justify-end space-x-2">
                      <button
                        onClick={() => navigate(`/admin/cursos/${course.id}/edit`)}
                        className="text-secondary-600 hover:text-secondary-900 p-2 hover:bg-secondary-50 rounded-lg transition-colors"
                        title="Editar / Reasignar docente"
                        aria-label={`Editar el curso ${course.name}`}
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(course.id, course.name)}
                        className="text-red-600 hover:text-red-900 p-2 hover:bg-red-50 rounded-lg transition-colors"
                        title="Eliminar curso"
                        aria-label={`Eliminar el curso ${course.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}
    </div>
  );
}

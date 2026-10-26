import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Users, 
  Plus,
  Edit,
  Trash2,
  Trophy,
  Copy,
  Check
} from 'lucide-react';
import { courseService } from '../../services/course.service';
import { syndicateService } from '../../services/syndicate.service';
import { userService } from '../../services/user.service';
import type { Course } from '../../types/course.types';
import type { Syndicate } from '../../types/syndicate.types';
import type { User } from '../../types/user.types';

export default function SyndicatesManagement() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState<Course | null>(null);
  const [syndicates, setSyndicates] = useState<Syndicate[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingSyndicate, setEditingSyndicate] = useState<Syndicate | null>(null);
  const [showMembers, setShowMembers] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    max_members: 5
  });

  useEffect(() => {
    if (id) {
      loadData(id);
    }
  }, [id]);

  const loadData = async (courseId: string) => {
    try {
      setLoading(true);
      
      const courseData = await courseService.getById(courseId);
      setCourse(courseData);

      if (!courseData) return;

      // Load syndicates
      const syndicatesData = await syndicateService.getByCourseId(courseId);
      setSyndicates(syndicatesData);

      // Load students
      const allUsers = await userService.getByWorldId(courseData.world_id);
      const studentsList = allUsers.filter(u => u.role === 'estudiante');
      setStudents(studentsList);

    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim() || !id) {
      alert('El nombre es obligatorio');
      return;
    }

    try {
      if (editingSyndicate) {
        await syndicateService.update(editingSyndicate.id, {
          name: formData.name,
          max_members: formData.max_members
        });
      } else {
        await syndicateService.create({
          course_id: id,
          name: formData.name,
          max_members: formData.max_members,
          total_xp: 0,
          is_active: true
        });
      }
      
      await loadData(id);
      setShowForm(false);
      setEditingSyndicate(null);
      setFormData({ name: '', max_members: 5 });
    } catch (error) {
      console.error('Error saving syndicate:', error);
      alert('Error al guardar el sindicato');
    }
  };

  const handleEdit = (syndicate: Syndicate) => {
    setEditingSyndicate(syndicate);
    setFormData({
      name: syndicate.name,
      max_members: syndicate.max_members
    });
    setShowForm(true);
  };

  const handleDelete = async (syndicateId: string) => {
    if (!confirm('¿Estás seguro de eliminar este sindicato?')) return;

    try {
      await syndicateService.delete(syndicateId);
      await loadData(id!);
    } catch (error) {
      console.error('Error deleting syndicate:', error);
      alert('Error al eliminar el sindicato');
    }
  };

  const handleAddMember = async (syndicateId: string, studentId: string) => {
    try {
      // TODO: Implement member management in syndicateService
      alert(`Agregar estudiante ${studentId} al sindicato ${syndicateId}`);
      await loadData(id!);
    } catch (error) {
      console.error('Error adding member:', error);
    }
  };

  // const handleRemoveMember = async (syndicateId: string, studentId: string) => {
  //   if (!confirm('¿Remover este estudiante del sindicato?')) return;

  //   try {
  //     // TODO: Implement member management in syndicateService
  //     alert(`Remover estudiante ${studentId} del sindicato ${syndicateId}`);
  //     await loadData(id!);
  //   } catch (error) {
  //     console.error('Error removing member:', error);
  //   }
  // };

  const copyInviteCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const getAvailableStudents = () => {
    // TODO: Filter students already in other syndicates
    return students;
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
          Volver a cursos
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
            onClick={() => navigate(`/docente/cursos/${id}`)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors mt-1"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Gestión de Syndicates</h1>
            <p className="text-gray-600 mt-2">Curso: {course.name}</p>
          </div>
        </div>
        <button
          onClick={() => {
            setEditingSyndicate(null);
            setFormData({ name: '', max_members: 5 });
            setShowForm(true);
          }}
          className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
        >
          <Plus className="w-5 h-5" />
          <span>Nuevo Syndicate</span>
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Total Syndicates</p>
              <p className="text-3xl font-bold text-gray-900">{syndicates.length}</p>
            </div>
            <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
              <Users className="w-6 h-6 text-orange-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">Estudiantes</p>
              <p className="text-3xl font-bold text-gray-900">{students.length}</p>
            </div>
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <Users className="w-6 h-6 text-purple-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-1">XP Total</p>
              <p className="text-3xl font-bold text-gray-900">
                {syndicates.reduce((sum, s) => sum + s.total_xp, 0)}
              </p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <Trophy className="w-6 h-6 text-green-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Syndicates List */}
      {syndicates.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <Users className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No hay syndicates</h3>
          <p className="text-gray-600 mb-6">Crea syndicates para organizar a tus estudiantes en equipos</p>
          <button
            onClick={() => setShowForm(true)}
            className="bg-primary-500 text-white px-6 py-2 rounded-lg hover:bg-primary-600"
          >
            Crear Syndicate
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {syndicates.map((syndicate) => (
            <div key={syndicate.id} className="bg-white rounded-lg shadow hover:shadow-lg transition-shadow">
              {/* Header */}
              <div className="bg-linear-to-br from-orange-500 to-orange-600 p-6 text-white">
                <div className="flex items-start justify-between mb-4">
                  <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center">
                    <Users className="w-6 h-6" />
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleEdit(syndicate)}
                      className="p-1 hover:bg-white/20 rounded transition-colors"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(syndicate.id)}
                      className="p-1 hover:bg-white/20 rounded transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <h3 className="text-xl font-bold mb-2">{syndicate.name}</h3>
                <div className="flex items-center space-x-4 text-sm">
                  <span className="flex items-center space-x-1">
                    <Users className="w-4 h-4" />
                    <span>0/{syndicate.max_members}</span>
                  </span>
                  <span className="flex items-center space-x-1">
                    <Trophy className="w-4 h-4" />
                    <span>{syndicate.total_xp} XP</span>
                  </span>
                </div>
              </div>

              {/* Invite Code */}
              <div className="p-4 bg-gray-50 border-b border-gray-200">
                <p className="text-xs text-gray-600 mb-1">Código de Invitación</p>
                <div className="flex items-center space-x-2">
                  <code className="flex-1 px-3 py-2 bg-white border border-gray-300 rounded text-sm font-mono">
                    {syndicate.invite_code}
                  </code>
                  <button
                    onClick={() => copyInviteCode(syndicate.invite_code)}
                    className="p-2 text-secondary-600 hover:bg-secondary-50 rounded transition-colors"
                    title="Copiar código"
                  >
                    {copiedCode === syndicate.invite_code ? (
                      <Check className="w-4 h-4 text-green-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Members */}
              <div className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-semibold text-gray-900">Miembros</h4>
                  <button
                    onClick={() => setShowMembers(showMembers === syndicate.id ? null : syndicate.id)}
                    className="text-sm text-primary-600 hover:text-primary-700 font-medium"
                  >
                    {showMembers === syndicate.id ? 'Ocultar' : 'Gestionar'}
                  </button>
                </div>

                {showMembers === syndicate.id && (
                  <div className="space-y-2">
                    {/* Current Members */}
                    <div className="text-sm text-gray-600 mb-2">
                      Miembros actuales (0)
                    </div>

                    {/* Add Member */}
                    <div className="pt-3 border-t border-gray-200">
                      <p className="text-xs text-gray-600 mb-2">Agregar miembro:</p>
                      <select
                        onChange={(e) => {
                          if (e.target.value) {
                            handleAddMember(syndicate.id, e.target.value);
                            e.target.value = '';
                          }
                        }}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                      >
                        <option value="">Seleccionar estudiante...</option>
                        {getAvailableStudents().map(student => (
                          <option key={student.id} value={student.id}>
                            {student.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Stats */}
              <div className="px-4 pb-4">
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <p className="text-xs text-gray-600">Ranking</p>
                    <p className="text-lg font-bold text-gray-900">-</p>
                  </div>
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <p className="text-xs text-gray-600">Promedio XP</p>
                    <p className="text-lg font-bold text-gray-900">
                      {syndicate.total_xp > 0 ? Math.round(syndicate.total_xp / Math.max(1, 1)) : 0}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 className="text-xl font-semibold text-gray-900 mb-4">
              {editingSyndicate ? 'Editar Syndicate' : 'Nuevo Syndicate'}
            </h3>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Nombre del Syndicate <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="Ej: Los Innovadores"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Máximo de Miembros
                </label>
                <input
                  type="number"
                  min="2"
                  max="10"
                  value={formData.max_members}
                  onChange={(e) => setFormData({ ...formData, max_members: parseInt(e.target.value) || 5 })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
                <p className="text-sm text-gray-500 mt-1">
                  Cantidad máxima de estudiantes por syndicate
                </p>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingSyndicate(null);
                    setFormData({ name: '', max_members: 5 });
                  }}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-primary-500 text-white px-6 py-2 rounded-lg hover:bg-primary-600 transition-colors"
                >
                  {editingSyndicate ? 'Actualizar' : 'Crear'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

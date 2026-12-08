import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Gift,
  Target,
  Users,
  Award,
  CheckCircle,
  Clock,
  AlertCircle
} from 'lucide-react';
import { courseService } from '../../services/course.service';
import { missionService } from '../../services/mission.service';
import { taskService } from '../../services/task.service';
import { progressService } from '../../services/progress.service';
import { courseTeamMembershipService } from '../../services/course-team-membership.service';
import { userService } from '../../services/user.service';
import { enrollmentService } from '../../services/enrollment.service';
import type { Course } from '../../types/course.types';
import type { Mission } from '../../types/mission.types';
import type { User } from '../../types/user.types';

interface StudentMissionStatus {
  student: User;
  totalTasks: number;
  completedTasks: number;
  isComplete: boolean;
  taskXP: number;
  missionXPAwarded?: number;
  missionXPAwardedAt?: Date;
  missionXPAwardedBy?: string;
}

export default function RecompensasMisiones() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState<Course | null>(null);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [selectedMission, setSelectedMission] = useState<Mission | null>(null);
  const [studentStatuses, setStudentStatuses] = useState<StudentMissionStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [xpInputs, setXpInputs] = useState<Record<string, number>>({});

  useEffect(() => {
    if (id) {
      loadCourseData(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (selectedMission) {
      loadMissionProgress();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMission]);

  const loadCourseData = async (courseId: string) => {
    try {
      setLoading(true);
      
      // Load course
      const courseData = await courseService.getById(courseId);
      if (!courseData) {
        navigate('/docente/cursos');
        return;
      }
      setCourse(courseData);

      // Load missions
      const missionsData = await missionService.getByCourseId(courseId);
      setMissions(missionsData);
      
      // Select first mission by default
      if (missionsData.length > 0) {
        setSelectedMission(missionsData[0]);
      }

    } catch (error) {
      console.error('Error loading course data:', error);
      alert('Error al cargar los datos del curso');
    } finally {
      setLoading(false);
    }
  };

  const loadMissionProgress = async () => {
    if (!selectedMission || !course) return;

    try {
      setLoading(true);
      console.log('📊 Cargando progreso de misión:', selectedMission.title);

      // Get all tasks for this mission
      const tasks = await taskService.getByMissionId(selectedMission.id);
      console.log('📋 Tareas de la misión:', tasks.length);

      // Get enrolled students
      const enrollments = await enrollmentService.getCourseEnrollments(course.id);
      const studentIds = enrollments.map(e => e.user_id);
      
      const allStudents = await userService.getByWorldId(course.world_id);
      const students = allStudents.filter(u => 
        u.role === 'estudiante' && studentIds.includes(u.id)
      );
      console.log('👥 Estudiantes inscritos:', students.length);

      // ✅ OPTIMIZADO: Get progress for enrolled students only (batch query)
      const progressMap = await progressService.getByUserIds(studentIds, [selectedMission.id]);
      console.log('📊 Progreso cargado en batch (OPTIMIZADO)');

      // Calculate status for each student
      const statuses: StudentMissionStatus[] = students.map(student => {
        const studentProgress = progressMap.get(student.id) || [];
        
        // Count completed tasks
        const completedTasks = studentProgress.filter(p => 
          p.status === 'completed' && 
          (selectedMission.requires_approval ? p.approval_status === 'approved' : true)
        ).length;

        // Calculate task XP earned - solo tareas aprobadas
        const taskXP = studentProgress
          .filter(p => 
            p.status === 'completed' && 
            p.xp_earned &&
            (p.approval_status === 'approved' || p.approval_status === null)
          )
          .reduce((sum, p) => sum + (p.xp_earned || 0), 0);

        // Check if mission XP was awarded
        const missionXPProgress = studentProgress.find(p => p.mission_xp_awarded);
        
        return {
          student,
          totalTasks: tasks.length,
          completedTasks,
          isComplete: completedTasks === tasks.length && tasks.length > 0,
          taskXP,
          missionXPAwarded: missionXPProgress?.mission_xp_awarded,
          missionXPAwardedAt: missionXPProgress?.mission_xp_awarded_at 
            ? new Date(missionXPProgress.mission_xp_awarded_at.seconds * 1000) 
            : undefined,
          missionXPAwardedBy: missionXPProgress?.mission_xp_awarded_by
        };
      });

      // Sort: Complete first, then by student name
      statuses.sort((a, b) => {
        if (a.isComplete && !b.isComplete) return -1;
        if (!a.isComplete && b.isComplete) return 1;
        return a.student.name.localeCompare(b.student.name);
      });

      setStudentStatuses(statuses);
      
      // Initialize XP inputs with suggested value
      const inputs: Record<string, number> = {};
      statuses.forEach(status => {
        if (status.isComplete && !status.missionXPAwarded) {
          inputs[status.student.id] = selectedMission.xp_reward;
        }
      });
      setXpInputs(inputs);

    } catch (error) {
      console.error('Error loading mission progress:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAwardXP = async (studentId: string) => {
    if (!selectedMission || !course) return;

    const xpAmount = xpInputs[studentId];
    if (xpAmount === undefined || xpAmount < 0) {
      alert('Por favor ingresa una cantidad válida de XP');
      return;
    }

    const student = studentStatuses.find(s => s.student.id === studentId);
    if (!student) return;

    try {
      setProcessing(studentId);
      console.log('💰 Otorgando XP de misión:', { studentId, xpAmount });
      const membership = selectedMission.syndicate_xp
        ? await courseTeamMembershipService.getForStudent(
          studentId,
          selectedMission.course_id
        )
        : null;

      // Award custom mission XP
      await progressService.awardManualMissionXP(
        studentId,
        selectedMission.id,
        xpAmount,
        course.docente_id,
        membership?.syndicate_id || null,
        !!selectedMission.syndicate_xp
      );

      alert(`✅ Se otorgaron ${xpAmount} XP de misión a ${student.student.name}`);
      
      // Reload data
      await loadMissionProgress();

    } catch (error) {
      console.error('Error awarding XP:', error);
      alert('Error al otorgar XP. Por favor intenta de nuevo.');
    } finally {
      setProcessing(null);
    }
  };

  const formatDate = (date: Date | undefined): string => {
    if (!date) return '-';
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  };

  if (loading && !course) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate(`/docente/cursos/${id}`)}
          className="p-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <Gift className="w-8 h-8 text-purple-600" />
            Recompensas de Misiones
          </h1>
          <p className="text-gray-600 mt-1">
            {course?.name || 'Curso'}
          </p>
        </div>
      </div>

      {/* Info Box */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
          <div className="flex-1">
            <h3 className="font-semibold text-blue-900 mb-1">
              ℹ️ Cómo funciona
            </h3>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• Los estudiantes reciben XP automáticamente al completar tareas</li>
              <li>• El <strong>XP de misión</strong> lo otorgas manualmente cuando completen todas las tareas</li>
              <li>• Puedes dar cualquier cantidad de XP (bonificaciones, penalizaciones, etc.)</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Mission Selector */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-4">
          <Target className="w-5 h-5 text-secondary-600" />
          <h2 className="text-xl font-semibold text-gray-900">Seleccionar Misión</h2>
        </div>

        {missions.length === 0 ? (
          <p className="text-gray-600">No hay misiones en este curso</p>
        ) : (
          <select
            value={selectedMission?.id || ''}
            onChange={(e) => {
              const mission = missions.find(m => m.id === e.target.value);
              setSelectedMission(mission || null);
            }}
            className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:border-primary-500"
          >
            {missions.map(mission => (
              <option key={mission.id} value={mission.id}>
                {mission.title} - XP Sugerido: {mission.xp_reward}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Students Progress */}
      {selectedMission && (
        <div className="bg-white border border-gray-200 rounded-xl shadow-sm">
          <div className="p-6 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-primary-600" />
                  Estudiantes
                </h2>
                <p className="text-sm text-gray-600 mt-1">
                  💰 XP Sugerido de misión: <strong>{selectedMission.xp_reward} XP</strong>
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm text-gray-600">
                  {studentStatuses.filter(s => s.isComplete).length} de {studentStatuses.length} completaron
                </p>
              </div>
            </div>
          </div>

          <div className="p-6">
            {loading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
              </div>
            ) : studentStatuses.length === 0 ? (
              <div className="text-center py-12">
                <Users className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">No hay estudiantes inscritos en este curso</p>
              </div>
            ) : (
              <div className="space-y-4">
                {studentStatuses.map(status => (
                  <div
                    key={status.student.id}
                    className={`border rounded-xl p-5 transition-all ${
                      status.isComplete
                        ? status.missionXPAwarded
                          ? 'border-green-200 bg-green-50'
                          : 'border-yellow-200 bg-yellow-50'
                        : 'border-gray-200 bg-gray-50'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      {/* Student Info */}
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-3">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold ${
                            status.isComplete
                              ? status.missionXPAwarded
                                ? 'bg-green-500'
                                : 'bg-yellow-500'
                              : 'bg-gray-400'
                          }`}>
                            {status.student.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <h3 className="font-semibold text-gray-900 text-lg">
                              {status.student.name}
                            </h3>
                            <p className="text-sm text-gray-600">
                              {status.student.email}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          {/* Progress */}
                          <div className="bg-white rounded-lg p-3 border border-gray-200">
                            <div className="flex items-center gap-2 mb-1">
                              <Target className="w-4 h-4 text-gray-600" />
                              <span className="text-xs text-gray-600">Progreso</span>
                            </div>
                            <p className="text-lg font-bold text-gray-900">
                              {status.completedTasks}/{status.totalTasks}
                            </p>
                            <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                              <div
                                className={`h-2 rounded-full transition-all ${
                                  status.isComplete ? 'bg-green-500' : 'bg-blue-500'
                                }`}
                                style={{
                                  width: `${(status.completedTasks / status.totalTasks) * 100}%`
                                }}
                              />
                            </div>
                          </div>

                          {/* Task XP */}
                          <div className="bg-white rounded-lg p-3 border border-gray-200">
                            <div className="flex items-center gap-2 mb-1">
                              <Award className="w-4 h-4 text-blue-600" />
                              <span className="text-xs text-gray-600">XP de Tareas</span>
                            </div>
                            <p className="text-lg font-bold text-blue-600">
                              {status.taskXP} XP
                            </p>
                            <p className="text-xs text-gray-500 mt-1">Ya otorgado</p>
                          </div>

                          {/* Mission XP */}
                          <div className={`rounded-lg p-3 border ${
                            status.missionXPAwarded
                              ? 'bg-green-50 border-green-200'
                              : status.isComplete
                              ? 'bg-yellow-50 border-yellow-200'
                              : 'bg-gray-50 border-gray-200'
                          }`}>
                            <div className="flex items-center gap-2 mb-1">
                              <Gift className="w-4 h-4 text-purple-600" />
                              <span className="text-xs text-gray-600">XP de Misión</span>
                            </div>
                            {status.missionXPAwarded ? (
                              <>
                                <p className="text-lg font-bold text-green-600">
                                  {status.missionXPAwarded} XP ✓
                                </p>
                                <p className="text-xs text-gray-500 mt-1">
                                  {formatDate(status.missionXPAwardedAt)}
                                </p>
                              </>
                            ) : status.isComplete ? (
                              <p className="text-sm text-yellow-700 font-medium">
                                ⏳ Pendiente
                              </p>
                            ) : (
                              <p className="text-sm text-gray-500">
                                - XP
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      {status.isComplete && !status.missionXPAwarded && (
                        <div className="w-64">
                          <div className="bg-white border border-gray-300 rounded-lg p-4">
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              💰 XP a Otorgar
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={xpInputs[status.student.id] || ''}
                              onChange={(e) => setXpInputs({
                                ...xpInputs,
                                [status.student.id]: parseInt(e.target.value) || 0
                              })}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-purple-500 mb-3"
                              placeholder="Ej: 75"
                            />
                            <button
                              onClick={() => handleAwardXP(status.student.id)}
                              disabled={processing === status.student.id}
                              className="w-full px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-400 text-white rounded-lg transition-colors flex items-center justify-center gap-2 font-medium"
                            >
                              {processing === status.student.id ? (
                                <>
                                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                                  Otorgando...
                                </>
                              ) : (
                                <>
                                  <Gift className="w-4 h-4" />
                                  Otorgar XP
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Status Badge */}
                    {!status.isComplete && (
                      <div className="mt-3 flex items-center gap-2 text-sm text-gray-600">
                        <Clock className="w-4 h-4" />
                        Aún no completa todas las tareas
                      </div>
                    )}
                    {status.isComplete && status.missionXPAwarded && (
                      <div className="mt-3 flex items-center gap-2 text-sm text-green-700">
                        <CheckCircle className="w-4 h-4" />
                        XP de misión otorgado correctamente
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

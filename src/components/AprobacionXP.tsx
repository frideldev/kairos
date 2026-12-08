import { useState, useEffect, useMemo } from 'react';
import { CheckCircle, XCircle, Clock, User, Target, Award, Filter, SortAsc } from 'lucide-react';
import { progressService } from '../services/progress.service';
import { taskService } from '../services/task.service';
import { userService } from '../services/user.service';
import { missionService } from '../services/mission.service';
import { courseTeamMembershipService } from '../services/course-team-membership.service';
import { usePagination } from '../hooks/usePagination';
import PaginationControls from './PaginationControls';
import type { Progress } from '../types/progress.types';
import type { Task } from '../types/task.types';
import type { User as UserType } from '../types/user.types';
import type { Mission } from '../types/mission.types';

interface PendingApproval {
  progress: Progress;
  task: Task;
  student: UserType;
  mission: Mission;
}

interface AprobacionXPProps {
  courseId: string;
  docenteId: string;
}

export default function AprobacionXP({ courseId, docenteId }: AprobacionXPProps) {
  const [loading, setLoading] = useState(true);
  const [pendingApprovals, setPendingApprovals] = useState<PendingApproval[]>([]);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>('');
  const [showRejectModal, setShowRejectModal] = useState<string | null>(null);
  
  // Filtros
  const [selectedMission, setSelectedMission] = useState<string>('all');
  const [selectedTask, setSelectedTask] = useState<string>('all');
  const [selectedStudent, setSelectedStudent] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'date' | 'student' | 'xp'>('date');

  useEffect(() => {
    loadPendingApprovals();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  const loadPendingApprovals = async () => {
    try {
      setLoading(true);

      // Obtener todas las misiones del curso
      const missions = await missionService.getByCourseId(courseId);

      // Filtrar solo las que requieren aprobación
      const missionsWithApproval = missions.filter((m: Mission) => m.requires_approval);

      if (missionsWithApproval.length === 0) {
        setPendingApprovals([]);
        return;
      }

      // Obtener todos los progress pendientes en paralelo
      const pendingProgressPromises = missionsWithApproval.map(mission =>
        progressService.getPendingApprovalsByMission(mission.id)
          .then(progress => ({ mission, progress }))
      );
      const pendingProgressResults = await Promise.all(pendingProgressPromises);

      // Aplanar todos los progress y preparar sets únicos de IDs
      const allProgress: Array<{ mission: Mission; progress: Progress }> = [];
      const uniqueTaskIds = new Set<string>();
      const uniqueUserIds = new Set<string>();

      for (const { mission, progress } of pendingProgressResults) {
        for (const prog of progress) {
          allProgress.push({ mission, progress: prog });
          uniqueTaskIds.add(prog.task_id);
          uniqueUserIds.add(prog.user_id);
        }
      }

      if (allProgress.length === 0) {
        setPendingApprovals([]);
        return;
      }

      // OPTIMIZACIÓN: Cargar todas las tareas y usuarios usando batch queries
      const [tasksById, usersById] = await Promise.all([
        taskService.getByIds(Array.from(uniqueTaskIds)),
        userService.getByIds(Array.from(uniqueUserIds))
      ]);

      // Construir el array final usando los datos en caché
      const allPending: PendingApproval[] = [];

      for (const { mission, progress: prog } of allProgress) {
        const task = tasksById.get(prog.task_id);
        const student = usersById.get(prog.user_id);

        if (!task || !student) {
          continue;
        }

        allPending.push({
          progress: prog,
          task,
          student,
          mission
        });
      }

      setPendingApprovals(allPending);
    } catch (error) {
      console.error('❌ Error loading pending approvals:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (pending: PendingApproval) => {
    try {
      setProcessingId(pending.progress.id);
      const membership = pending.mission.syndicate_xp
        ? await courseTeamMembershipService.getForStudent(
          pending.student.id,
          pending.mission.course_id
        )
        : null;

      await progressService.approveTask(
        pending.progress.id,
        pending.student.id,
        pending.task.xp_value,
        membership?.syndicate_id || null,
        !!pending.mission.syndicate_xp,
        docenteId
      );

      // Verificar si todas las tareas de la misión están aprobadas
      const allTasksOfMission = await taskService.getByMissionId(pending.mission.id);
      const allProgressOfStudent = await progressService.getByUserAndMission(
        pending.student.id,
        pending.mission.id
      );

      // Verificar si todas las tareas están aprobadas
      const allTasksApproved = allTasksOfMission.every(task => {
        const progress = allProgressOfStudent.find(p => p.task_id === task.id);
        return progress && progress.approval_status === 'approved';
      });

      // Nota: El XP de misión ya NO se otorga automáticamente
      // El docente debe ir a "Recompensas de Misiones" para otorgarlo manualmente
      if (allTasksApproved && allTasksOfMission.length > 0) {
        alert(`✅ Tarea aprobada: ${pending.task.xp_value} XP otorgados a ${pending.student.name}\n\n🎉 ${pending.student.name} ha completado todas las tareas de la misión "${pending.mission.title}"\n\n📌 Recuerda: Puedes otorgar el XP de misión manualmente en la sección "Recompensas de Misiones"`);
      } else {
        alert(`✅ Tarea aprobada: ${pending.task.xp_value} XP otorgados a ${pending.student.name}`);
      }

      // Recargar lista
      await loadPendingApprovals();
    } catch (error) {
      console.error('❌ Error approving task:', error);
      alert('Error al aprobar la tarea');
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (pending: PendingApproval) => {
    try {
      setProcessingId(pending.progress.id);

      await progressService.rejectTask(
        pending.progress.id,
        docenteId,
        rejectionReason
      );

      // Recargar lista
      await loadPendingApprovals();
      setShowRejectModal(null);
      setRejectionReason('');
      
      alert(`❌ Tarea rechazada. El estudiante podrá reintentar.`);
    } catch (error) {
      console.error('❌ Error rejecting task:', error);
      alert('Error al rechazar la tarea');
    } finally {
      setProcessingId(null);
    }
  };

  const formatDate = (timestamp: { seconds: number } | null): string => {
    if (!timestamp) return 'Sin fecha';
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(timestamp.seconds * 1000));
  };

  // Obtener listas únicas para filtros
  const uniqueMissions = useMemo(() => {
    const missions = Array.from(new Set(pendingApprovals.map(p => p.mission.id)))
      .map(id => pendingApprovals.find(p => p.mission.id === id)!.mission);
    return missions;
  }, [pendingApprovals]);

  const uniqueTasks = useMemo(() => {
    const tasks = Array.from(new Set(pendingApprovals.map(p => p.task.id)))
      .map(id => pendingApprovals.find(p => p.task.id === id)!.task);
    return tasks;
  }, [pendingApprovals]);

  const uniqueStudents = useMemo(() => {
    const students = Array.from(new Set(pendingApprovals.map(p => p.student.id)))
      .map(id => pendingApprovals.find(p => p.student.id === id)!.student);
    return students.sort((a, b) => a.name.localeCompare(b.name));
  }, [pendingApprovals]);

  // Aplicar filtros y ordenamiento
  const filteredApprovals = useMemo(() => {
    let filtered = [...pendingApprovals];

    // Filtrar por misión
    if (selectedMission !== 'all') {
      filtered = filtered.filter(p => p.mission.id === selectedMission);
    }

    // Filtrar por tarea
    if (selectedTask !== 'all') {
      filtered = filtered.filter(p => p.task.id === selectedTask);
    }

    // Filtrar por estudiante
    if (selectedStudent !== 'all') {
      filtered = filtered.filter(p => p.student.id === selectedStudent);
    }

    // Ordenar
    switch (sortBy) {
      case 'date':
        filtered.sort((a, b) => {
          const dateA = a.progress.completed_at?.seconds || 0;
          const dateB = b.progress.completed_at?.seconds || 0;
          return dateB - dateA; // Más recientes primero
        });
        break;
      case 'student':
        filtered.sort((a, b) => a.student.name.localeCompare(b.student.name));
        break;
      case 'xp':
        filtered.sort((a, b) => b.task.xp_value - a.task.xp_value);
        break;
    }

    return filtered;
  }, [pendingApprovals, selectedMission, selectedTask, selectedStudent, sortBy]);

  // Paginación (10 items por página)
  const {
    currentItems: paginatedApprovals,
    currentPage,
    totalPages,
    startIndex,
    endIndex,
    totalItems,
    nextPage,
    prevPage,
    hasNextPage,
    hasPrevPage,
    resetPage
  } = usePagination(filteredApprovals, 10);

  // ✅ FIX: Reset página cuando cambian los filtros (sin incluir resetPage en deps)
  useEffect(() => {
    resetPage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMission, selectedTask, selectedStudent, sortBy]);

  // DEBUG: Log de paginación
  useEffect(() => {
    console.log('📄 AprobacionXP - Paginación:', {
      totalAprobaciones: filteredApprovals.length,
      paginaActual: currentPage,
      totalPaginas: totalPages,
      itemsEnPagina: paginatedApprovals.length,
      mostrandoPaginacion: totalPages > 1
    });
  }, [filteredApprovals.length, currentPage, totalPages, paginatedApprovals.length]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (pendingApprovals.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-8">
        <div className="text-center">
          <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            No hay tareas pendientes de aprobación
          </h3>
          <p className="text-gray-600 mb-4">
            Todas las tareas han sido revisadas o no hay tareas completadas aún.
          </p>
          
          {/* Info adicional para debugging */}
          <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg text-left">
            <h4 className="font-semibold text-blue-900 mb-2">ℹ️ Información:</h4>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• Las tareas solo requieren aprobación si la misión tiene <code className="bg-blue-100 px-1 rounded">requires_approval = true</code></li>
              <li>• Al crear una misión, marca la casilla "Requiere aprobación del docente"</li>
              <li>• Los estudiantes deben completar tareas de misiones que requieren aprobación</li>
              <li>• Verifica la consola del navegador para más detalles de depuración</li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header con contador */}
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 flex items-center gap-3">
        <Clock className="w-5 h-5 text-yellow-600" />
        <div className="flex-1">
          <p className="font-semibold text-yellow-900">
            {filteredApprovals.length} de {pendingApprovals.length} {pendingApprovals.length === 1 ? 'tarea' : 'tareas'}
            {filteredApprovals.length !== pendingApprovals.length && ' (filtradas)'}
          </p>
          <p className="text-sm text-yellow-700">
            Revisa y aprueba las tareas completadas por tus estudiantes
          </p>
        </div>
      </div>

      {/* Panel de Filtros */}
      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <div className="flex items-center gap-2 mb-4">
          <Filter className="w-5 h-5 text-gray-600" />
          <h3 className="font-semibold text-gray-900">Filtros y Ordenamiento</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Filtro por Misión */}
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1 flex items-center gap-2">
              <Target className="w-4 h-4" />
              Misión
            </label>
            <select
              value={selectedMission}
              onChange={(e) => {
                setSelectedMission(e.target.value);
                setSelectedTask('all'); // Reset task filter
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            >
              <option value="all">Todas las misiones ({uniqueMissions.length})</option>
              {uniqueMissions.map(mission => (
                <option key={mission.id} value={mission.id}>
                  {mission.title}
                </option>
              ))}
            </select>
          </div>

          {/* Filtro por Tarea */}
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1 flex items-center gap-2">
              <CheckCircle className="w-4 h-4" />
              Tarea
            </label>
            <select
              value={selectedTask}
              onChange={(e) => setSelectedTask(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            >
              <option value="all">Todas las tareas ({uniqueTasks.length})</option>
              {uniqueTasks
                .filter(task => selectedMission === 'all' || pendingApprovals.some(p => p.task.id === task.id && p.mission.id === selectedMission))
                .map(task => (
                  <option key={task.id} value={task.id}>
                    {task.title}
                  </option>
                ))}
            </select>
          </div>

          {/* Filtro por Estudiante */}
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1 flex items-center gap-2">
              <User className="w-4 h-4" />
              Estudiante
            </label>
            <select
              value={selectedStudent}
              onChange={(e) => setSelectedStudent(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            >
              <option value="all">Todos los estudiantes ({uniqueStudents.length})</option>
              {uniqueStudents.map(student => (
                <option key={student.id} value={student.id}>
                  {student.name}
                </option>
              ))}
            </select>
          </div>

          {/* Ordenar por */}
          <div>
            <label className="text-sm font-medium text-gray-700 mb-1 flex items-center gap-2">
              <SortAsc className="w-4 h-4" />
              Ordenar por
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'date' | 'student' | 'xp')}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            >
              <option value="date">Más recientes</option>
              <option value="student">Estudiante (A-Z)</option>
              <option value="xp">XP (Mayor a menor)</option>
            </select>
          </div>
        </div>

        {/* Botón de limpiar filtros */}
        {(selectedMission !== 'all' || selectedTask !== 'all' || selectedStudent !== 'all') && (
          <button
            onClick={() => {
              setSelectedMission('all');
              setSelectedTask('all');
              setSelectedStudent('all');
            }}
            className="mt-3 text-sm text-blue-600 hover:text-blue-700 font-medium"
          >
            Limpiar filtros
          </button>
        )}
      </div>

      {/* Mensaje si no hay resultados filtrados */}
      {filteredApprovals.length === 0 && pendingApprovals.length > 0 && (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-6 text-center">
          <p className="text-gray-600">
            No hay aprobaciones que coincidan con los filtros seleccionados
          </p>
        </div>
      )}

      {/* Lista de aprobaciones */}
      <div className="space-y-3">
        {paginatedApprovals.map((pending) => (
          <div
            key={pending.progress.id}
            className="bg-white border border-gray-200 rounded-xl p-6 hover:shadow-md transition-shadow"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Información del estudiante y tarea */}
              <div className="lg:col-span-7">
                <div className="flex items-start gap-3 mb-3">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <User className="w-5 h-5 text-blue-600" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 text-lg">
                      {pending.student.name}
                    </h3>
                    <p className="text-sm text-gray-600">
                      {pending.student.email}
                    </p>
                  </div>
                </div>

                <div className="bg-gray-50 rounded-lg p-3 mb-3">
                  <div className="flex items-center gap-2 mb-1">
                    <Target className="w-4 h-4 text-gray-600" />
                    <span className="text-sm font-medium text-gray-700">Misión</span>
                  </div>
                  <p className="text-gray-900 font-semibold">{pending.mission.title}</p>
                </div>

                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-sm font-medium text-gray-700 mb-1">Tarea completada</p>
                  <p className="text-gray-900 font-semibold">{pending.task.title}</p>
                  {pending.task.description && (
                    <p className="text-sm text-gray-600 mt-1">{pending.task.description}</p>
                  )}
                </div>
              </div>

              {/* Información de XP y acciones */}
              <div className="lg:col-span-5 flex flex-col justify-between">
                <div>
                  <div className="bg-linear-to-br from-yellow-50 to-yellow-100 border border-yellow-200 rounded-lg p-4 mb-3">
                    <div className="flex items-center gap-2 mb-2">
                      <Award className="w-5 h-5 text-yellow-600" />
                      <span className="text-sm font-medium text-gray-700">XP a otorgar</span>
                    </div>
                    <p className="text-3xl font-bold text-yellow-600">
                      {pending.task.xp_value}
                    </p>
                    {pending.mission.syndicate_xp && (
                      <p className="text-sm text-purple-600 mt-1">
                        + {pending.mission.syndicate_xp} XP para el sindicato
                      </p>
                    )}
                  </div>

                  <div className="text-sm text-gray-600 mb-4">
                    <p className="flex items-center gap-2">
                      <Clock className="w-4 h-4" />
                      Completada: {formatDate(pending.progress.completed_at)}
                    </p>
                  </div>
                </div>

                {/* Botones de acción */}
                <div className="flex gap-2">
                  <button
                    onClick={() => handleApprove(pending)}
                    disabled={processingId === pending.progress.id}
                    className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white rounded-lg transition-colors flex items-center justify-center gap-2 font-medium"
                  >
                    {processingId === pending.progress.id ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        Procesando...
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-5 h-5" />
                        Aprobar
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => setShowRejectModal(pending.progress.id)}
                    disabled={processingId === pending.progress.id}
                    className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 disabled:bg-gray-400 text-white rounded-lg transition-colors flex items-center justify-center gap-2 font-medium"
                  >
                    <XCircle className="w-5 h-5" />
                    Rechazar
                  </button>
                </div>
              </div>
            </div>

            {/* Modal de rechazo */}
            {showRejectModal === pending.progress.id && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                <div className="bg-white rounded-xl max-w-md w-full p-6">
                  <h3 className="text-xl font-semibold text-gray-900 mb-4">
                    Rechazar tarea
                  </h3>
                  <p className="text-gray-600 mb-4">
                    ¿Por qué estás rechazando esta tarea? El estudiante podrá ver este mensaje.
                  </p>
                  <textarea
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Ejemplo: La evidencia no es clara, por favor vuelve a intentar..."
                    className="w-full border border-gray-300 rounded-lg p-3 mb-4 resize-none"
                    rows={4}
                  />
                  <div className="flex gap-3">
                    <button
                      onClick={() => {
                        setShowRejectModal(null);
                        setRejectionReason('');
                      }}
                      className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={() => handleReject(pending)}
                      className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
                    >
                      Confirmar rechazo
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Controles de paginación */}
      <PaginationControls
        currentPage={currentPage}
        totalPages={totalPages}
        startIndex={startIndex}
        endIndex={endIndex}
        totalItems={totalItems}
        onPrevious={prevPage}
        onNext={nextPage}
        hasPrevPage={hasPrevPage}
        hasNextPage={hasNextPage}
      />
    </div>
  );
}

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Clock, QrCode, Users, StopCircle, RefreshCw, ChevronLeft, CalendarRange, PlayCircle, Pencil, Trash2, CheckCircle2, XCircle } from 'lucide-react';
import { Timestamp } from 'firebase/firestore';
import { useAuth } from '../../hooks/useAuth';
import { ClassSessionService } from '../../services/class-session.service';
import { AttendanceService } from '../../services/attendance.service';
import { enrollmentService } from '../../services/enrollment.service';
import { stageService } from '../../services/stage.service';
import type {
  AttendanceAdjustmentAction,
  AttendanceWithStudent,
  ClassSession
} from '../../types/class-session.types';
import type { StageWithMissions } from '../../types/stage.types';

interface SessionWithAttendances {
  session: ClassSession;
  attendances: AttendanceWithStudent[];
}

interface AttendanceAdjustmentTarget {
  attendance: AttendanceWithStudent;
  action: AttendanceAdjustmentAction;
}

export const SessionManagement: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const [sessions, setSessions] = useState<ClassSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedSession, setSelectedSession] = useState<SessionWithAttendances | null>(null);
  const [attendanceAdjustment, setAttendanceAdjustment] = useState<AttendanceAdjustmentTarget | null>(null);
  const [attendanceAdjustmentReason, setAttendanceAdjustmentReason] = useState('');
  const [attendanceAdjustmentError, setAttendanceAdjustmentError] = useState('');
  const [attendanceNotice, setAttendanceNotice] = useState('');
  const [savingAttendanceAdjustment, setSavingAttendanceAdjustment] = useState(false);
  const [qrCodeImage, setQrCodeImage] = useState<string>('');
  const [showQRModal, setShowQRModal] = useState(false);
  const [regeneratedQR, setRegeneratedQR] = useState<string>('');
  const [createdSession, setCreatedSession] = useState<ClassSession | null>(null); // track session after creation

  // Edit / Delete
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingSession, setEditingSession] = useState<ClassSession | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editSessionNumber, setEditSessionNumber] = useState(1);
  const [editStageId, setEditStageId] = useState('');
  const [editQrValidDuration, setEditQrValidDuration] = useState(15);
  const [editSessionDuration, setEditSessionDuration] = useState(90);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Stages for this course
  const [stages, setStages] = useState<StageWithMissions[]>([]);
  const [selectedStageId, setSelectedStageId] = useState<string>(''); // form
  const [stageFilter, setStageFilter] = useState<string>('all'); // list filter

  // Auto-end timers: sessionId → timer handle
  const autoEndTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  // Form states
  const [sessionNumber, setSessionNumber] = useState(1);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [qrValidDuration, setQrValidDuration] = useState(15);
  const [totalStudents, setTotalStudents] = useState(0);
  const [loadingStudentCount, setLoadingStudentCount] = useState(false);
  
  // 🆕 Nuevos estados para fecha/hora
  const [sessionDate, setSessionDate] = useState('');
  const [sessionTime, setSessionTime] = useState('');
  const [sessionDuration, setSessionDuration] = useState(90);

  // Cleanup all auto-end timers on unmount
  useEffect(() => {
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps
      autoEndTimers.current.forEach(t => clearTimeout(t));
    };
  }, []);

  useEffect(() => {
    if (!courseId) return;

    // Suscribirse a cambios en tiempo real
    const unsubscribe = ClassSessionService.subscribeToSessionsByCourse(
      courseId,
      (updatedSessions) => {
        setSessions(updatedSessions);
        setLoading(false);
      }
    );

    // Cleanup: cancelar suscripción al desmontar
    return () => {
      unsubscribe();
    };
  }, [courseId]);

  // Load stages when courseId changes
  useEffect(() => {
    if (!courseId) return;
    stageService.getByCourseIdWithStatus(courseId).then(setStages).catch(console.error);
  }, [courseId]);

  // Auto-end active sessions based on session_duration
  const scheduleAutoEnd = useCallback((session: ClassSession) => {
    if (session.status !== 'active' || !session.started_at || !session.session_duration) return;
    if (autoEndTimers.current.has(session.id)) return; // already scheduled

    const endAt = session.started_at.toDate().getTime() + session.session_duration * 60000;
    const remaining = endAt - Date.now();

    if (remaining <= 0) {
      ClassSessionService.endSession(session.id).catch(console.error);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        await ClassSessionService.endSession(session.id);
        autoEndTimers.current.delete(session.id);
      } catch (err) {
        console.error('Auto-end session failed:', err);
      }
    }, remaining);

    autoEndTimers.current.set(session.id, timer);
  }, []);

  // Re-evaluate auto-end whenever sessions list changes (handles page reloads)
  useEffect(() => {
    sessions.forEach(scheduleAutoEnd);
  }, [sessions, scheduleAutoEnd]);

  const loadEnrolledStudentsCount = useCallback(async () => {
    if (!courseId) return;
    
    try {
      setLoadingStudentCount(true);
      const count = await enrollmentService.countStudentsInCourse(courseId);
      setTotalStudents(count);
    } catch (error) {
      console.error('Error loading student count:', error);
      setTotalStudents(0);
    } finally {
      setLoadingStudentCount(false);
    }
  }, [courseId]);

  // Cargar número de estudiantes inscritos cuando se abre el modal
  useEffect(() => {
    if (showCreateModal && courseId) {
      void loadEnrolledStudentsCount();

      // Inicializar con fecha de mañana y hora 8:00 AM por defecto
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const dateStr = tomorrow.toISOString().split('T')[0];
      setSessionDate(dateStr);
      setSessionTime('08:00');
    }
  }, [showCreateModal, courseId, loadEnrolledStudentsCount]);

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!userProfile?.id || !userProfile?.world_id) {
      alert('Error: No se pudo obtener la información del docente');
      return;
    }

    try {
      // Calcular deadline de puntualidad
      // IMPORTANTE: Crear fecha en zona horaria local del navegador (Bolivia UTC-4)
      // El input type="time" y type="date" ya están en hora local
      const [year, month, day] = sessionDate.split('-').map(Number);
      const [hours, minutes] = sessionTime.split(':').map(Number);
      
      // Crear fecha explícitamente en zona horaria local
      const scheduledStart = new Date(year, month - 1, day, hours, minutes, 0, 0);
      const punctualityDeadline = new Date(scheduledStart.getTime() + qrValidDuration * 60000);
      
      const { session, qr_code } = await ClassSessionService.createSession(
        courseId!,
        userProfile.id,
        userProfile.world_id,
        {
          session_number: sessionNumber,
          title,
          description,
          qr_valid_duration: qrValidDuration,
          total_students: totalStudents,
          scheduled_start_time: Timestamp.fromDate(scheduledStart),
          punctuality_deadline: Timestamp.fromDate(punctualityDeadline),
          session_duration: sessionDuration,
          stage_id: selectedStageId || null
        }
      );

      // Session is auto-started — schedule auto-end timer
      if (session.session_duration) {
        scheduleAutoEnd(session);
      }

      setQrCodeImage(qr_code);
      setCreatedSession(session);
      setSessions([session, ...sessions]);
      
      // Reset form
      setSessionNumber(sessionNumber + 1);
      setTitle('');
      setDescription('');
    } catch (error) {
      console.error('Error creating session:', error);
      alert('Error al crear la sesión');
    }
  };

  const handleStartSession = async (sessionId: string) => {
    try {
      await ClassSessionService.startSession(sessionId);
      alert('Sesión iniciada. Los estudiantes ya pueden escanear el QR.');
    } catch (error) {
      console.error('Error starting session:', error);
      alert('Error al iniciar la sesión');
    }
  };

  const handleEndSession = async (sessionId: string) => {
    try {
      await ClassSessionService.endSession(sessionId);
      alert('Sesión finalizada.');
    } catch (error) {
      console.error('Error ending session:', error);
      alert('Error al finalizar la sesión');
    }
  };

  const handleViewAttendances = async (session: ClassSession) => {
    try {
      setAttendanceNotice('');
      const attendances = await AttendanceService.getAttendancesWithStudentInfo(session.id);
      setSelectedSession({ session, attendances });
    } catch (error) {
      console.error('Error loading attendances:', error);
      alert('Error al cargar las asistencias');
    }
  };

  const handleAttendanceAdjustment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedSession || !attendanceAdjustment || !userProfile?.id) return;

    try {
      setSavingAttendanceAdjustment(true);
      setAttendanceAdjustmentError('');
      setAttendanceNotice('');
      const target = attendanceAdjustment;
      await AttendanceService.adjustAttendance(
        target.attendance.id,
        target.action,
        userProfile.id,
        attendanceAdjustmentReason
      );
      setSelectedSession(current => current ? {
        ...current,
        attendances: current.attendances.map(attendance =>
          attendance.id === target.attendance.id
            ? {
                ...attendance,
                status: target.action === 'void' ? 'voided' : 'active',
                is_punctual: target.action === 'void' ? attendance.is_punctual : true,
                xp_earned: target.action === 'void' ? 0 : 5,
                last_adjustment_reason: attendanceAdjustmentReason.trim(),
                last_adjusted_by: userProfile.id
              }
            : attendance
        )
      } : current);
      setAttendanceAdjustment(null);
      setAttendanceAdjustmentReason('');
      try {
        const attendances = await AttendanceService.getAttendancesWithStudentInfo(
          selectedSession.session.id
        );
        setSelectedSession(current => current
          ? { ...current, attendances }
          : current);
      } catch (refreshError) {
        console.error('Error actualizando la lista tras el ajuste:', refreshError);
        setAttendanceNotice('El ajuste se guardó, pero no se pudo actualizar la lista. Vuelve a abrir las asistencias.');
      }
    } catch (error) {
      console.error('Error ajustando asistencia:', error);
      setAttendanceAdjustmentError(
        error instanceof Error ? error.message : 'No se pudo guardar el ajuste de asistencia'
      );
    } finally {
      setSavingAttendanceAdjustment(false);
    }
  };

  const handleRegenerateQR = async (sessionId: string) => {
    try {
      const newQR = await ClassSessionService.regenerateQR(sessionId);
      setRegeneratedQR(newQR);
      setShowQRModal(true);
    } catch (error) {
      console.error('Error regenerating QR:', error);
      alert('Error al regenerar el código QR');
    }
  };

  const handleOpenEdit = (session: ClassSession) => {
    setEditingSession(session);
    setEditTitle(session.title);
    setEditDescription(session.description || '');
    setEditSessionNumber(session.session_number);
    setEditStageId(session.stage_id || '');
    setEditQrValidDuration(session.qr_valid_duration);
    setEditSessionDuration(session.session_duration || 90);
    setShowEditModal(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSession) return;
    try {
      setSavingEdit(true);
      await ClassSessionService.updateSession(editingSession.id, {
        title: editTitle,
        description: editDescription,
        session_number: editSessionNumber,
        stage_id: editStageId || null,
        qr_valid_duration: editQrValidDuration,
        session_duration: editSessionDuration
      });
      setShowEditModal(false);
      setEditingSession(null);
    } catch (error) {
      console.error('Error saving edit:', error);
      alert('Error al guardar los cambios');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteSession = async (session: ClassSession) => {
    const confirmed = window.confirm(
      `¿Eliminar la sesión "${session.title}"?\nEsta acción no se puede deshacer y eliminará la sesión permanentemente.`
    );
    if (!confirmed) return;
    try {
      setDeletingId(session.id);
      await ClassSessionService.deleteSession(session.id);
      // The real-time subscription will update the list automatically
    } catch (error) {
      console.error('Error deleting session:', error);
      alert('Error al eliminar la sesión');
    } finally {
      setDeletingId(null);
    }
  };

  const getStatusBadge = (status: ClassSession['status']) => {
    switch (status) {
      case 'active':
        return <span className="px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800">Activa</span>;
      case 'ended':
        return <span className="px-2 py-1 text-xs font-semibold rounded-full bg-gray-100 text-gray-800">Finalizada</span>;
      default:
        return <span className="px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">Programada</span>;
    }
  };

  const selectedSessionStatus = selectedSession
    ? sessions.find(session => session.id === selectedSession.session.id)?.status ??
      selectedSession.session.status
    : undefined;

  const renderAttendanceRow = (attendance: AttendanceWithStudent, isVoided = false) => (
    <div
      key={attendance.id}
      className={`flex flex-wrap items-center justify-between gap-4 p-4 rounded-lg transition ${
        isVoided ? 'bg-gray-100 opacity-75' : 'bg-gray-50 hover:bg-gray-100'
      }`}
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white font-bold">
          {attendance.student_avatar ? (
            <img
              src={attendance.student_avatar}
              alt={attendance.student_name}
              className="w-10 h-10 rounded-full object-cover"
            />
          ) : (
            attendance.student_name.charAt(0).toUpperCase()
          )}
        </div>
        <div>
          <p className="font-semibold text-gray-900">{attendance.student_name}</p>
          <div className="flex flex-wrap items-center gap-2 text-sm text-gray-600">
            <span>📧 {attendance.student_email || 'Sin email'}</span>
            <span>•</span>
            <span>🕐 {new Date(attendance.scanned_at.toDate()).toLocaleTimeString('es-BO', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit'
            })}</span>
          </div>
        </div>
      </div>

      <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
        {isVoided ? (
          <div className="max-w-sm text-right">
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-gray-600">
              <XCircle className="w-4 h-4" /> Anulada
            </span>
            {attendance.last_adjustment_reason && (
              <p className="mt-1 text-xs text-gray-500">
                Motivo: {attendance.last_adjustment_reason}
              </p>
            )}
          </div>
        ) : (
          <>
            <div className="text-right">
              {attendance.is_punctual ? (
                <div className="flex flex-col items-end">
                  <span className="text-green-600 font-bold text-lg">
                    +{attendance.xp_earned} XP
                  </span>
                  <span className="text-xs text-green-600 bg-green-50 px-2 py-1 rounded">
                    ✓ Puntual
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-end">
                  <span className="text-yellow-600 font-bold text-lg">0 XP</span>
                  <span className="text-xs text-yellow-600 bg-yellow-50 px-2 py-1 rounded">
                    ⏰ Tarde
                  </span>
                </div>
              )}
            </div>
            {attendance.last_adjustment_reason && (
              <p className="max-w-sm text-right text-xs text-gray-500">
                Último ajuste: {attendance.last_adjustment_reason}
              </p>
            )}
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => {
                  setAttendanceAdjustment({ attendance, action: 'void' });
                  setAttendanceAdjustmentReason('');
                  setAttendanceAdjustmentError('');
                }}
                className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
              >
                <XCircle className="w-3.5 h-3.5" />
                {selectedSessionStatus === 'active'
                  ? 'Anular y permitir reescaneo'
                  : 'Anular asistencia'}
              </button>
              {(!attendance.is_punctual || attendance.xp_earned < 5) && (
                <button
                  type="button"
                  onClick={() => {
                    setAttendanceAdjustment({ attendance, action: 'correct_punctuality' });
                    setAttendanceAdjustmentReason('');
                    setAttendanceAdjustmentError('');
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-200 px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Corregir a puntual (+{Math.max(0, 5 - attendance.xp_earned)} XP)
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate(-1)}
            className="p-2 hover:bg-gray-100 rounded-lg"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="text-3xl font-bold">Gestión de Sesiones QR</h1>
        </div>
        <button
          onClick={() => {
          setShowCreateModal(true);
          setSelectedStageId('');
          setQrCodeImage('');
        }}
          className="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 flex items-center gap-2"
        >
          <QrCode className="w-5 h-5" />
          Nueva Sesión
        </button>
      </div>

      {/* Create Session Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg max-w-md w-full max-h-[90vh] flex flex-col">
            <div className="px-6 pt-6 pb-4 border-b border-gray-200 shrink-0">
              <h2 className="text-2xl font-bold">Crear Nueva Sesión</h2>
            </div>
            
            {!qrCodeImage ? (
              <form onSubmit={handleCreateSession} className="flex flex-col flex-1 min-h-0">
                <div className="overflow-y-auto flex-1 px-6 py-4">
                <div className="space-y-4">
                  {/* 🆕 Etapa (opcional) */}
                  {stages.length > 0 && (
                    <div>
                      <label className="block text-sm font-medium mb-1">
                        <span className="flex items-center gap-1"><CalendarRange className="w-4 h-4" /> Etapa (opcional)</span>
                      </label>
                      <select
                        value={selectedStageId}
                        onChange={(e) => setSelectedStageId(e.target.value)}
                        className="w-full border rounded-lg px-3 py-2"
                      >
                        <option value="">Sin etapa</option>
                        {stages.map(s => (
                          <option key={s.id} value={s.id}>
                            {s.status === 'active' ? '🟢' : s.status === 'upcoming' ? '🔵' : '📦'} {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium mb-1">Número de Sesión</label>
                    <input
                      type="number"
                      value={sessionNumber}
                      onChange={(e) => setSessionNumber(Number(e.target.value))}
                      className="w-full border rounded-lg px-3 py-2"
                      required
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium mb-1">Título</label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Ej: Clase 1: Introducción"
                      className="w-full border rounded-lg px-3 py-2"
                      required
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium mb-1">Descripción (opcional)</label>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Descripción de la sesión..."
                      className="w-full border rounded-lg px-3 py-2"
                      rows={3}
                    />
                  </div>
                  
                  {/* 🆕 Nuevos campos de fecha/hora */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-1">📅 Fecha de Clase</label>
                      <input
                        type="date"
                        value={sessionDate}
                        onChange={(e) => setSessionDate(e.target.value)}
                        className="w-full border rounded-lg px-3 py-2"
                        required
                      />
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium mb-1">⏰ Hora de Inicio</label>
                      <input
                        type="time"
                        value={sessionTime}
                        onChange={(e) => setSessionTime(e.target.value)}
                        step="60"
                        className="w-full border rounded-lg px-3 py-2"
                        required
                      />
                    </div>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium mb-1">
                      ⏱️ Tolerancia Adicional (minutos)
                    </label>
                    <select
                      value={qrValidDuration}
                      onChange={(e) => setQrValidDuration(Number(e.target.value))}
                      className="w-full border rounded-lg px-3 py-2"
                      required
                    >
                      <option value={0}>0 minutos (sin tolerancia)</option>
                      <option value={5}>5 minutos</option>
                      <option value={10}>10 minutos</option>
                      <option value={15}>15 minutos</option>
                      <option value={20}>20 minutos</option>
                      <option value={30}>30 minutos</option>
                    </select>
                    {sessionDate && sessionTime && (
                      <p className="text-xs text-blue-600 mt-1">
                        💡 Inicio de clase: {new Date(`${sessionDate}T${sessionTime}`).toLocaleTimeString('es-BO', { 
                          hour: '2-digit', 
                          minute: '2-digit',
                          timeZone: 'America/La_Paz'
                        })} {qrValidDuration > 0 ? `| XP de puntualidad hasta: ${
                          new Date(new Date(`${sessionDate}T${sessionTime}`).getTime() + qrValidDuration * 60000)
                            .toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit', timeZone: 'America/La_Paz' })
                        }` : '| Sin tolerancia (deadline: inicio de clase)'}
                      </p>
                    )}
                    <p className="text-xs text-gray-500 mt-1">
                      {qrValidDuration > 0 
                        ? `Los estudiantes tienen ${qrValidDuration} minutos adicionales después del inicio para obtener XP de puntualidad`
                        : 'Los estudiantes deben escanear exactamente antes o al inicio de la clase para obtener XP'}
                    </p>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium mb-1">
                      ⏳ Duración de la Sesión (minutos)
                    </label>
                    <select
                      value={sessionDuration}
                      onChange={(e) => setSessionDuration(Number(e.target.value))}
                      className="w-full border rounded-lg px-3 py-2"
                      required
                    >
                      <option value={30}>30 minutos</option>
                      <option value={45}>45 minutos</option>
                      <option value={60}>60 minutos (1 hora)</option>
                      <option value={90}>90 minutos (1.5 horas)</option>
                      <option value={120}>120 minutos (2 horas)</option>
                      <option value={180}>180 minutos (3 horas)</option>
                    </select>
                    <p className="text-xs text-blue-600 mt-1">
                      ⏱️ La sesión se finalizará automáticamente pasados estos minutos.
                    </p>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium mb-1">
                      Total de Estudiantes Inscritos
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        value={totalStudents}
                        onChange={(e) => setTotalStudents(Number(e.target.value))}
                        className="w-full border rounded-lg px-3 py-2 bg-gray-50"
                        required
                        disabled={loadingStudentCount}
                      />
                      {loadingStudentCount && (
                        <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                          <div className="animate-spin rounded-full h-4 w-4 border-2 border-blue-500 border-t-transparent"></div>
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      Cantidad cargada automáticamente desde las inscripciones del curso
                    </p>
                  </div>
                </div>
                </div>{/* end scrollable */}

                <div className="flex gap-2 px-6 py-4 border-t border-gray-200 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
                  >
                    Crear Sesión
                  </button>
                </div>
              </form>
            ) : (
              <div className="text-center p-6 overflow-y-auto">
                <p className="text-green-600 font-semibold mb-1">¡Sesión activa! Los estudiantes ya pueden escanear.</p>
                <p className="text-sm text-gray-500 mb-4">Se finalizará automáticamente en {sessionDuration} minutos.</p>

                {/* Código corto destacado */}
                {createdSession?.session_code && (
                  <div className="mb-4 bg-yellow-50 border-2 border-yellow-400 rounded-xl p-4">
                    <p className="text-xs text-yellow-700 font-medium mb-1">📲 Código para ingreso manual</p>
                    <p className="text-5xl font-extrabold tracking-[0.3em] text-yellow-700">
                      {createdSession.session_code}
                    </p>
                    <p className="text-xs text-yellow-600 mt-2">
                      Dictá este código a estudiantes que no puedan escanear el QR
                    </p>
                  </div>
                )}

                <div className="bg-white p-4 rounded-lg border-2 border-gray-200 mb-4">
                  <img src={qrCodeImage} alt="QR Code" className="mx-auto w-full max-w-sm" />
                </div>
                
            
                
                <p className="text-sm text-gray-600 mb-4">
                  Guarda este código QR. Los estudiantes lo escanearán cuando inicies la sesión.
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      // Descargar QR
                      const link = document.createElement('a');
                      link.href = qrCodeImage;
                      link.download = `qr-session-${Date.now()}.png`;
                      link.click();
                    }}
                    className="flex-1 px-4 py-2 border border-blue-500 text-blue-500 rounded-lg hover:bg-blue-50"
                  >
                    Descargar QR
                  </button>
                  <button
                    onClick={() => {
                      setShowCreateModal(false);
                      setQrCodeImage('');
                      setCreatedSession(null);
                      setSelectedStageId('');
                    }}
                    className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Regenerated QR Modal */}
      {showQRModal && regeneratedQR && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <h2 className="text-2xl font-bold mb-4 text-center">Código QR Regenerado</h2>
            <div className="text-center">
              <p className="text-green-600 font-semibold mb-4">¡QR regenerado exitosamente!</p>
              <div className="bg-white p-4 rounded-lg border-2 border-gray-200 mb-4">
                <img src={regeneratedQR} alt="QR Code Regenerado" className="mx-auto w-full max-w-sm" />
              </div>
              <p className="text-sm text-gray-600 mb-4">
                Este es el nuevo código QR para la sesión. Los estudiantes deberán escanear este código actualizado.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    // Descargar QR
                    const link = document.createElement('a');
                    link.href = regeneratedQR;
                    link.download = `qr-session-${Date.now()}.png`;
                    link.click();
                  }}
                  className="flex-1 px-4 py-2 border border-blue-500 text-blue-500 rounded-lg hover:bg-blue-50"
                >
                  Descargar QR
                </button>
                <button
                  onClick={() => {
                    setShowQRModal(false);
                    setRegeneratedQR('');
                  }}
                  className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Session Modal */}
      {showEditModal && editingSession && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full max-h-[90vh] flex flex-col">
            <div className="px-6 pt-6 pb-4 border-b border-gray-200 shrink-0">
              <h2 className="text-xl font-bold">Editar Sesión</h2>
              <p className="text-sm text-gray-500 mt-1">Modifica los campos que necesites</p>
            </div>

            <form onSubmit={handleSaveEdit} className="flex flex-col flex-1 min-h-0">
              <div className="overflow-y-auto flex-1 px-6 py-4 space-y-4">
                {/* Etapa */}
                {stages.length > 0 && (
                  <div>
                    <label className="block text-sm font-medium mb-1">
                      <span className="flex items-center gap-1"><CalendarRange className="w-4 h-4" /> Etapa</span>
                    </label>
                    <select
                      value={editStageId}
                      onChange={(e) => setEditStageId(e.target.value)}
                      className="w-full border rounded-lg px-3 py-2"
                    >
                      <option value="">Sin etapa</option>
                      {stages.map(s => (
                        <option key={s.id} value={s.id}>
                          {s.status === 'active' ? '🟢' : s.status === 'upcoming' ? '🔵' : '📦'} {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Número de sesión */}
                <div>
                  <label className="block text-sm font-medium mb-1">Número de Sesión</label>
                  <input
                    type="number"
                    value={editSessionNumber}
                    onChange={(e) => setEditSessionNumber(Number(e.target.value))}
                    className="w-full border rounded-lg px-3 py-2"
                    required
                  />
                </div>

                {/* Título */}
                <div>
                  <label className="block text-sm font-medium mb-1">Título</label>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2"
                    required
                  />
                </div>

                {/* Descripción */}
                <div>
                  <label className="block text-sm font-medium mb-1">Descripción (opcional)</label>
                  <textarea
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2"
                    rows={3}
                  />
                </div>

                {/* Tolerancia puntualidad */}
                <div>
                  <label className="block text-sm font-medium mb-1">⏱️ Tolerancia Adicional (minutos)</label>
                  <select
                    value={editQrValidDuration}
                    onChange={(e) => setEditQrValidDuration(Number(e.target.value))}
                    className="w-full border rounded-lg px-3 py-2"
                  >
                    <option value={0}>0 minutos (sin tolerancia)</option>
                    <option value={5}>5 minutos</option>
                    <option value={10}>10 minutos</option>
                    <option value={15}>15 minutos</option>
                    <option value={20}>20 minutos</option>
                    <option value={30}>30 minutos</option>
                  </select>
                </div>

                {/* Duración sesión */}
                <div>
                  <label className="block text-sm font-medium mb-1">⏳ Duración de la Sesión</label>
                  <select
                    value={editSessionDuration}
                    onChange={(e) => setEditSessionDuration(Number(e.target.value))}
                    className="w-full border rounded-lg px-3 py-2"
                  >
                    <option value={30}>30 minutos</option>
                    <option value={45}>45 minutos</option>
                    <option value={60}>60 minutos (1 hora)</option>
                    <option value={90}>90 minutos (1.5 horas)</option>
                    <option value={120}>120 minutos (2 horas)</option>
                    <option value={180}>180 minutos (3 horas)</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-2 px-6 py-4 border-t border-gray-200 shrink-0">
                <button
                  type="button"
                  onClick={() => { setShowEditModal(false); setEditingSession(null); }}
                  className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {savingEdit && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  Guardar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stage filter */}
      {stages.length > 0 && (
        <div className="flex items-center gap-3 mb-4">
          <CalendarRange className="w-5 h-5 text-gray-500 shrink-0" />
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Todas las etapas</option>
            <option value="none">Sin etapa</option>
            {stages.map(s => (
              <option key={s.id} value={s.id}>
                {s.status === 'active' ? '🟢' : s.status === 'upcoming' ? '🔵' : '📦'} {s.name}
              </option>
            ))}
          </select>
          {stageFilter !== 'all' && (
            <button onClick={() => setStageFilter('all')} className="text-sm text-blue-600 hover:underline">Limpiar</button>
          )}
        </div>
      )}

      {/* Sessions List */}
      <div className="grid gap-4">
        {sessions
          .filter(s => {
            if (stageFilter === 'all') return true;
            if (stageFilter === 'none') return !s.stage_id;
            return s.stage_id === stageFilter;
          })
          .map((session) => (
          <div key={session.id} className="bg-white rounded-lg shadow p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <h3 className="text-xl font-bold">{session.title}</h3>
                  {getStatusBadge(session.status)}
                  {session.stage_id && stages.find(s => s.id === session.stage_id) && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-green-100 text-green-700 rounded-full border border-green-200">
                      <CalendarRange className="w-3 h-3" />
                      {stages.find(s => s.id === session.stage_id)!.name}
                    </span>
                  )}
                </div>
                {session.description && (
                  <p className="text-gray-600 text-sm">{session.description}</p>
                )}
                
                {/* 📅 Fecha y hora programada */}
                {session.scheduled_start_time && (
                  <div className="mt-2 p-2 bg-blue-50 rounded text-sm">
                    <p className="font-semibold text-blue-900">
                      📅 Fecha programada: {session.scheduled_start_time.toDate().toLocaleDateString('es-BO', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                      })}
                    </p>
                    <p className="text-blue-800">
                      ⏰ Hora de inicio: {session.scheduled_start_time.toDate().toLocaleTimeString('es-BO', {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </p>
                    {session.punctuality_deadline && (
                      <p className="text-blue-700">
                        ⏱️ Deadline puntualidad: {session.punctuality_deadline.toDate().toLocaleTimeString('es-BO', {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    )}
                  </div>
                )}
                
                {session.status === 'active' && session.session_code && (
                  <div className="mt-2 inline-flex items-center gap-2 bg-yellow-50 border border-yellow-300 rounded-lg px-3 py-1.5">
                    <span className="text-xs text-yellow-700 font-medium">📲 Código manual:</span>
                    <span className="text-xl font-extrabold tracking-widest text-yellow-800">{session.session_code}</span>
                  </div>
                )}

                <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
                  <span className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    QR válido: {session.qr_valid_duration} min
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="w-4 h-4" />
                    {session.punctual_count + session.late_count}/{session.total_students}
                  </span>
                  {session.status === 'active' && session.started_at && session.session_duration && (() => {
                    const endAt = session.started_at.toDate().getTime() + session.session_duration * 60000;
                    const minsLeft = Math.max(0, Math.ceil((endAt - Date.now()) / 60000));
                    return (
                      <span className={`flex items-center gap-1 font-medium ${minsLeft <= 5 ? 'text-red-500' : 'text-orange-500'}`}>
                        ⏳ Finaliza en {minsLeft} min
                      </span>
                    );
                  })()}
                </div>
              </div>
              
              <div className="flex gap-2">
                {session.status === 'scheduled' && (
                  <button
                    onClick={() => handleStartSession(session.id)}
                    className="bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 flex items-center gap-2"
                  >
                    <PlayCircle className="w-4 h-4" />
                    Iniciar
                  </button>
                )}
                
                {session.status === 'active' && (
                  <>
                    <button
                      onClick={() => handleRegenerateQR(session.id)}
                      className="bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600 flex items-center gap-2"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Nuevo QR
                    </button>
                    <button
                      onClick={() => handleEndSession(session.id)}
                      className="bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600 flex items-center gap-2"
                    >
                      <StopCircle className="w-4 h-4" />
                      Finalizar
                    </button>
                  </>
                )}
                
                <button
                  onClick={() => handleViewAttendances(session)}
                  className="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600"
                >
                  Ver Asistencias
                </button>

                {/* Edit button — always available */}
                <button
                  onClick={() => handleOpenEdit(session)}
                  className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg border border-gray-200"
                  title="Editar sesión"
                >
                  <Pencil className="w-4 h-4" />
                </button>

                {/* Delete — disabled while session is active */}
                <button
                  onClick={() => handleDeleteSession(session)}
                  disabled={session.status === 'active' || deletingId === session.id}
                  className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg border border-gray-200 disabled:opacity-40 disabled:cursor-not-allowed"
                  title={session.status === 'active' ? 'No se puede eliminar una sesión activa' : 'Eliminar sesión'}
                >
                  {deletingId === session.id
                    ? <div className="w-4 h-4 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
                    : <Trash2 className="w-4 h-4" />
                  }
                </button>
              </div>
            </div>

            {/* Attendance Stats */}
            <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t">
              <div className="text-center">
                <p className="text-2xl font-bold text-green-600">{session.punctual_count}</p>
                <p className="text-sm text-gray-600">Puntuales</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-yellow-600">{session.late_count}</p>
                <p className="text-sm text-gray-600">Tarde</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-red-600">{session.absent_count}</p>
                <p className="text-sm text-gray-600">Ausentes</p>
              </div>
            </div>
          </div>
        ))}

        {sessions.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            <QrCode className="w-16 h-16 mx-auto mb-4 opacity-50" />
            <p>No hay sesiones creadas todavía.</p>
            <p className="text-sm">Crea tu primera sesión para comenzar.</p>
          </div>
        )}
        {sessions.length > 0 && stageFilter !== 'all' && !sessions.some(s => stageFilter === 'none' ? !s.stage_id : s.stage_id === stageFilter) && (
          <div className="text-center py-12 text-gray-400">
            <CalendarRange className="w-12 h-12 mx-auto mb-3 opacity-40" />
            <p>No hay sesiones para esta etapa.</p>
            <button onClick={() => setStageFilter('all')} className="text-sm text-blue-500 hover:underline mt-1">Ver todas</button>
          </div>
        )}
      </div>

      {/* Attendance Detail Modal */}
      {selectedSession && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <h2 className="text-2xl font-bold mb-4">
              Asistencias: {selectedSession.session.title}
            </h2>
            {attendanceNotice && (
              <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800" role="status">
                {attendanceNotice}
              </p>
            )}
            
            <div className="space-y-2">
              {selectedSession.attendances
                .filter(attendance => attendance.status !== 'voided')
                .map(attendance => renderAttendanceRow(attendance))}

              {selectedSession.attendances.filter(
                attendance => attendance.status !== 'voided'
              ).length === 0 && (
                <p className="text-center text-gray-500 py-8">
                  No hay asistencias activas registradas
                </p>
              )}

              {selectedSession.attendances.some(
                attendance => attendance.status === 'voided'
              ) && (
                <details className="mt-4 rounded-lg border border-gray-200 bg-white p-3">
                  <summary className="cursor-pointer font-semibold text-gray-700">
                    Registros anulados ({selectedSession.attendances.filter(
                      attendance => attendance.status === 'voided'
                    ).length})
                  </summary>
                  <div className="mt-3 space-y-2">
                    {selectedSession.attendances
                      .filter(attendance => attendance.status === 'voided')
                      .map(attendance => renderAttendanceRow(attendance, true))}
                  </div>
                </details>
              )}
            </div>

            <button
              onClick={() => setSelectedSession(null)}
              className="w-full mt-6 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {attendanceAdjustment && selectedSession && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleAttendanceAdjustment}
            className="w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl"
          >
            <h2 className="text-xl font-bold text-gray-900">
              {attendanceAdjustment.action === 'void'
                ? 'Anular registro de asistencia'
                : 'Corregir puntualidad'}
            </h2>
            <p className="mt-2 text-sm text-gray-600">
              {attendanceAdjustment.action === 'void'
                ? selectedSessionStatus === 'active'
                  ? `Se retirará a ${attendanceAdjustment.attendance.student_name} de la asistencia y los contadores. Podrá volver a escanear mientras esta sesión siga activa.`
                  : `Se retirará a ${attendanceAdjustment.attendance.student_name} de la asistencia y los contadores. La sesión ya no admite nuevos escaneos.`
                : `Se conservará la hora del registro y se acreditarán los 5 XP de puntualidad a ${attendanceAdjustment.attendance.student_name}.`}
            </p>
            <label className="mt-5 block text-sm font-medium text-gray-700" htmlFor="attendance-adjustment-reason">
              Motivo (obligatorio)
            </label>
            <textarea
              id="attendance-adjustment-reason"
              value={attendanceAdjustmentReason}
              onChange={event => setAttendanceAdjustmentReason(event.target.value)}
              minLength={3}
              maxLength={500}
              required
              rows={3}
              className="mt-1 w-full rounded-lg border border-gray-300 p-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
              placeholder="Ej.: El estudiante no estaba en clase / no se acreditó la puntualidad"
            />
            <p className="mt-1 text-right text-xs text-gray-400">
              {attendanceAdjustmentReason.length}/500
            </p>
            {attendanceAdjustmentError && (
              <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
                {attendanceAdjustmentError}
              </p>
            )}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setAttendanceAdjustment(null)}
                disabled={savingAttendanceAdjustment}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingAttendanceAdjustment || attendanceAdjustmentReason.trim().length < 3}
                className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${
                  attendanceAdjustment.action === 'void'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {savingAttendanceAdjustment
                  ? 'Guardando…'
                  : attendanceAdjustment.action === 'void'
                    ? 'Confirmar anulación'
                    : 'Confirmar corrección'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

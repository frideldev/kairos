import type { FormEvent } from 'react';
import { CalendarRange } from 'lucide-react';
import type { ClassSession } from '../../../types/class-session.types';
import type { StageWithMissions } from '../../../types/stage.types';

interface CreateSessionModalProps {
  stages: StageWithMissions[];
  selectedStageId: string;
  setSelectedStageId: (id: string) => void;
  sessionNumber: number;
  setSessionNumber: (n: number) => void;
  title: string;
  setTitle: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  sessionDate: string;
  setSessionDate: (v: string) => void;
  sessionTime: string;
  setSessionTime: (v: string) => void;
  qrValidDuration: number;
  setQrValidDuration: (n: number) => void;
  sessionDuration: number;
  setSessionDuration: (n: number) => void;
  totalStudents: number;
  setTotalStudents: (n: number) => void;
  loadingStudentCount: boolean;
  qrCodeImage: string;
  createdSession: ClassSession | null;
  onSubmit: (e: FormEvent) => void;
  onCancel: () => void;
  onCloseCreated: () => void;
}

export function CreateSessionModal({
  stages,
  selectedStageId,
  setSelectedStageId,
  sessionNumber,
  setSessionNumber,
  title,
  setTitle,
  description,
  setDescription,
  sessionDate,
  setSessionDate,
  sessionTime,
  setSessionTime,
  qrValidDuration,
  setQrValidDuration,
  sessionDuration,
  setSessionDuration,
  totalStudents,
  setTotalStudents,
  loadingStudentCount,
  qrCodeImage,
  createdSession,
  onSubmit,
  onCancel,
  onCloseCreated,
}: CreateSessionModalProps) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-md w-full max-h-[90vh] flex flex-col">
        <div className="px-6 pt-6 pb-4 border-b border-gray-200 shrink-0">
          <h2 className="text-2xl font-bold">Crear Nueva Sesión</h2>
        </div>

        {!qrCodeImage ? (
          <form onSubmit={onSubmit} className="flex flex-col flex-1 min-h-0">
            <div className="overflow-y-auto flex-1 px-6 py-4">
              <div className="space-y-4">
                {stages.length > 0 && (
                  <div>
                    <label className="block text-sm font-medium mb-1">
                      <span className="flex items-center gap-1">
                        <CalendarRange className="w-4 h-4" /> Etapa (opcional)
                      </span>
                    </label>
                    <select
                      value={selectedStageId}
                      onChange={(e) => setSelectedStageId(e.target.value)}
                      className="w-full border rounded-lg px-3 py-2"
                    >
                      <option value="">Sin etapa</option>
                      {stages.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.status === 'active' ? '🟢' : s.status === 'upcoming' ? '🔵' : '📦'}{' '}
                          {s.name}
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
                      💡 Inicio de clase:{' '}
                      {new Date(`${sessionDate}T${sessionTime}`).toLocaleTimeString('es-BO', {
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZone: 'America/La_Paz',
                      })}{' '}
                      {qrValidDuration > 0
                        ? `| XP de puntualidad hasta: ${new Date(
                            new Date(`${sessionDate}T${sessionTime}`).getTime() +
                              qrValidDuration * 60000
                          ).toLocaleTimeString('es-BO', {
                            hour: '2-digit',
                            minute: '2-digit',
                            timeZone: 'America/La_Paz',
                          })}`
                        : '| Sin tolerancia (deadline: inicio de clase)'}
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
                        <div className="animate-spin rounded-full h-4 w-4 border-2 border-blue-500 border-t-transparent" />
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Cantidad cargada automáticamente desde las inscripciones del curso
                  </p>
                </div>
              </div>
            </div>

            <div className="flex gap-2 px-6 py-4 border-t border-gray-200 shrink-0">
              <button
                type="button"
                onClick={onCancel}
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
            <p className="text-green-600 font-semibold mb-1">
              ¡Sesión activa! Los estudiantes ya pueden escanear.
            </p>
            <p className="text-sm text-gray-500 mb-4">
              Se finalizará automáticamente en {sessionDuration} minutos.
            </p>

            {createdSession?.session_code && (
              <div className="mb-4 bg-yellow-50 border-2 border-yellow-400 rounded-xl p-4">
                <p className="text-xs text-yellow-700 font-medium mb-1">
                  📲 Código para ingreso manual
                </p>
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
                onClick={onCloseCreated}
                className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

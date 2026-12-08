import type { FormEvent, ReactNode } from 'react';
import type { AttendanceWithStudent, ClassSession } from '../../../types/class-session.types';

interface RegeneratedQrModalProps {
  regeneratedQR: string;
  onClose: () => void;
}

export function RegeneratedQrModal({ regeneratedQR, onClose }: RegeneratedQrModalProps) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 max-w-md w-full">
        <h2 className="text-2xl font-bold mb-4 text-center">Código QR Regenerado</h2>
        <div className="text-center">
          <p className="text-green-600 font-semibold mb-4">¡QR regenerado exitosamente!</p>
          <div className="bg-white p-4 rounded-lg border-2 border-gray-200 mb-4">
            <img src={regeneratedQR} alt="QR Code Regenerado" className="mx-auto w-full max-w-sm" />
          </div>
          <p className="text-sm text-gray-600 mb-4">
            Este es el nuevo código QR para la sesión. Los estudiantes deberán escanear este código
            actualizado.
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => {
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
              onClick={onClose}
              className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface AttendanceDetailModalProps {
  session: ClassSession;
  attendances: AttendanceWithStudent[];
  attendanceNotice: string | null;
  renderAttendanceRow: (attendance: AttendanceWithStudent, voided?: boolean) => ReactNode;
  onClose: () => void;
}

export function AttendanceDetailModal({
  session,
  attendances,
  attendanceNotice,
  renderAttendanceRow,
  onClose,
}: AttendanceDetailModalProps) {
  const activeAttendances = attendances.filter((a) => a.status !== 'voided');
  const voidedAttendances = attendances.filter((a) => a.status === 'voided');

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[80vh] overflow-y-auto">
        <h2 className="text-2xl font-bold mb-4">Asistencias: {session.title}</h2>
        {attendanceNotice && (
          <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800" role="status">
            {attendanceNotice}
          </p>
        )}

        <div className="space-y-2">
          {activeAttendances.map((attendance) => renderAttendanceRow(attendance))}

          {activeAttendances.length === 0 && (
            <p className="text-center text-gray-500 py-8">
              No hay asistencias activas registradas
            </p>
          )}

          {voidedAttendances.length > 0 && (
            <details className="mt-4 rounded-lg border border-gray-200 bg-white p-3">
              <summary className="cursor-pointer font-semibold text-gray-700">
                Registros anulados ({voidedAttendances.length})
              </summary>
              <div className="mt-3 space-y-2">
                {voidedAttendances.map((attendance) => renderAttendanceRow(attendance, true))}
              </div>
            </details>
          )}
        </div>

        <button
          onClick={onClose}
          className="w-full mt-6 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
        >
          Cerrar
        </button>
      </div>
    </div>
  );
}

interface AttendanceAdjustmentModalProps {
  action: 'void' | 'correct_punctuality';
  studentName: string;
  selectedSessionStatus?: ClassSession['status'];
  reason: string;
  setReason: (v: string) => void;
  error: string | null;
  saving: boolean;
  onSubmit: (e: FormEvent) => void;
  onCancel: () => void;
}

export function AttendanceAdjustmentModal({
  action,
  studentName,
  selectedSessionStatus,
  reason,
  setReason,
  error,
  saving,
  onSubmit,
  onCancel,
}: AttendanceAdjustmentModalProps) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl"
      >
        <h2 className="text-xl font-bold text-gray-900">
          {action === 'void' ? 'Anular registro de asistencia' : 'Corregir puntualidad'}
        </h2>
        <p className="mt-2 text-sm text-gray-600">
          {action === 'void'
            ? selectedSessionStatus === 'active'
              ? `Se retirará a ${studentName} de la asistencia y los contadores. Podrá volver a escanear mientras esta sesión siga activa.`
              : `Se retirará a ${studentName} de la asistencia y los contadores. La sesión ya no admite nuevos escaneos.`
            : `Se conservará la hora del registro y se acreditarán los 5 XP de puntualidad a ${studentName}.`}
        </p>
        <label
          className="mt-5 block text-sm font-medium text-gray-700"
          htmlFor="attendance-adjustment-reason"
        >
          Motivo (obligatorio)
        </label>
        <textarea
          id="attendance-adjustment-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          minLength={3}
          maxLength={500}
          required
          rows={3}
          className="mt-1 w-full rounded-lg border border-gray-300 p-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
          placeholder="Ej.: El estudiante no estaba en clase / no se acreditó la puntualidad"
        />
        <p className="mt-1 text-right text-xs text-gray-400">{reason.length}/500</p>
        {error && (
          <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving || reason.trim().length < 3}
            className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${
              action === 'void'
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            {saving
              ? 'Guardando…'
              : action === 'void'
              ? 'Confirmar anulación'
              : 'Confirmar corrección'}
          </button>
        </div>
      </form>
    </div>
  );
}

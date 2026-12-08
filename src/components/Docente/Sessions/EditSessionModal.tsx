import type { FormEvent } from 'react';
import { CalendarRange } from 'lucide-react';
import type { StageWithMissions } from '../../../types/stage.types';

interface EditSessionModalProps {
  stages: StageWithMissions[];
  editStageId: string;
  setEditStageId: (id: string) => void;
  editSessionNumber: number;
  setEditSessionNumber: (n: number) => void;
  editTitle: string;
  setEditTitle: (v: string) => void;
  editDescription: string;
  setEditDescription: (v: string) => void;
  editQrValidDuration: number;
  setEditQrValidDuration: (n: number) => void;
  editSessionDuration: number;
  setEditSessionDuration: (n: number) => void;
  savingEdit: boolean;
  onSubmit: (e: FormEvent) => void;
  onClose: () => void;
}

export function EditSessionModal({
  stages,
  editStageId,
  setEditStageId,
  editSessionNumber,
  setEditSessionNumber,
  editTitle,
  setEditTitle,
  editDescription,
  setEditDescription,
  editQrValidDuration,
  setEditQrValidDuration,
  editSessionDuration,
  setEditSessionDuration,
  savingEdit,
  onSubmit,
  onClose,
}: EditSessionModalProps) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-md w-full max-h-[90vh] flex flex-col">
        <div className="px-6 pt-6 pb-4 border-b border-gray-200 shrink-0">
          <h2 className="text-xl font-bold">Editar Sesión</h2>
          <p className="text-sm text-gray-500 mt-1">Modifica los campos que necesites</p>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="overflow-y-auto flex-1 px-6 py-4 space-y-4">
            {stages.length > 0 && (
              <div>
                <label className="block text-sm font-medium mb-1">
                  <span className="flex items-center gap-1">
                    <CalendarRange className="w-4 h-4" /> Etapa
                  </span>
                </label>
                <select
                  value={editStageId}
                  onChange={(e) => setEditStageId(e.target.value)}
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
                value={editSessionNumber}
                onChange={(e) => setEditSessionNumber(Number(e.target.value))}
                className="w-full border rounded-lg px-3 py-2"
                required
              />
            </div>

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

            <div>
              <label className="block text-sm font-medium mb-1">Descripción (opcional)</label>
              <textarea
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full border rounded-lg px-3 py-2"
                rows={3}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                ⏱️ Tolerancia Adicional (minutos)
              </label>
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
              onClick={onClose}
              className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {savingEdit && (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              )}
              Guardar Cambios
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

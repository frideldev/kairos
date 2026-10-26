import { useState, useEffect } from 'react';
import { X, Save, CalendarRange, AlertTriangle, Info } from 'lucide-react';
import { stageService } from '../../services/stage.service';
import type { Stage, CreateStageData, UpdateStageData } from '../../types/stage.types';

interface StageFormProps {
  courseId: string;
  worldId: string;
  /** Si se pasa, entra en modo edición */
  stage?: Stage | null;
  /** Etapas ya existentes (para calcular order y detectar solapamientos) */
  existingStages?: Stage[];
  onClose: () => void;
  onSaved: () => void;
}

function toInputDatetime(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function StageForm({
  courseId,
  worldId,
  stage,
  existingStages = [],
  onClose,
  onSaved
}: StageFormProps) {
  const isEditing = !!stage;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [overlapWarning, setOverlapWarning] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Computed duration in days
  const durationDays = startDate && endDate
    ? Math.ceil((new Date(endDate).getTime() - new Date(startDate).getTime()) / 86400000)
    : null;

  // Poblar campos al editar
  useEffect(() => {
    if (stage) {
      setName(stage.name);
      setDescription(stage.description ?? '');
      setStartDate(toInputDatetime(stage.start_date.toDate()));
      setEndDate(toInputDatetime(stage.end_date.toDate()));
    }
  }, [stage]);

  // Detectar solapamiento en tiempo real
  useEffect(() => {
    if (!startDate || !endDate) { setOverlapWarning(null); return; }

    const start = new Date(startDate).getTime();
    const end = new Date(endDate).getTime();
    if (start >= end) { setOverlapWarning(null); return; }

    const mock = {
      id: stage?.id ?? '__new__',
      start_date: { toDate: () => new Date(startDate) },
      end_date:   { toDate: () => new Date(endDate) }
    } as Stage;

    const others = existingStages.filter(s => s.id !== mock.id);
    const clashing = others.filter(s => stageService.hasOverlap(mock, s));

    if (clashing.length > 0) {
      setOverlapWarning(`Se solapa con: ${clashing.map(s => `"${s.name}"`).join(', ')}`);
    } else {
      setOverlapWarning(null);
    }
  }, [startDate, endDate, existingStages, stage?.id]);

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (!name.trim())   errors.name = 'El nombre es obligatorio.';
    if (!startDate)     errors.startDate = 'La fecha de inicio es obligatoria.';
    if (!endDate)       errors.endDate = 'La fecha de fin es obligatoria.';
    if (startDate && endDate && new Date(startDate) >= new Date(endDate))
      errors.endDate = 'La fecha de fin debe ser posterior a la de inicio.';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    try {
      setSaving(true);

      if (isEditing && stage) {
        const data: UpdateStageData = {
          name: name.trim(),
          description: description.trim() || undefined,
          start_date: new Date(startDate),
          end_date:   new Date(endDate)
        };
        await stageService.update(stage.id, data);
      } else {
        const nextOrder = await stageService.getNextOrder(courseId);
        const data: CreateStageData = {
          course_id:   courseId,
          world_id:    worldId,
          name:        name.trim(),
          description: description.trim() || undefined,
          order:       nextOrder,
          start_date:  new Date(startDate),
          end_date:    new Date(endDate)
        };
        await stageService.create(data);
      }

      onSaved();
    } catch (err) {
      console.error('Error saving stage:', err);
      alert('Error al guardar la etapa. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    /* Backdrop */
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <CalendarRange className="w-5 h-5 text-primary-600" />
            <h2 className="text-lg font-semibold text-gray-900">
              {isEditing ? 'Editar Etapa' : 'Nueva Etapa'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Nombre */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Nombre de la Etapa <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={e => { setName(e.target.value); setFieldErrors(p => ({ ...p, name: '' })); }}
              placeholder='Ej: Sprint 1 – Fundamentos'
              className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent ${fieldErrors.name ? 'border-red-400 bg-red-50' : 'border-gray-300'}`}
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-red-600">{fieldErrors.name}</p>
            )}
          </div>

          {/* Descripción */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Descripción (opcional)
            </label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={2}
              placeholder='Describe el objetivo de esta etapa...'
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none"
            />
          </div>

          {/* Fechas */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Fecha de inicio <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={startDate}
                onChange={e => { setStartDate(e.target.value); setFieldErrors(p => ({ ...p, startDate: '' })); }}
                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent ${fieldErrors.startDate ? 'border-red-400 bg-red-50' : 'border-gray-300'}`}
              />
              {fieldErrors.startDate && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.startDate}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Fecha de fin <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={endDate}
                onChange={e => { setEndDate(e.target.value); setFieldErrors(p => ({ ...p, endDate: '' })); }}
                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent ${fieldErrors.endDate ? 'border-red-400 bg-red-50' : 'border-gray-300'}`}
              />
              {fieldErrors.endDate && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.endDate}</p>
              )}
            </div>
          </div>

          {/* Duration preview */}
          {durationDays !== null && durationDays > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 bg-blue-50 border border-blue-100 rounded-lg text-sm text-blue-700">
              <Info className="w-4 h-4 shrink-0 text-blue-500" />
              Duración: <strong>{durationDays} {durationDays === 1 ? 'día' : 'días'}</strong>
            </div>
          )}

          {/* Advertencia solapamiento */}
          {overlapWarning && (
            <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-500" />
              <span><strong>Advertencia:</strong> {overlapWarning}</span>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2 text-sm font-medium bg-primary-500 hover:bg-primary-600 text-white rounded-lg transition-colors disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Guardando…' : isEditing ? 'Guardar cambios' : 'Crear etapa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

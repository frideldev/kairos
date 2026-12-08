import { BookOpen, Save, X } from 'lucide-react';
import type { DailyMissionType } from '../../../types/daily-mission.types';
import type { Stage } from '../../../types/stage.types';
import type { User } from '../../../types/user.types';
import type { CourseValueSetting } from '../../../types/course-value.types';
import { TYPE_LABELS, type MissionFormState } from './bitacoraUtils';

interface MissionFormPanelProps {
  form: MissionFormState;
  stages: Stage[];
  students: User[];
  valueSettings: CourseValueSetting[];
  legacyValue?: { id: string; name: string };
  editing: boolean;
  submitting: boolean;
  onChange: (f: MissionFormState) => void;
  onSubmit: () => void;
  onClose: () => void;
}

export function MissionFormPanel({
  form,
  stages,
  students,
  valueSettings,
  legacyValue,
  editing,
  submitting,
  onChange,
  onSubmit,
  onClose,
}: MissionFormPanelProps) {
  const set = (patch: Partial<MissionFormState>) => onChange({ ...form, ...patch });

  const inputCls =
    'w-full px-3 py-2.5 text-sm border border-gray-200 dark:border-white/10 bg-white dark:bg-white/5 text-gray-900 dark:text-gray-100 rounded-xl placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 dark:focus:border-orange-500 transition-all';
  const selectCls =
    'w-full px-3 py-2.5 text-sm border border-gray-200 dark:border-white/10 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 dark:focus:border-orange-500 transition-all';
  const labelCls =
    'block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1.5';

  return (
    <div className="bg-white dark:bg-white/3 border border-gray-200 dark:border-white/10 rounded-2xl p-6 mb-5 shadow-sm">
      <div className="flex items-start gap-3 pb-5 mb-5 border-b border-gray-100 dark:border-white/10">
        <div className="p-2.5 bg-orange-100 dark:bg-orange-900/30 rounded-xl shrink-0">
          <BookOpen size={18} className="text-orange-600 dark:text-orange-400" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-gray-900 dark:text-white text-base">
            {editing ? 'Editar misión del día' : 'Nueva misión del día'}
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Completa los campos y publica la misión para tus estudiantes
          </p>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 hover:bg-gray-100 dark:hover:bg-white/5 rounded-lg transition-colors shrink-0"
        >
          <X size={16} className="text-gray-500 dark:text-gray-400" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <p className="text-[11px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-widest mb-3">
            Contenido
          </p>
        </div>

        <div className="col-span-2">
          <label className={labelCls}>
            Título <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={form.title}
            onChange={(e) => set({ title: e.target.value })}
            placeholder="Ej: ¿Qué aprendí hoy?"
            maxLength={120}
            className={inputCls}
          />
        </div>

        <div className="col-span-2">
          <label className={labelCls}>
            Pregunta / Instrucción <span className="text-red-500">*</span>
          </label>
          <textarea
            value={form.description}
            onChange={(e) => set({ description: e.target.value })}
            placeholder="Escribe la instrucción o pregunta principal para el estudiante..."
            rows={3}
            maxLength={600}
            className={`${inputCls} resize-none`}
          />
          <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1 text-right">
            {form.description.length}/600
          </p>
        </div>

        <div className="col-span-2">
          <label className={labelCls}>
            Instrucciones adicionales{' '}
            <span className="text-gray-400 dark:text-gray-500 normal-case font-normal">(opcional)</span>
          </label>
          <textarea
            value={form.instructions}
            onChange={(e) => set({ instructions: e.target.value })}
            placeholder="Contexto extra, recursos, ejemplos..."
            rows={2}
            maxLength={400}
            className={`${inputCls} resize-none`}
          />
        </div>

        <div className="col-span-2 mt-1">
          <p className="text-[11px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-widest mb-3">
            Tipo de respuesta
          </p>
        </div>

        <div>
          <label className={labelCls}>Tipo</label>
          <select
            value={form.type}
            onChange={(e) => set({ type: e.target.value as DailyMissionType })}
            className={selectCls}
          >
            {(Object.entries(TYPE_LABELS) as [DailyMissionType, { label: string }][]).map(
              ([v, { label }]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              )
            )}
          </select>
        </div>

        <div>
          <label className={labelCls}>Competencia / Valor</label>
          <select
            value={form.value_tag}
            onChange={(e) => set({ value_tag: e.target.value })}
            className={selectCls}
          >
            {valueSettings.map((setting) => (
              <option key={setting.value_id} value={setting.value_id}>
                {setting.name_snapshot}
              </option>
            ))}
            {legacyValue && (
              <option value={legacyValue.id}>{legacyValue.name} (histórico)</option>
            )}
          </select>
        </div>

        <div className="col-span-2">
          <label className={labelCls}>Destinatarios</label>
          <div className="space-y-2 rounded-xl border border-gray-200 dark:border-white/10 p-3">
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
              <input
                type="radio"
                name="daily-mission-audience"
                checked={form.audience_type === 'course'}
                onChange={() =>
                  set({
                    audience_type: 'course',
                    assigned_student_ids: [],
                  })
                }
                className="accent-orange-500"
              />
              Todo el curso
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
              <input
                type="radio"
                name="daily-mission-audience"
                checked={form.audience_type === 'selected'}
                onChange={() => set({ audience_type: 'selected' })}
                className="accent-orange-500"
              />
              Estudiantes seleccionados
            </label>
            {form.audience_type === 'selected' && (
              <div className="max-h-48 overflow-y-auto rounded-lg border border-gray-100 dark:border-white/10">
                {students.length === 0 ? (
                  <p className="p-3 text-xs text-gray-500">
                    No hay estudiantes matriculados disponibles.
                  </p>
                ) : (
                  students.map((student) => (
                    <label
                      key={student.id}
                      className="flex items-center gap-2 border-b border-gray-100 dark:border-white/5 px-3 py-2 text-sm last:border-0"
                    >
                      <input
                        type="checkbox"
                        checked={form.assigned_student_ids.includes(student.id)}
                        onChange={(event) =>
                          set({
                            assigned_student_ids: event.target.checked
                              ? [...new Set([...form.assigned_student_ids, student.id])]
                              : form.assigned_student_ids.filter((id) => id !== student.id),
                          })
                        }
                        className="accent-orange-500"
                      />
                      <span className="text-gray-800 dark:text-gray-200">{student.name}</span>
                    </label>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {form.type === 'reflection' && (
          <div>
            <label className={labelCls}>Mínimo de palabras</label>
            <input
              type="number"
              min={0}
              max={500}
              value={form.min_words}
              onChange={(e) => set({ min_words: e.target.value })}
              className={inputCls}
            />
          </div>
        )}

        {form.type === 'multiple_choice' && (
          <div className="col-span-2">
            <label className={labelCls}>Opciones (mínimo 2)</label>
            <div className="space-y-2">
              {form.options.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400 text-xs flex items-center justify-center font-bold shrink-0">
                    {['A', 'B', 'C', 'D'][idx]}
                  </span>
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) => {
                      const opts = [...form.options];
                      opts[idx] = e.target.value;
                      set({ options: opts });
                    }}
                    placeholder={`Opción ${['A', 'B', 'C', 'D'][idx]}`}
                    className={inputCls}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="col-span-2 mt-1">
          <p className="text-[11px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-widest mb-3">
            Configuración
          </p>
        </div>

        <div>
          <label className={labelCls}>Fecha disponible</label>
          <input
            type="date"
            value={form.day_date}
            onChange={(e) => set({ day_date: e.target.value })}
            className={inputCls}
          />
        </div>

        <div>
          <label className={labelCls}>Etapa del curso</label>
          <select
            value={form.stage_id}
            onChange={(e) => set({ stage_id: e.target.value })}
            className={selectCls}
          >
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.is_active ? ' ✓ activa' : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelCls}>
            XP base <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <input
              type="number"
              min={1}
              max={100}
              value={form.xp_reward}
              onChange={(e) => set({ xp_reward: e.target.value })}
              className={inputCls}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-orange-500 font-bold pointer-events-none">
              XP
            </span>
          </div>
        </div>

        <div>
          <label className={labelCls}>
            XP bono en clase{' '}
            <span className="text-gray-400 dark:text-gray-500 normal-case font-normal">(opcional)</span>
          </label>
          <div className="relative">
            <input
              type="number"
              min={0}
              max={50}
              value={form.xp_bonus_session}
              onChange={(e) => set({ xp_bonus_session: e.target.value })}
              placeholder="0"
              className={inputCls}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-orange-500 font-bold pointer-events-none">
              XP
            </span>
          </div>
        </div>

        <div className="col-span-2">
          <p className="text-[11px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-widest mb-3">
            Opciones
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                key: 'requires_approval',
                emoji: '🔍',
                label: 'Requiere aprobación manual',
                hint: 'El docente revisa antes de otorgar XP',
              },
              {
                key: 'allow_late_submission',
                emoji: '⏰',
                label: 'Entrega tardía',
                hint: 'Los estudiantes pueden responder fuera de la fecha',
              },
              {
                key: 'is_session_linked',
                emoji: '🔗',
                label: 'Solo en sesión',
                hint: 'Solo disponible mientras la clase está activa',
              },
            ].map(({ key, emoji, label, hint }) => {
              const checked = form[key as keyof MissionFormState] as boolean;
              return (
                <label
                  key={key}
                  className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                    checked
                      ? 'border-orange-300 dark:border-orange-700 bg-orange-50 dark:bg-orange-950/30'
                      : 'border-gray-200 dark:border-white/10 hover:border-gray-300 dark:hover:border-white/20'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      set({ [key]: e.target.checked } as Partial<MissionFormState>)
                    }
                    className="mt-0.5 w-4 h-4 rounded accent-orange-500 cursor-pointer shrink-0"
                  />
                  <div>
                    <p className="text-xs font-semibold text-gray-800 dark:text-gray-200">
                      {emoji} {label}
                    </p>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">{hint}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 mt-6 pt-5 border-t border-gray-100 dark:border-white/10">
        <button
          onClick={onClose}
          className="px-4 py-2.5 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 rounded-xl transition-colors"
        >
          Cancelar
        </button>
        <button
          onClick={onSubmit}
          disabled={submitting}
          className="flex items-center gap-2 px-5 py-2.5 text-sm font-bold rounded-xl transition-all
            bg-linear-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600
            text-white shadow-[0_4px_16px_-2px_rgba(249,115,22,0.35)]
            hover:shadow-[0_6px_20px_-2px_rgba(249,115,22,0.45)]
            disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {submitting ? (
            <>
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Guardando...
            </>
          ) : editing ? (
            <>
              <Save size={15} /> Guardar cambios
            </>
          ) : (
            <>
              <BookOpen size={15} /> Crear misión
            </>
          )}
        </button>
      </div>
    </div>
  );
}

import { COURSE_MODULE_OPTIONS } from '../../constants/courseModules';
import type { CourseModules } from '../../types/course.types';

interface CourseModuleSettingsProps {
  value: CourseModules;
  onChange: (modules: CourseModules) => void;
}

export default function CourseModuleSettings({
  value,
  onChange
}: CourseModuleSettingsProps) {
  return (
    <section className="space-y-4 border-t border-gray-200 pt-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">Módulos del curso</h2>
        <p className="mt-1 text-sm text-gray-600">
          Elige las herramientas disponibles para este curso. Al desactivar un módulo,
          sus registros e historial se conservan.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {COURSE_MODULE_OPTIONS.map(option => {
          const inputId = `course-module-${option.key}`;
          return (
            <label
              key={option.key}
              htmlFor={inputId}
              className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 p-4 hover:bg-gray-50"
            >
              <input
                id={inputId}
                type="checkbox"
                checked={value[option.key]}
                onChange={event => onChange({
                  ...value,
                  [option.key]: event.target.checked
                })}
                className="mt-1 h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
              />
              <span>
                <span className="block text-sm font-medium text-gray-900">
                  {option.title}
                </span>
                <span className="mt-1 block text-xs text-gray-600">
                  {option.description}
                </span>
              </span>
            </label>
          );
        })}
      </div>
      {!value.qrAttendance && (
        <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
          La puntualidad automática depende de Asistencia QR y quedará desactivada
          junto con ese módulo.
        </p>
      )}
    </section>
  );
}

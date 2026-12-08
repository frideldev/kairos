import { ListChecks, Plus, Trash2 } from 'lucide-react';
import type { CreateTask } from '../../../types/task.types';
import type { StageWithMissions } from '../../../types/stage.types';
import type { User } from '../../../types/user.types';

export interface MissionTaskForm extends Omit<CreateTask, 'mission_id'> {
  tempId?: string;
}

export interface MissionBasicInfo {
  title: string;
  description: string;
  start_time: string;
  end_time: string;
}

export interface MissionConfigState {
  xp_reward: number;
  syndicate_xp: number;
  is_secret: boolean;
  requires_approval: boolean;
}

interface Step1Props {
  basicInfo: MissionBasicInfo;
  setBasicInfo: (v: MissionBasicInfo) => void;
  courseStages: StageWithMissions[];
  selectedStageId: string;
  setSelectedStageId: (id: string) => void;
}

export function MissionStepBasicInfo({
  basicInfo,
  setBasicInfo,
  courseStages,
  selectedStageId,
  setSelectedStageId,
}: Step1Props) {
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-gray-900 mb-4">Información Básica</h2>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Título de la Misión <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          value={basicInfo.title}
          onChange={(e) => setBasicInfo({ ...basicInfo, title: e.target.value })}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          placeholder="Ej: Conquista del Álgebra"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Descripción</label>
        <textarea
          value={basicInfo.description}
          onChange={(e) => setBasicInfo({ ...basicInfo, description: e.target.value })}
          rows={4}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          placeholder="Describe los objetivos de esta misión..."
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Fecha y Hora de Inicio <span className="text-red-500">*</span>
          </label>
          <input
            type="datetime-local"
            value={basicInfo.start_time}
            onChange={(e) => setBasicInfo({ ...basicInfo, start_time: e.target.value })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Fecha y Hora de Fin <span className="text-red-500">*</span>
          </label>
          <input
            type="datetime-local"
            value={basicInfo.end_time}
            onChange={(e) => setBasicInfo({ ...basicInfo, end_time: e.target.value })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Etapa (opcional)</label>
        {courseStages.length === 0 ? (
          <p className="text-sm text-gray-400 italic">
            No hay etapas creadas en este curso. Puedes crearlas desde la pestaña Etapas.
          </p>
        ) : (
          <select
            value={selectedStageId}
            onChange={(e) => setSelectedStageId(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-white"
          >
            <option value="">Sin etapa</option>
            {courseStages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.status === 'active'
                  ? ' ✦ En curso'
                  : s.status === 'upcoming'
                  ? ' · Próxima'
                  : ' · Historial'}
              </option>
            ))}
          </select>
        )}
        <p className="text-sm text-gray-500 mt-1">
          Asigna esta misión a una etapa para organizarla temporalmente.
        </p>
      </div>
    </div>
  );
}

interface Step2Props {
  config: MissionConfigState;
  setConfig: (v: MissionConfigState) => void;
}

export function MissionStepConfig({ config, setConfig }: Step2Props) {
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-gray-900 mb-4">Configuración Avanzada</h2>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Recompensa XP <span className="text-red-500">*</span>
        </label>
        <input
          type="number"
          min="0"
          step="10"
          value={config.xp_reward}
          onChange={(e) => setConfig({ ...config, xp_reward: parseInt(e.target.value) || 0 })}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
        />
        <p className="text-sm text-gray-500 mt-1">
          XP que recibirá cada estudiante al completar la misión
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          XP para Team (opcional)
        </label>
        <input
          type="number"
          min="0"
          step="10"
          value={config.syndicate_xp}
          onChange={(e) => setConfig({ ...config, syndicate_xp: parseInt(e.target.value) || 0 })}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
        />
        <p className="text-sm text-gray-500 mt-1">
          Si es mayor a 0, el XP se compartirá con el Team del estudiante en este curso
        </p>
      </div>

      <div className="space-y-4">
        <div className="flex items-start space-x-3">
          <input
            type="checkbox"
            id="is_secret"
            checked={config.is_secret}
            onChange={(e) => setConfig({ ...config, is_secret: e.target.checked })}
            className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500 mt-1"
          />
          <div>
            <label htmlFor="is_secret" className="text-sm font-medium text-gray-700">
              Misión Secreta
            </label>
            <p className="text-sm text-gray-500 mt-1">
              Los estudiantes no verán esta misión hasta que sea revelada
            </p>
          </div>
        </div>

        <div className="flex items-start space-x-3">
          <input
            type="checkbox"
            id="requires_approval"
            checked={config.requires_approval}
            onChange={(e) => setConfig({ ...config, requires_approval: e.target.checked })}
            className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500 mt-1"
          />
          <div>
            <label htmlFor="requires_approval" className="text-sm font-medium text-gray-700">
              Requiere Aprobación
            </label>
            <p className="text-sm text-gray-500 mt-1">
              Las tareas deberán ser revisadas antes de otorgar XP
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

interface Step3Props {
  tasks: MissionTaskForm[];
  students: User[];
  missionXpReward: number;
  addTask: () => void;
  removeTask: (index: number) => void;
  updateTask: (
    index: number,
    field: keyof MissionTaskForm,
    value: string | number | boolean | string[]
  ) => void;
}

export function MissionStepTasks({
  tasks,
  students,
  missionXpReward,
  addTask,
  removeTask,
  updateTask,
}: Step3Props) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-900">Tareas de la Misión</h2>
        <button
          onClick={addTask}
          className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Agregar Tarea</span>
        </button>
      </div>

      {tasks.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed border-gray-300 rounded-lg">
          <ListChecks className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <p className="text-gray-500 mb-4">No hay tareas agregadas</p>
          <button
            onClick={addTask}
            className="bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600"
          >
            Agregar primera tarea
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {tasks.map((task, index) => (
            <div key={task.tempId} className="p-4 border border-gray-200 rounded-lg space-y-4">
              <div className="flex items-start justify-between">
                <h3 className="font-medium text-gray-900">Tarea {index + 1}</h3>
                <button
                  onClick={() => removeTask(index)}
                  className="p-1 text-red-600 hover:bg-red-50 rounded transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Título <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={task.title}
                  onChange={(e) => updateTask(index, 'title', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="Ej: Resolver ejercicio 5.3"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Descripción</label>
                <textarea
                  value={task.description}
                  onChange={(e) => updateTask(index, 'description', e.target.value)}
                  rows={2}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="Instrucciones adicionales..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  XP Individual
                </label>
                <input
                  type="number"
                  min="0"
                  step="5"
                  value={task.xp_value}
                  onChange={(e) => updateTask(index, 'xp_value', parseInt(e.target.value) || 0)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>

              <div className="space-y-3 rounded-lg bg-gray-50 p-4">
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={task.audience_type === 'selected'}
                    onChange={(event) =>
                      updateTask(
                        index,
                        'audience_type',
                        event.target.checked ? 'selected' : 'inherit'
                      )
                    }
                    className="mt-1 h-4 w-4 rounded border-gray-300 text-primary-600"
                  />
                  <span>
                    <span className="block text-sm font-medium text-gray-700">
                      Restringir esta tarea a algunos estudiantes
                    </span>
                    <span className="text-sm text-gray-500">
                      La tarea nunca ampliará la audiencia de la misión.
                    </span>
                  </span>
                </label>
                {task.audience_type === 'selected' && (
                  <div className="max-h-48 overflow-y-auto rounded border border-gray-200 bg-white">
                    {students.map((student) => (
                      <label
                        key={student.id}
                        className="flex items-center gap-3 border-b border-gray-100 p-3 last:border-0"
                      >
                        <input
                          type="checkbox"
                          checked={task.assigned_student_ids?.includes(student.id) ?? false}
                          onChange={(event) => {
                            const current = task.assigned_student_ids ?? [];
                            updateTask(
                              index,
                              'assigned_student_ids',
                              event.target.checked
                                ? [...current, student.id]
                                : current.filter((id) => id !== student.id)
                            );
                          }}
                          className="h-4 w-4 rounded border-gray-300 text-primary-600"
                        />
                        <span className="text-sm text-gray-700">{student.name}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <p className="text-sm text-blue-800">
          <strong>Total XP de tareas:</strong> {tasks.reduce((sum, t) => sum + t.xp_value, 0)} XP
          <br />
          <strong>XP de misión:</strong> {missionXpReward} XP
          <br />
          <strong>Total combinado:</strong>{' '}
          {tasks.reduce((sum, t) => sum + t.xp_value, 0) + missionXpReward} XP
        </p>
      </div>
    </div>
  );
}

interface Step4Props {
  assignToAll: boolean;
  setAssignToAll: (v: boolean) => void;
  students: User[];
  selectedStudents: string[];
  setSelectedStudents: (ids: string[]) => void;
}

export function MissionStepStudents({
  assignToAll,
  setAssignToAll,
  students,
  selectedStudents,
  setSelectedStudents,
}: Step4Props) {
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-gray-900 mb-4">Asignar Estudiantes</h2>

      <div className="flex items-start space-x-3 p-4 bg-gray-50 rounded-lg">
        <input
          type="checkbox"
          id="assign_all"
          checked={assignToAll}
          onChange={(e) => setAssignToAll(e.target.checked)}
          className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500 mt-1"
        />
        <div>
          <label htmlFor="assign_all" className="text-sm font-medium text-gray-700">
            Asignar a todos los estudiantes del curso
          </label>
          <p className="text-sm text-gray-500 mt-1">
            Recomendado: Todos los estudiantes inscritos podrán ver y completar esta misión
          </p>
        </div>
      </div>

      {!assignToAll && (
        <div>
          <p className="text-sm text-gray-600 mb-3">
            Selecciona los estudiantes que participarán en esta misión:
          </p>
          <div className="border border-gray-200 rounded-lg divide-y divide-gray-200 max-h-96 overflow-y-auto">
            {students.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                No hay estudiantes disponibles en este curso
              </div>
            ) : (
              students.map((student) => (
                <label
                  key={student.id}
                  className="flex items-center space-x-3 p-4 hover:bg-gray-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedStudents.includes(student.id)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedStudents([...selectedStudents, student.id]);
                      } else {
                        setSelectedStudents(selectedStudents.filter((id) => id !== student.id));
                      }
                    }}
                    className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                  />
                  <div>
                    <p className="font-medium text-gray-900">{student.name}</p>
                    <p className="text-sm text-gray-500">{student.email}</p>
                  </div>
                </label>
              ))
            )}
          </div>
          {students.length > 0 && (
            <p className="text-sm text-gray-600 mt-2">
              {selectedStudents.length} de {students.length} estudiantes seleccionados
            </p>
          )}
        </div>
      )}
    </div>
  );
}

interface Step5Props {
  basicInfo: MissionBasicInfo;
  config: MissionConfigState;
  tasks: MissionTaskForm[];
  assignToAll: boolean;
  selectedStudentsCount: number;
}

export function MissionStepReview({
  basicInfo,
  config,
  tasks,
  assignToAll,
  selectedStudentsCount,
}: Step5Props) {
  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-gray-900 mb-4">Revisar y Confirmar</h2>

      <div className="space-y-4">
        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-900 mb-3">Información Básica</h3>
          <dl className="space-y-2">
            <div>
              <dt className="text-sm text-gray-600">Título:</dt>
              <dd className="text-sm font-medium text-gray-900">{basicInfo.title}</dd>
            </div>
            {basicInfo.description && (
              <div>
                <dt className="text-sm text-gray-600">Descripción:</dt>
                <dd className="text-sm text-gray-900">{basicInfo.description}</dd>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <dt className="text-sm text-gray-600">Inicio:</dt>
                <dd className="text-sm font-medium text-gray-900">
                  {new Date(basicInfo.start_time).toLocaleString('es-ES')}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-gray-600">Fin:</dt>
                <dd className="text-sm font-medium text-gray-900">
                  {new Date(basicInfo.end_time).toLocaleString('es-ES')}
                </dd>
              </div>
            </div>
          </dl>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-900 mb-3">Configuración</h3>
          <div className="flex flex-wrap gap-2">
            <span className="px-3 py-1 bg-primary-100 text-primary-700 rounded-full text-sm">
              {config.xp_reward} XP
            </span>
            {config.syndicate_xp > 0 && (
              <span className="px-3 py-1 bg-orange-100 text-orange-700 rounded-full text-sm">
                {config.syndicate_xp} XP Team
              </span>
            )}
            {config.is_secret && (
              <span className="px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-sm">
                Secreta
              </span>
            )}
            {config.requires_approval && (
              <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm">
                Requiere Aprobación
              </span>
            )}
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-900 mb-3">Tareas ({tasks.length})</h3>
          <div className="space-y-2">
            {tasks.map((task, index) => (
              <div key={task.tempId} className="flex items-start space-x-3 text-sm">
                <span className="font-medium text-gray-600">{index + 1}.</span>
                <div className="flex-1">
                  <p className="font-medium text-gray-900">{task.title}</p>
                  <p className="text-gray-600">{task.xp_value} XP</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="font-semibold text-gray-900 mb-3">Estudiantes</h3>
          <p className="text-sm text-gray-600">
            {assignToAll
              ? 'Todos los estudiantes del curso'
              : `${selectedStudentsCount} estudiantes seleccionados`}
          </p>
        </div>
      </div>
    </div>
  );
}

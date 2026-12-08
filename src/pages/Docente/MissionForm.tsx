import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { 
  ArrowLeft, 
  ArrowRight, 
  Save, 
  Info, 
  Settings, 
  ListChecks,
  Users,
  CheckCircle
} from 'lucide-react';
import { missionService } from '../../services/mission.service';
import { taskService } from '../../services/task.service';
import { courseService } from '../../services/course.service';
import { userService } from '../../services/user.service';
import { courseMembershipService } from '../../services/course-membership.service';
import { stageService } from '../../services/stage.service';
import { useAuth } from '../../hooks/useAuth';
import type { CreateMission } from '../../types/mission.types';
import type { CreateTask } from '../../types/task.types';
import type { Course } from '../../types/course.types';
import type { User } from '../../types/user.types';
import type { StageWithMissions } from '../../types/stage.types';
import {
  MissionStepBasicInfo,
  MissionStepConfig,
  MissionStepReview,
  MissionStepStudents,
  MissionStepTasks,
} from '../../components/Docente/Missions/MissionWizardSteps';

type Step = 1 | 2 | 3 | 4 | 5;

interface TaskForm extends Omit<CreateTask, 'mission_id'> {
  tempId?: string;
}

export default function MissionForm() {
  const navigate = useNavigate();
  const { courseId, id } = useParams();
  const { userProfile } = useAuth();
  const isEditing = !!id;
  
  const [currentStep, setCurrentStep] = useState<Step>(1);
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(isEditing);
  const [course, setCourse] = useState<Course | null>(null);
  const [students, setStudents] = useState<User[]>([]);
  const [courseStages, setCourseStages] = useState<StageWithMissions[]>([]);
  const [selectedStageId, setSelectedStageId] = useState<string>('');
  
  // Step 1: Basic Info
  const [basicInfo, setBasicInfo] = useState({
    title: '',
    description: '',
    start_time: '',
    end_time: ''
  });
  
  // Step 2: Configuration
  const [config, setConfig] = useState({
    xp_reward: 100,
    is_secret: false,
    syndicate_xp: 0,
    requires_approval: false
  });
  
  // Step 3: Tasks
  const [tasks, setTasks] = useState<TaskForm[]>([]);
  
  // Step 4: Assignment
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [assignToAll, setAssignToAll] = useState(true);

  useEffect(() => {
    if (courseId) {
      loadCourseData(courseId);
    }
    if (isEditing && id) {
      loadMissionData(id);
    }
  }, [courseId, id, isEditing]);

  const loadCourseData = async (cId: string) => {
    try {
      const courseData = await courseService.getById(cId);
      setCourse(courseData);
      
      // Cargar etapas del curso para el selector
      const stages = await stageService.getByCourseIdWithStatus(cId);
      setCourseStages(stages);
      
      if (courseData) {
        const memberships = await courseMembershipService.getActiveForCourse(cId);
        const enrolledStudents = await Promise.all(
          memberships.map(membership => userService.getById(membership.user_id))
        );
        setStudents(enrolledStudents.filter(
          (student): student is User =>
            student !== null &&
            student.role === 'estudiante' &&
            student.is_active
        ));
      }
    } catch (error) {
      console.error('Error loading course:', error);
    }
  };

  const loadMissionData = async (missionId: string) => {
    try {
      setLoadingData(true);
      const mission = await missionService.getById(missionId);
      if (mission) {
        setBasicInfo({
          title: mission.title,
          description: mission.description || '',
          start_time: mission.start_time.toDate().toISOString().slice(0, 16),
          end_time: mission.end_time.toDate().toISOString().slice(0, 16)
        });
        setConfig({
          xp_reward: mission.xp_reward,
          is_secret: mission.is_secret,
          syndicate_xp: mission.syndicate_xp || 0,
          requires_approval: mission.requires_approval || false
        });
        setSelectedStageId(mission.stage_id ?? '');
        const assignedStudentIds = mission.audience_type === 'selected'
          ? await missionService.getAssignedStudentIds(missionId)
          : [];
        setAssignToAll((mission.audience_type ?? 'course') === 'course');
        setSelectedStudents(assignedStudentIds);
        
        // Load tasks
        const missionTasks = (await taskService.getByMissionId(missionId))
          .filter(task => task.is_active !== false);
        const taskForms = await Promise.all(missionTasks.map(async task => ({
          ...task,
          audience_type: task.audience_type ?? 'inherit',
          assigned_student_ids: task.audience_type === 'selected'
            ? await taskService.getAssignedStudentIds(task.id)
            : [],
          tempId: task.id
        })));
        setTasks(taskForms);
      }
    } catch (error) {
      console.error('Error loading mission:', error);
    } finally {
      setLoadingData(false);
    }
  };

  const addTask = () => {
    setTasks([
      ...tasks,
      {
        tempId: `temp-${Date.now()}`,
        title: '',
        description: '',
        xp_value: 10,
        order: tasks.length,
        is_active: true,
        audience_type: 'inherit',
        assigned_student_ids: []
      }
    ]);
  };

  const removeTask = (index: number) => {
    setTasks(tasks.filter((_, i) => i !== index));
  };

  const updateTask = (
    index: number,
    field: keyof TaskForm,
    value: string | number | boolean | string[]
  ) => {
    const newTasks = [...tasks];
    newTasks[index] = { ...newTasks[index], [field]: value };
    setTasks(newTasks);
  };

  const validateStep = (step: Step): boolean => {
    switch (step) {
      case 1:
        if (!basicInfo.title.trim()) {
          alert('El título es obligatorio');
          return false;
        }
        if (!basicInfo.start_time || !basicInfo.end_time) {
          alert('Las fechas de inicio y fin son obligatorias');
          return false;
        }
        if (new Date(basicInfo.start_time) >= new Date(basicInfo.end_time)) {
          alert('La fecha de fin debe ser posterior a la fecha de inicio');
          return false;
        }
        return true;
        
      case 2:
        if (config.xp_reward < 0) {
          alert('La recompensa XP debe ser positiva');
          return false;
        }
        return true;
        
      case 3:
        if (tasks.length === 0) {
          alert('Debes agregar al menos una tarea');
          return false;
        }
        for (let i = 0; i < tasks.length; i++) {
          if (!tasks[i].title.trim()) {
            alert(`La tarea ${i + 1} necesita un título`);
            return false;
          }
          if (
            tasks[i].audience_type === 'selected' &&
            !tasks[i].assigned_student_ids?.length
          ) {
            alert(`Selecciona al menos un estudiante para la tarea ${i + 1}`);
            return false;
          }
        }
        return true;

      case 4: {
        if (!assignToAll && selectedStudents.length === 0) {
          alert('Selecciona al menos un estudiante para esta misión');
          return false;
        }
        if (!assignToAll) {
          const enrolledIds = new Set(students.map(student => student.id));
          if (selectedStudents.some(studentId => !enrolledIds.has(studentId))) {
            alert('La selección incluye estudiantes que ya no están matriculados en el curso');
            return false;
          }
          if (tasks.some(task =>
            task.audience_type === 'selected' &&
            task.assigned_student_ids?.some(studentId => !selectedStudents.includes(studentId))
          )) {
            alert('Cada tarea restringida debe dirigirse a estudiantes incluidos en la audiencia de la misión');
            return false;
          }
        }
        const enrolledIds = new Set(students.map(student => student.id));
        if (tasks.some(task =>
          task.audience_type === 'selected' &&
          task.assigned_student_ids?.some(studentId => !enrolledIds.has(studentId))
        )) {
          alert('La selección de una tarea incluye estudiantes que ya no están matriculados en el curso');
          return false;
        }
        return true;
      }
        
      default:
        return true;
    }
  };

  const nextStep = () => {
    if (validateStep(currentStep)) {
      setCurrentStep((prev) => Math.min(5, prev + 1) as Step);
    }
  };

  const prevStep = () => {
    setCurrentStep((prev) => Math.max(1, prev - 1) as Step);
  };

  const handleSubmit = async () => {
    if (!courseId || !userProfile?.world_id) {
      alert('Error: Información del curso no disponible');
      return;
    }
    if (!validateStep(3) || !validateStep(4)) return;

    try {
      setLoading(true);
      
      const missionData: CreateMission = {
        world_id: userProfile.world_id,
        course_id: courseId,
        audience_type: assignToAll ? 'course' : 'selected',
        assigned_student_ids: assignToAll ? [] : selectedStudents,
        stage_id: selectedStageId || null,
        title: basicInfo.title,
        description: basicInfo.description,
        start_time: new Date(basicInfo.start_time),
        end_time: new Date(basicInfo.end_time),
        xp_reward: config.xp_reward,
        is_secret: config.is_secret,
        syndicate_xp: config.syndicate_xp || undefined,
        requires_approval: config.requires_approval,
        is_active: true
      };

      let missionId: string;
      
      if (isEditing && id) {
        await missionService.update(id, missionData, true);
        missionId = id;
        
        // ⚠️ IMPORTANTE: Actualizar tareas existentes en lugar de borrarlas
        // para preservar el progreso de los estudiantes
        const existingTasks = (await taskService.getByMissionId(id))
          .filter(task => task.is_active !== false);
        
        // Mapear tareas existentes por su orden para mantener la relación
        const existingTasksMap = new Map(existingTasks.map(t => [t.order, t]));
        
        // Actualizar o crear tareas según corresponda
        const tasksToPublish: Array<{
          taskId: string;
          audienceType: 'inherit' | 'selected';
          assignedStudentIds: string[];
        }> = [];
        for (let i = 0; i < tasks.length; i++) {
          const task = tasks[i];
          const existingTask = existingTasksMap.get(i);
          const audienceType = task.audience_type ?? 'inherit';
          const assignedStudentIds = audienceType === 'selected'
            ? task.assigned_student_ids ?? []
            : [];
          
          if (existingTask) {
            // Actualizar tarea existente (mantiene el mismo ID y progreso)
            await taskService.update(existingTask.id, {
              title: task.title,
              description: task.description,
              xp_value: task.xp_value,
              order: i,
              is_active: true,
              audience_type: audienceType,
              assigned_student_ids: assignedStudentIds
            }, true);
            tasksToPublish.push({
              taskId: existingTask.id,
              audienceType,
              assignedStudentIds
            });
            existingTasksMap.delete(i); // Marcar como procesada
          } else {
            // Crear nueva tarea (no existía antes)
            const taskId = await taskService.create({
              mission_id: missionId,
              title: task.title,
              description: task.description,
              xp_value: task.xp_value,
              order: i,
              is_active: true,
              audience_type: audienceType,
              assigned_student_ids: assignedStudentIds
            }, true);
            tasksToPublish.push({ taskId, audienceType, assignedStudentIds });
          }
        }
        
        // Eliminar tareas que ya no existen (si había más tareas antes)
        for (const oldTask of existingTasksMap.values()) {
          await taskService.archive(oldTask.id);
        }

        for (const assignment of tasksToPublish) {
          await taskService.publishAudience(
            assignment.taskId,
            missionId,
            courseId,
            assignment.audienceType,
            assignment.assignedStudentIds
          );
        }
      } else {
        missionId = await missionService.create(missionData, true);
        
        // Create tasks para nueva misión
        for (let i = 0; i < tasks.length; i++) {
          const task = tasks[i];
          const audienceType = task.audience_type ?? 'inherit';
          const assignedStudentIds = audienceType === 'selected'
            ? task.assigned_student_ids ?? []
            : [];
          const taskId = await taskService.create({
            mission_id: missionId,
            title: task.title,
            description: task.description,
            xp_value: task.xp_value,
            order: i,
            is_active: true,
            audience_type: audienceType,
            assigned_student_ids: assignedStudentIds
          }, true);
          await taskService.publishAudience(
            taskId,
            missionId,
            courseId,
            audienceType,
            assignedStudentIds
          );
        }
      }

      await missionService.publishAudience(
        missionId,
        courseId,
        missionData.audience_type!,
        missionData.assigned_student_ids!
      );
      
      navigate(`/docente/cursos/${courseId}`);
    } catch (error) {
      console.error('Error saving mission:', error);
      alert('Error al guardar la misión');
    } finally {
      setLoading(false);
    }
  };

  if (loadingData) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  const steps = [
    { number: 1, title: 'Información', icon: Info },
    { number: 2, title: 'Configuración', icon: Settings },
    { number: 3, title: 'Tareas', icon: ListChecks },
    { number: 4, title: 'Estudiantes', icon: Users },
    { number: 5, title: 'Revisión', icon: CheckCircle }
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center space-x-4">
        <button
          onClick={() => navigate(`/docente/cursos/${courseId}`)}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            {isEditing ? 'Editar Misión' : 'Crear Nueva Misión'}
          </h1>
          {course && (
            <p className="text-gray-600 mt-1">Curso: {course.name}</p>
          )}
        </div>
      </div>

      {/* Progress Steps */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between">
          {steps.map((step, index) => {
            const Icon = step.icon;
            const isActive = currentStep === step.number;
            const isCompleted = currentStep > step.number;
            
            return (
              <div key={step.number} className="flex items-center flex-1">
                <div className="flex flex-col items-center flex-1">
                  <div
                    className={`w-12 h-12 rounded-full flex items-center justify-center mb-2 transition-colors ${
                      isCompleted
                        ? 'bg-green-500 text-white'
                        : isActive
                        ? 'bg-primary-500 text-white'
                        : 'bg-gray-200 text-gray-500'
                    }`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <span
                    className={`text-sm font-medium ${
                      isActive ? 'text-primary-600' : 'text-gray-500'
                    }`}
                  >
                    {step.title}
                  </span>
                </div>
                {index < steps.length - 1 && (
                  <div
                    className={`h-1 flex-1 mx-2 transition-colors ${
                      isCompleted ? 'bg-green-500' : 'bg-gray-200'
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Form Content */}
      <div className="bg-white rounded-lg shadow p-6">
        {currentStep === 1 && (
          <MissionStepBasicInfo
            basicInfo={basicInfo}
            setBasicInfo={setBasicInfo}
            courseStages={courseStages}
            selectedStageId={selectedStageId}
            setSelectedStageId={setSelectedStageId}
          />
        )}

        {currentStep === 2 && (
          <MissionStepConfig config={config} setConfig={setConfig} />
        )}

        {currentStep === 3 && (
          <MissionStepTasks
            tasks={tasks}
            students={students}
            missionXpReward={config.xp_reward}
            addTask={addTask}
            removeTask={removeTask}
            updateTask={updateTask}
          />
        )}

        {currentStep === 4 && (
          <MissionStepStudents
            assignToAll={assignToAll}
            setAssignToAll={setAssignToAll}
            students={students}
            selectedStudents={selectedStudents}
            setSelectedStudents={setSelectedStudents}
          />
        )}

        {currentStep === 5 && (
          <MissionStepReview
            basicInfo={basicInfo}
            config={config}
            tasks={tasks}
            assignToAll={assignToAll}
            selectedStudentsCount={selectedStudents.length}
          />
        )}
      </div>

      {/* Navigation Buttons */}
      <div className="flex items-center justify-between bg-white rounded-lg shadow p-6">
        <button
          onClick={prevStep}
          disabled={currentStep === 1}
          className="flex items-center space-x-2 px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Anterior</span>
        </button>

        <div className="flex items-center space-x-2">
          {steps.map((step) => (
            <div
              key={step.number}
              className={`w-2 h-2 rounded-full ${
                currentStep === step.number
                  ? 'bg-primary-500 w-8'
                  : currentStep > step.number
                  ? 'bg-green-500'
                  : 'bg-gray-300'
              } transition-all`}
            />
          ))}
        </div>

        {currentStep < 5 ? (
          <button
            onClick={nextStep}
            className="flex items-center space-x-2 bg-primary-500 text-white px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
          >
            <span>Siguiente</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="flex items-center space-x-2 bg-green-500 text-white px-6 py-2 rounded-lg hover:bg-green-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save className="w-4 h-4" />
            <span>{loading ? 'Guardando...' : isEditing ? 'Actualizar Misión' : 'Crear Misión'}</span>
          </button>
        )}
      </div>
    </div>
  );
}

import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { Lightbulb, Heart, MessageSquare, Loader } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { InsigniaService } from '../../services/insignia.service';
import { courseEvaluationService } from '../../services/course-evaluation.service';
import { SoftSkillService } from '../../services/soft-skill.service';
import { courseValueService } from '../../services/course-value.service';
import { courseService } from '../../services/course.service';
import type { GrantManualXPData } from '../../types/soft-skill.types';
import type { CourseValueSetting } from '../../types/course-value.types';
import { enrollmentService } from '../../services/enrollment.service';
import { userService } from '../../services/user.service';

interface Student {
  id: string;
  full_name: string;
  email: string;
}

const SYSTEM_VALUE_IDS = new Set([
  'puntualidad',
  'innovacion',
  'resiliencia',
  'responsabilidad',
  'proactividad'
]);

export const ManualXPGrant: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const { userProfile } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [evaluatingStudentId, setEvaluatingStudentId] = useState<string | null>(null);
  const [configuredValues, setConfiguredValues] = useState<CourseValueSetting[]>([]);
  const [rankingValueId, setRankingValueId] = useState('');
  const [configuredValuesError, setConfiguredValuesError] = useState('');
  const [showConfiguredValueModal, setShowConfiguredValueModal] = useState(false);
  const [configuredValueId, setConfiguredValueId] = useState('');
  const [configuredXPAmount, setConfiguredXPAmount] = useState<5 | 15 | 25>(5);
  const [configuredReason, setConfiguredReason] = useState('');
  const [configuredComment, setConfiguredComment] = useState('');

  // Modal states
  const [showInnovacionModal, setShowInnovacionModal] = useState(false);
  const [showResilienciaModal, setShowResilienciaModal] = useState(false);

  // Form states
  const [innovacionLevel, setInnovacionLevel] = useState<'estandar' | 'disruptivo'>('estandar');
  const [resilienciaAmount, setResilienciaAmount] = useState<5 | 25>(25);
  const [comment, setComment] = useState('');
  const [recognitionReason, setRecognitionReason] = useState('');

  const loadStudents = useCallback(async () => {
    if (!courseId) return;
    
    try {
      setLoadingStudents(true);
      
      // Obtener inscripciones del curso
      const enrollments = await enrollmentService.getCourseEnrollments(courseId);
      
      // Obtener datos completos de cada estudiante
      const studentPromises = enrollments.map(enrollment => 
        userService.getById(enrollment.user_id)
      );
      
      const usersData = await Promise.all(studentPromises);
      
      // Filtrar solo estudiantes (role = 'estudiante') y mapear a formato necesario
      const studentsData = usersData
        .filter(user => user && user.role === 'estudiante')
        .map(user => ({
          id: user!.id,
          full_name: user!.name, // User type usa 'name' en lugar de 'full_name'
          email: user!.email
        }));
      
      setStudents(studentsData);
    } catch (error) {
      console.error('Error loading students:', error);
      alert('Error al cargar estudiantes');
    } finally {
      setLoadingStudents(false);
    }
  }, [courseId]);

  useEffect(() => {
    if (courseId) {
      loadStudents();
    }
  }, [courseId, loadStudents]);

  useEffect(() => {
    let active = true;
    const loadConfiguredValues = async () => {
      if (!courseId) return;
      try {
        setConfiguredValuesError('');
        const [settings, course] = await Promise.all([
          courseValueService.getForCourse(courseId),
          courseService.getById(courseId)
        ]);
        if (!active) return;
        setRankingValueId(course?.ranking_value_id ?? '');
        const availableValues = settings.filter(
          setting => setting.is_active && !SYSTEM_VALUE_IDS.has(setting.value_id)
        );
        setConfiguredValues(availableValues);
        setConfiguredValueId(current => availableValues.some(
          setting => setting.value_id === current
        ) ? current : availableValues[0]?.value_id ?? '');
      } catch (error) {
        console.error('Error loading configured values for manual XP:', error);
        if (active) {
          setConfiguredValuesError('No se pudieron cargar los valores activos del curso.');
        }
      }
    };

    void loadConfiguredValues();
    return () => { active = false; };
  }, [courseId]);

  const handleGrantInnovacion = async () => {
    if (!selectedStudent) return;
    
    if (!userProfile?.id || !userProfile?.world_id) {
      alert('Error: No se pudo obtener la información del docente');
      return;
    }

    try {
      setLoading(true);
      const xpAmount = innovacionLevel === 'disruptivo' ? 15 : 5;

      const data: GrantManualXPData = {
        student_id: selectedStudent.id,
        course_id: courseId!,
        world_id: userProfile.world_id,
        skill_type: 'innovacion',
        xp_amount: xpAmount,
        granted_by: userProfile.id,
        innovation_level: innovacionLevel,
        comment: comment.trim() || undefined
      };

      await InsigniaService.grantManualBadge(data);

      alert(`¡${xpAmount} XP de Innovación otorgados exitosamente!`);
      setShowInnovacionModal(false);
      setComment('');
      setSelectedStudent(null);
    } catch (error) {
      console.error('Error granting innovacion XP:', error);
      alert('Error al otorgar XP');
    } finally {
      setLoading(false);
    }
  };

  const handleGrantResiliencia = async () => {
    if (!selectedStudent) return;
    
    if (!userProfile?.id || !userProfile?.world_id) {
      alert('Error: No se pudo obtener la información del docente');
      return;
    }

    try {
      setLoading(true);

      const data: GrantManualXPData = {
        student_id: selectedStudent.id,
        course_id: courseId!,
        world_id: userProfile.world_id,
        skill_type: 'resiliencia',
        xp_amount: resilienciaAmount,
        granted_by: userProfile.id,
        recognition_reason: recognitionReason.trim() || undefined,
        comment: comment.trim() || undefined
      };

      await InsigniaService.grantManualBadge(data);

      alert(`¡${resilienciaAmount} XP de Resiliencia otorgados exitosamente!`);
      setShowResilienciaModal(false);
      setComment('');
      setRecognitionReason('');
      setResilienciaAmount(25);
      setSelectedStudent(null);
    } catch (error) {
      console.error('Error granting resiliencia XP:', error);
      alert('Error al otorgar XP');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterEvaluation = async (student: Student) => {
    if (!courseId || !userProfile?.id) {
      alert('No se pudo obtener el curso o la información del docente.');
      return;
    }
    if (!window.confirm(
      `¿Registrar la evaluación actual de ${student.full_name}? Se guardará una copia de la configuración y el resultado sin modificar evaluaciones anteriores.`
    )) {
      return;
    }

    try {
      setEvaluatingStudentId(student.id);
      const evaluation = await courseEvaluationService.recordForStudent(
        courseId,
        student.id,
        userProfile.id
      );
      alert(`Evaluación registrada: ${evaluation.total_score.toFixed(2)} / 100.`);
    } catch (error) {
      console.error('Error registering course evaluation:', error);
      alert(error instanceof Error
        ? error.message
        : 'No se pudo registrar la evaluación del estudiante.');
    } finally {
      setEvaluatingStudentId(null);
    }
  };

  const handleGrantConfiguredValueXP = async () => {
    const value = configuredValues.find(
      setting => setting.value_id === configuredValueId
    );
    if (!selectedStudent || !courseId || !userProfile?.id || !value) {
      alert('Selecciona un estudiante y un valor activo del curso.');
      return;
    }

    try {
      setLoading(true);
      await SoftSkillService.grantConfiguredValueXP({
        student_id: selectedStudent.id,
        course_id: courseId,
        value_id: value.value_id,
        xp_amount: configuredXPAmount,
        granted_by: userProfile.id,
        recognition_reason: configuredReason,
        comment: configuredComment
      });
      const rankingMessage = rankingValueId === value.value_id
        ? ' Este XP suma al Ranking Global y al Ranking del Curso.'
        : ' Este valor no está seleccionado para los rankings.';
      alert(`¡${configuredXPAmount} XP de ${value.name_snapshot} otorgados!${rankingMessage}`);
      setShowConfiguredValueModal(false);
      setSelectedStudent(null);
      setConfiguredXPAmount(5);
      setConfiguredReason('');
      setConfiguredComment('');
    } catch (error) {
      console.error('Error granting XP for configured value:', error);
      alert(error instanceof Error ? error.message : 'No se pudo otorgar XP al valor.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-6">Otorgar XP de Soft Skills</h1>

      {/* Instrucciones */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
        <h2 className="font-semibold text-blue-900 mb-2">Instrucciones</h2>
        <ul className="text-sm text-blue-800 space-y-1">
          <li>• <strong>Innovación</strong>: Evalúa la calidad de las soluciones (5 XP estándar / 15 XP disruptivo) - <span className="text-gray-600">Solo maestría</span></li>
          <li>• <strong>Resiliencia</strong>: Reconoce esfuerzo y persistencia (5 XP básico / 25 XP destacado) - <span className="text-gray-600">Solo maestría</span></li>
          <li>• Los comentarios son <strong>opcionales</strong> pero ayudan a documentar</li>
        </ul>
      </div>
      {configuredValuesError && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {configuredValuesError}
        </p>
      )}

      {/* Student Grid */}
      {loadingStudents ? (
        <div className="flex flex-col items-center justify-center py-12">
          <Loader className="w-8 h-8 animate-spin text-blue-500 mb-4" />
          <p className="text-gray-600">Cargando estudiantes...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {students.map((student) => (
            <div key={student.id} className="bg-white rounded-lg shadow p-4">
              <h3 className="font-semibold text-lg mb-2">{student.full_name}</h3>
              <p className="text-sm text-gray-600 mb-4">{student.email}</p>
              
              <div className="space-y-2">
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setSelectedStudent(student);
                      setShowInnovacionModal(true);
                    }}
                    className="flex-1 bg-purple-500 text-white px-3 py-2 rounded-lg hover:bg-purple-600 flex items-center justify-center gap-2 text-sm"
                  >
                    <Lightbulb className="w-4 h-4" />
                    Innovación
                  </button>
                  
                  <button
                    onClick={() => {
                      setSelectedStudent(student);
                      setShowResilienciaModal(true);
                    }}
                    className="flex-1 bg-orange-500 text-white px-3 py-2 rounded-lg hover:bg-orange-600 flex items-center justify-center gap-2 text-sm"
                  >
                    <Heart className="w-4 h-4" />
                    Resiliencia
                  </button>
                </div>
                
                {configuredValues.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStudent(student);
                      setConfiguredValueId(configuredValues[0].value_id);
                      setShowConfiguredValueModal(true);
                    }}
                    className="w-full rounded-lg border border-indigo-300 px-3 py-2 text-sm font-medium text-indigo-800 hover:bg-indigo-50"
                  >
                    Otorgar XP a otro valor del curso
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleRegisterEvaluation(student)}
                  disabled={evaluatingStudentId !== null}
                  className="w-full border border-blue-300 text-blue-800 px-3 py-2 rounded-lg hover:bg-blue-50 disabled:opacity-60 text-sm font-medium"
                >
                  {evaluatingStudentId === student.id
                    ? 'Registrando evaluación...'
                    : 'Registrar evaluación actual'}
                </button>
              </div>
            </div>
          ))}

          {students.length === 0 && (
            <div className="col-span-full text-center py-12">
              <p className="text-gray-500 mb-2">No hay estudiantes inscritos en este curso.</p>
              <p className="text-sm text-gray-400">Los estudiantes deben inscribirse al curso primero.</p>
            </div>
          )}
        </div>
      )}

      {/* Innovación Modal */}
      {showInnovacionModal && selectedStudent && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
              <Lightbulb className="w-6 h-6 text-purple-500" />
              Otorgar XP de Innovación
            </h2>
            
            <p className="text-gray-700 mb-4">
              <strong>{selectedStudent.full_name}</strong>
            </p>

            {/* Nivel de Innovación */}
            <div className="space-y-3 mb-4">
              <label className="block text-sm font-medium mb-2">
                Nivel de Innovación
              </label>
              
              <button
                onClick={() => setInnovacionLevel('estandar')}
                className={`w-full p-4 rounded-lg border-2 text-left transition ${
                  innovacionLevel === 'estandar'
                    ? 'border-purple-500 bg-purple-50'
                    : 'border-gray-200 hover:border-purple-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold">Estándar</p>
                    <p className="text-sm text-gray-600">Solución funcional y básica</p>
                  </div>
                  <span className="text-2xl font-bold text-purple-600">+5 XP</span>
                </div>
              </button>

              <button
                onClick={() => setInnovacionLevel('disruptivo')}
                className={`w-full p-4 rounded-lg border-2 text-left transition ${
                  innovacionLevel === 'disruptivo'
                    ? 'border-purple-500 bg-purple-50'
                    : 'border-gray-200 hover:border-purple-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold">Disruptivo</p>
                    <p className="text-sm text-gray-600">Solución creativa y destacada</p>
                  </div>
                  <span className="text-2xl font-bold text-purple-600">+15 XP</span>
                </div>
              </button>
            </div>

            {/* Comentario Opcional */}
            <div className="mb-4">
              <label className="block text-sm font-medium mb-2">
                <MessageSquare className="w-4 h-4 inline mr-1" />
                Comentario (opcional)
              </label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Describe por qué merece este reconocimiento..."
                className="w-full border rounded-lg px-3 py-2"
                rows={3}
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  setShowInnovacionModal(false);
                  setComment('');
                  setSelectedStudent(null);
                }}
                className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
                disabled={loading}
              >
                Cancelar
              </button>
              <button
                onClick={handleGrantInnovacion}
                className="flex-1 px-4 py-2 bg-purple-500 text-white rounded-lg hover:bg-purple-600 disabled:opacity-50"
                disabled={loading}
              >
                {loading ? 'Otorgando...' : `Otorgar ${innovacionLevel === 'disruptivo' ? 15 : 5} XP`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Resiliencia Modal */}
      {showResilienciaModal && selectedStudent && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
              <Heart className="w-6 h-6 text-orange-500" />
              Otorgar XP de Resiliencia
            </h2>
            
            <p className="text-gray-700 mb-4">
              <strong>{selectedStudent.full_name}</strong>
            </p>

            {/* Selector de Monto XP */}
            <div className="mb-4">
              <p className="text-sm font-medium text-gray-700 mb-2">Selecciona el nivel de reconocimiento:</p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setResilienciaAmount(5)}
                  className={`p-4 rounded-lg border-2 transition-all ${
                    resilienciaAmount === 5
                      ? 'border-orange-500 bg-orange-50'
                      : 'border-gray-200 hover:border-orange-300'
                  }`}
                >
                  <div className="text-center">
                    <span className="text-2xl font-bold text-orange-600">+5 XP</span>
                    <p className="text-xs text-gray-600 mt-1">Básico</p>
                    <p className="text-xs text-gray-500 mt-1">Esfuerzo y persistencia</p>
                  </div>
                </button>
                
                <button
                  onClick={() => setResilienciaAmount(25)}
                  className={`p-4 rounded-lg border-2 transition-all ${
                    resilienciaAmount === 25
                      ? 'border-orange-500 bg-orange-50'
                      : 'border-gray-200 hover:border-orange-300'
                  }`}
                >
                  <div className="text-center">
                    <span className="text-2xl font-bold text-orange-600">+25 XP</span>
                    <p className="text-xs text-gray-600 mt-1">Destacado</p>
                    <p className="text-xs text-gray-500 mt-1">Superación notable</p>
                  </div>
                </button>
              </div>
            </div>

            {/* Criterios según nivel seleccionado */}
            <div className="bg-gray-50 rounded-lg p-3 mb-4">
              <p className="text-xs font-medium text-gray-700 mb-2">
                {resilienciaAmount === 5 ? 'Básico (+5 XP):' : 'Destacado (+25 XP):'}
              </p>
              {resilienciaAmount === 5 ? (
                <ul className="text-xs text-gray-600 space-y-1">
                  <li>• Completó tarea con esfuerzo</li>
                  <li>• Mostró persistencia básica</li>
                  <li>• Intentó resolver problemas</li>
                  <li>• Actitud positiva ante retos</li>
                </ul>
              ) : (
                <ul className="text-xs text-gray-600 space-y-1">
                  <li>• Persistencia excepcional ante dificultades</li>
                  <li>• Superación de obstáculos complejos</li>
                  <li>• Esfuerzo notable más allá de lo esperado</li>
                  <li>• No se rindió ante problemas difíciles</li>
                </ul>
              )}
            </div>

            {/* Razón Opcional */}
            <div className="mb-4">
              <label className="block text-sm font-medium mb-2">
                <MessageSquare className="w-4 h-4 inline mr-1" />
                Motivo (opcional)
              </label>
              <textarea
                value={recognitionReason}
                onChange={(e) => setRecognitionReason(e.target.value)}
                placeholder="¿Qué hizo el estudiante que demuestra resiliencia?"
                className="w-full border rounded-lg px-3 py-2"
                rows={3}
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  setShowResilienciaModal(false);
                  setRecognitionReason('');
                  setResilienciaAmount(25);
                  setSelectedStudent(null);
                }}
                className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
                disabled={loading}
              >
                Cancelar
              </button>
              <button
                onClick={handleGrantResiliencia}
                className="flex-1 px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 disabled:opacity-50"
                disabled={loading}
              >
                {loading ? 'Otorgando...' : `Otorgar ${resilienciaAmount} XP`}
              </button>
            </div>
          </div>
        </div>
      )}

      {showConfiguredValueModal && selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={event => {
              event.preventDefault();
              void handleGrantConfiguredValueXP();
            }}
            className="w-full max-w-lg space-y-4 rounded-lg bg-white p-6"
          >
            <h2 className="text-xl font-bold text-gray-900">
              Reconocer un valor configurado
            </h2>
            <p className="text-sm text-gray-700">
              Estudiante: <strong>{selectedStudent.full_name}</strong>
            </p>
            <div>
              <label
                htmlFor="configured-value"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                Valor activo del curso
              </label>
              <select
                id="configured-value"
                value={configuredValueId}
                onChange={event => setConfiguredValueId(event.target.value)}
                required
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              >
                {configuredValues.map(value => (
                  <option key={value.value_id} value={value.value_id}>
                    {value.name_snapshot}
                  </option>
                ))}
              </select>
            </div>
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-gray-700">
                XP que se acreditará solo a este valor
              </legend>
              <div className="flex gap-3">
                {([5, 15, 25] as const).map(amount => (
                  <label key={amount} className="flex items-center gap-2 rounded border px-3 py-2">
                    <input
                      type="radio"
                      name="configured-value-xp"
                      value={amount}
                      checked={configuredXPAmount === amount}
                      onChange={() => setConfiguredXPAmount(amount)}
                    />
                    {amount} XP
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <label
                htmlFor="configured-value-reason"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                Motivo (obligatorio)
              </label>
              <textarea
                id="configured-value-reason"
                value={configuredReason}
                onChange={event => setConfiguredReason(event.target.value)}
                minLength={3}
                maxLength={500}
                required
                rows={3}
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>
            <div>
              <label
                htmlFor="configured-value-comment"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                Comentario adicional (opcional)
              </label>
              <textarea
                id="configured-value-comment"
                value={configuredComment}
                onChange={event => setConfiguredComment(event.target.value)}
                maxLength={500}
                rows={2}
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>
            <p className="rounded bg-indigo-50 p-3 text-xs text-indigo-900">
              Este XP alimenta la evaluación del curso, no modifica XP total ni rankings.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowConfiguredValueModal(false);
                  setSelectedStudent(null);
                  setConfiguredReason('');
                  setConfiguredComment('');
                }}
                className="flex-1 rounded border px-4 py-2 text-gray-700 hover:bg-gray-50"
                disabled={loading}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 rounded bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                disabled={loading || configuredValues.length === 0}
              >
                {loading ? 'Otorgando…' : `Otorgar ${configuredXPAmount} XP`}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

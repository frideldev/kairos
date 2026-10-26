import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { Lightbulb, Heart, MessageSquare, Loader, Zap } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { InsigniaService } from '../../services/insignia.service';
import type { GrantManualXPData, BadgeType } from '../../types/soft-skill.types';
import { enrollmentService } from '../../services/enrollment.service';
import { userService } from '../../services/user.service';

interface Student {
  id: string;
  full_name: string;
  email: string;
}

export const ManualXPGrant: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const { userProfile } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingStudents, setLoadingStudents] = useState(true);

  // Modal states
  const [showInnovacionModal, setShowInnovacionModal] = useState(false);
  const [showResilienciaModal, setShowResilienciaModal] = useState(false);
  const [showProactividadModal, setShowProactividadModal] = useState(false);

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

  const handleGrantProactividad = async () => {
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
        skill_type: 'proactividad' as BadgeType,
        xp_amount: 5,
        granted_by: userProfile.id,
        recognition_reason: recognitionReason.trim() || undefined,
        comment: comment.trim() || undefined
      };

      await InsigniaService.grantManualBadge(data);

      alert('¡5 XP de Pro-actividad otorgados exitosamente! ✅ Suma al ranking');
      setShowProactividadModal(false);
      setComment('');
      setRecognitionReason('');
      setSelectedStudent(null);
    } catch (error) {
      console.error('Error granting proactividad XP:', error);
      alert('Error al otorgar XP');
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
          <li>• <strong className="text-green-700">⚡ Pro-actividad</strong>: Iniciativa y participación activa (5 XP) - <span className="font-bold text-green-700">¡Suma al ranking!</span></li>
          <li>• Los comentarios son <strong>opcionales</strong> pero ayudan a documentar</li>
        </ul>
      </div>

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
                
                <button
                  onClick={() => {
                    setSelectedStudent(student);
                    setShowProactividadModal(true);
                  }}
                  className="w-full bg-gradient-to-r from-green-500 to-green-600 text-white px-3 py-2 rounded-lg hover:from-green-600 hover:to-green-700 flex items-center justify-center gap-2 text-sm font-semibold shadow-md"
                >
                  <Zap className="w-4 h-4" />
                  ⚡ Pro-actividad (+5 XP al Ranking)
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

      {/* Pro-actividad Modal */}
      {showProactividadModal && selectedStudent && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
              <Zap className="w-6 h-6 text-green-500" />
              ⚡ Otorgar XP de Pro-actividad
            </h2>
            
            <p className="text-gray-700 mb-4">
              <strong>{selectedStudent.full_name}</strong>
            </p>

            {/* XP Fijo con destaque de ranking */}
            <div className="bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-300 rounded-lg p-4 mb-4">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <p className="font-bold text-green-900">Pro-actividad</p>
                  <p className="text-sm text-green-700">Iniciativa y participación activa</p>
                </div>
                <span className="text-3xl font-bold text-green-600">+5 XP</span>
              </div>
              <div className="mt-3 pt-3 border-t border-green-200">
                <p className="text-xs font-bold text-green-800 flex items-center gap-2">
                  <span className="text-base">✅</span>
                  Este XP SUMA AL RANKING (xp_total)
                </p>
              </div>
            </div>

            {/* Criterios */}
            <div className="bg-gray-50 rounded-lg p-3 mb-4">
              <p className="text-xs font-medium text-gray-700 mb-2">Reconoce cuando el estudiante:</p>
              <ul className="text-xs text-gray-600 space-y-1">
                <li>• Toma iniciativa en actividades de clase</li>
                <li>• Participa activamente en discusiones</li>
                <li>• Ayuda a compañeros sin que se lo pidan</li>
                <li>• Propone ideas o mejoras</li>
                <li>• Se adelanta a las tareas</li>
              </ul>
            </div>

            {/* Motivo Opcional */}
            <div className="mb-4">
              <label className="block text-sm font-medium mb-2">
                <MessageSquare className="w-4 h-4 inline mr-1" />
                Motivo (opcional)
              </label>
              <textarea
                value={recognitionReason}
                onChange={(e) => setRecognitionReason(e.target.value)}
                placeholder="¿Qué iniciativa o participación destacó?"
                className="w-full border rounded-lg px-3 py-2"
                rows={3}
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => {
                  setShowProactividadModal(false);
                  setRecognitionReason('');
                  setSelectedStudent(null);
                }}
                className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
                disabled={loading}
              >
                Cancelar
              </button>
              <button
                onClick={handleGrantProactividad}
                className="flex-1 px-4 py-2 bg-gradient-to-r from-green-500 to-green-600 text-white rounded-lg hover:from-green-600 hover:to-green-700 disabled:opacity-50 font-semibold"
                disabled={loading}
              >
                {loading ? 'Otorgando...' : '⚡ Otorgar 5 XP'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

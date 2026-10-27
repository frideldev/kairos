import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, GraduationCap, History, Search, UserRound } from 'lucide-react';
import { courseService } from '../../services/course.service';
import { studentAdministrationService } from '../../services/student-administration.service';
import { worldService } from '../../services/world.service';
import type { Course } from '../../types/course.types';
import type { Enrollment } from '../../types/enrollment.types';
import type { User } from '../../types/user.types';
import type { World } from '../../types/world.types';
import type { WorldMembership } from '../../types/world-membership.types';
import type { StudentAssociationAudit } from '../../services/student-administration.service';

type AssociationChange = {
  entity: 'world_membership' | 'course_enrollment';
  entityId: string;
  isActive: boolean;
  label: string;
};

const formatDate = (value?: { toDate: () => Date } | null) => {
  if (!value) return 'Sin registro';
  return value.toDate().toLocaleString('es');
};

export default function AdminStudents() {
  const [students, setStudents] = useState<User[]>([]);
  const [worldMemberships, setWorldMemberships] = useState<WorldMembership[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [duplicateEnrollmentUserIds, setDuplicateEnrollmentUserIds] = useState<string[]>([]);
  const [worlds, setWorlds] = useState<World[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [auditHistory, setAuditHistory] = useState<StudentAssociationAudit[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedWorld, setSelectedWorld] = useState('all');
  const [selectedCourse, setSelectedCourse] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [newWorldId, setNewWorldId] = useState('');
  const [newCourseId, setNewCourseId] = useState('');
  const [pendingChange, setPendingChange] = useState<AssociationChange | null>(null);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadData = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError('');
    try {
      const [overview, allWorlds, allCourses] = await Promise.all([
        studentAdministrationService.getOverview(),
        worldService.getAll([]),
        courseService.getAll([])
      ]);
      setStudents(overview.students);
      setWorldMemberships(overview.worldMemberships);
      setEnrollments(overview.enrollments);
      setDuplicateEnrollmentUserIds(overview.duplicateEnrollmentUserIds);
      setWorlds(allWorlds);
      setCourses(allCourses);
      setSelectedStudentId(current => current || overview.students[0]?.id || '');
    } catch (loadError) {
      console.error('Error al cargar la administración de estudiantes:', loadError);
      setError('No se pudieron cargar los estudiantes y sus asociaciones. Verifica tus permisos e inténtalo de nuevo.');
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    if (!selectedStudentId) {
      setAuditHistory([]);
      return;
    }
    let current = true;
    studentAdministrationService.getAuditHistory(selectedStudentId)
      .then(history => {
        if (current) setAuditHistory(history);
      })
      .catch(auditError => {
        console.error('Error al cargar el historial de asociaciones:', auditError);
        if (current) setError('No se pudo cargar el historial de cambios del estudiante.');
      });
    return () => {
      current = false;
    };
  }, [selectedStudentId, success]);

  const worldById = useMemo(
    () => new Map(worlds.map(world => [world.id, world])),
    [worlds]
  );
  const courseById = useMemo(
    () => new Map(courses.map(course => [course.id, course])),
    [courses]
  );
  const membershipsFor = (userId: string) =>
    worldMemberships.filter(membership => membership.user_id === userId);
  const enrollmentsFor = (userId: string) =>
    enrollments.filter(enrollment => enrollment.user_id === userId);

  const filteredStudents = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLocaleLowerCase();
    return students.filter(student => {
      const memberRecords = worldMemberships.filter(
        membership => membership.user_id === student.id
      );
      const courseRecords = enrollments.filter(enrollment =>
        enrollment.user_id === student.id && enrollment.is_active
      );
      const matchesSearch = !normalizedSearch ||
        student.name?.toLocaleLowerCase().includes(normalizedSearch) ||
        student.email?.toLocaleLowerCase().includes(normalizedSearch) ||
        student.id.toLocaleLowerCase().includes(normalizedSearch);
      const matchesStatus = selectedStatus === 'all' ||
        (selectedStatus === 'active' ? student.is_active : !student.is_active);
      const matchesWorld = selectedWorld === 'all' ||
        (selectedWorld === 'none'
          ? !memberRecords.some(membership => membership.is_active)
          : memberRecords.some(membership =>
              membership.world_id === selectedWorld && membership.is_active
            ));
      const matchesCourse = selectedCourse === 'all' ||
        (selectedCourse === 'none'
          ? courseRecords.length === 0
          : courseRecords.some(enrollment => enrollment.course_id === selectedCourse));
      return Boolean(matchesSearch && matchesStatus && matchesWorld && matchesCourse);
    });
  }, [
    students,
    worldMemberships,
    enrollments,
    searchTerm,
    selectedStatus,
    selectedWorld,
    selectedCourse
  ]);

  const selectedStudent = students.find(student => student.id === selectedStudentId) ?? null;
  const selectedMemberships = selectedStudent ? membershipsFor(selectedStudent.id) : [];
  const selectedEnrollments = selectedStudent ? enrollmentsFor(selectedStudent.id) : [];
  const activeSelectedWorlds = new Set(
    selectedMemberships.filter(membership => membership.is_active)
      .map(membership => membership.world_id)
  );
  const activeSelectedCourses = new Set(
    selectedEnrollments.filter(enrollment => enrollment.is_active)
      .map(enrollment => enrollment.course_id)
  );
  const associationWarnings = selectedStudent
    ? [
        !selectedStudent.name?.trim() && 'Perfil sin nombre',
        !selectedStudent.email?.trim() && 'Perfil sin correo',
        selectedStudent.is_active && activeSelectedWorlds.size === 0 &&
          'Cuenta activa sin membresía de mundo',
        selectedStudent.world_id &&
          !selectedMemberships.some(membership =>
            membership.world_id === selectedStudent.world_id && membership.is_active
          ) && 'El mundo del perfil legado no coincide con una membresía activa',
        duplicateEnrollmentUserIds.includes(selectedStudent.id) &&
          'Hay matrículas activas repetidas para al menos un curso',
        [...activeSelectedCourses].some(courseId => !courseById.has(courseId)) &&
          'Hay matrículas activas que apuntan a cursos inexistentes'
      ].filter((warning): warning is string => Boolean(warning))
    : [];

  const openChangeDialog = (change: AssociationChange) => {
    setPendingChange(change);
    setReason('');
    setError('');
    setSuccess('');
  };

  const saveAssociationChange = async () => {
    if (!pendingChange || !selectedStudent) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      if (pendingChange.entity === 'world_membership') {
        await studentAdministrationService.setWorldMembershipActive(
          selectedStudent.id,
          pendingChange.entityId,
          pendingChange.isActive,
          reason
        );
      } else {
        await studentAdministrationService.setCourseEnrollmentActive(
          selectedStudent.id,
          pendingChange.entityId,
          pendingChange.isActive,
          reason
        );
      }
      setPendingChange(null);
      setSuccess('La asociación se actualizó y el cambio quedó registrado en el historial.');
      await loadData(false);
    } catch (saveError) {
      console.error('Error al actualizar la asociación del estudiante:', saveError);
      setError(saveError instanceof Error
        ? saveError.message
        : 'No se pudo actualizar la asociación. Inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-primary-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Administración de estudiantes</h1>
        <p className="mt-2 text-gray-600 dark:text-gray-300">
          Busca perfiles, revisa asociaciones y corrige membresías y matrículas con motivo auditado.
        </p>
      </header>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </div>
      )}
      {success && (
        <div role="status" className="rounded-lg border border-green-200 bg-green-50 p-4 text-green-800 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200">
          {success}
        </div>
      )}

      <section aria-label="Filtros de estudiantes" className="grid grid-cols-1 gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-900 md:grid-cols-2 xl:grid-cols-4">
        <label className="xl:col-span-2">
          <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200">
            <Search aria-hidden="true" className="mr-2 inline h-4 w-4" />
            Buscar por nombre, correo o UID
          </span>
          <input
            value={searchTerm}
            onChange={event => setSearchTerm(event.target.value)}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
            placeholder="Escribe para buscar"
          />
        </label>
        <label>
          <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200">Estado</span>
          <select value={selectedStatus} onChange={event => setSelectedStatus(event.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-600 dark:bg-gray-800">
            <option value="all">Todos</option>
            <option value="active">Activos</option>
            <option value="inactive">Inactivos</option>
          </select>
        </label>
        <label>
          <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200">Mundo</span>
          <select value={selectedWorld} onChange={event => setSelectedWorld(event.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-600 dark:bg-gray-800">
            <option value="all">Todos los mundos</option>
            <option value="none">Sin membresía activa</option>
            {worlds.map(world => <option key={world.id} value={world.id}>{world.name}</option>)}
          </select>
        </label>
        <label className="xl:col-span-2">
          <span className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-200">Curso</span>
          <select value={selectedCourse} onChange={event => setSelectedCourse(event.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-600 dark:bg-gray-800">
            <option value="all">Todos los cursos</option>
            <option value="none">Sin matrícula activa</option>
            {courses.map(course => (
              <option key={course.id} value={course.id}>
                {course.name} · {worldById.get(course.world_id)?.name ?? 'Mundo desconocido'}
              </option>
            ))}
          </select>
        </label>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(18rem,0.8fr)_minmax(0,1.7fr)]">
        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-900">
          <div className="border-b border-gray-200 px-4 py-3 dark:border-gray-700">
            <h2 className="font-semibold text-gray-900 dark:text-white">Estudiantes ({filteredStudents.length})</h2>
          </div>
          <div className="max-h-[42rem] overflow-y-auto">
            {filteredStudents.length === 0 ? (
              <p className="p-6 text-sm text-gray-600 dark:text-gray-300">No hay estudiantes que coincidan con los filtros.</p>
            ) : filteredStudents.map(student => (
              <button
                key={student.id}
                type="button"
                onClick={() => setSelectedStudentId(student.id)}
                aria-pressed={selectedStudentId === student.id}
                className={`w-full border-b border-gray-100 px-4 py-3 text-left hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500 dark:border-gray-800 dark:hover:bg-gray-800 ${
                  selectedStudentId === student.id ? 'bg-primary-50 dark:bg-primary-950/40' : ''
                }`}
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-gray-900 dark:text-white">{student.name || 'Sin nombre'}</span>
                    <span className="block truncate text-sm text-gray-600 dark:text-gray-300">{student.email || 'Sin correo'}</span>
                    <span className="mt-1 block truncate text-xs text-gray-500 dark:text-gray-400">UID: {student.id}</span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2 py-1 text-xs ${
                    student.is_active
                      ? 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200'
                      : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
                  }`}>{student.is_active ? 'Activo' : 'Inactivo'}</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        {selectedStudent ? (
          <section className="space-y-5">
            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-900">
              <div className="flex items-start gap-3">
                <UserRound aria-hidden="true" className="mt-1 h-6 w-6 text-primary-600" />
                <div className="min-w-0 flex-1">
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-white">{selectedStudent.name || 'Perfil sin nombre'}</h2>
                  <p className="break-all text-sm text-gray-600 dark:text-gray-300">{selectedStudent.email || 'Sin correo registrado'}</p>
                  <p className="mt-1 break-all font-mono text-xs text-gray-500 dark:text-gray-400">UID: {selectedStudent.id}</p>
                </div>
                <span className="rounded-full bg-primary-50 px-3 py-1 text-sm font-medium text-primary-700 dark:bg-primary-900/40 dark:text-primary-200">
                  {selectedStudent.xp_total ?? 0} XP
                </span>
              </div>
              <dl className="mt-4 grid gap-3 border-t border-gray-100 pt-4 text-sm dark:border-gray-800 sm:grid-cols-2">
                <div><dt className="text-gray-500 dark:text-gray-400">Cuenta creada</dt><dd className="text-gray-900 dark:text-white">{formatDate(selectedStudent.created_at)}</dd></div>
                <div><dt className="text-gray-500 dark:text-gray-400">Última actualización</dt><dd className="text-gray-900 dark:text-white">{formatDate(selectedStudent.updated_at)}</dd></div>
              </dl>
              {associationWarnings.length > 0 && (
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/30">
                  <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
                    <AlertTriangle aria-hidden="true" className="h-4 w-4" /> Revisar asociaciones
                  </p>
                  <ul className="list-inside list-disc text-sm text-amber-900 dark:text-amber-200">
                    {associationWarnings.map(warning => <li key={warning}>{warning}</li>)}
                  </ul>
                </div>
              )}
            </div>

            <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-900">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-semibold text-gray-900 dark:text-white">Membresías de mundo</h3>
                <div className="flex w-full gap-2 sm:w-auto">
                  <select aria-label="Mundo para agregar" value={newWorldId} onChange={event => setNewWorldId(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-2 py-2 text-sm dark:border-gray-600 dark:bg-gray-800 sm:w-56">
                    <option value="">Selecciona un mundo</option>
                    {worlds.filter(world => world.is_active && !activeSelectedWorlds.has(world.id)).map(world => <option key={world.id} value={world.id}>{world.name}</option>)}
                  </select>
                  <button type="button" disabled={!newWorldId} onClick={() => {
                    const world = worldById.get(newWorldId);
                    if (world) openChangeDialog({ entity: 'world_membership', entityId: world.id, isActive: true, label: world.name });
                  }} className="rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50">Agregar</button>
                </div>
              </div>
              <div className="mt-3 space-y-2">
                {selectedMemberships.length === 0 && <p className="text-sm text-gray-600 dark:text-gray-300">Sin membresías registradas.</p>}
                {selectedMemberships.map(membership => {
                  const worldId = membership.id.split('/')[0];
                  const world = worldById.get(membership.world_id || worldId);
                  return (
                    <div key={membership.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-gray-50 p-3 dark:bg-gray-800">
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">{world?.name ?? `Mundo ${membership.world_id || worldId}`}</p>
                        <p className="text-xs text-gray-600 dark:text-gray-300">{membership.is_active ? 'Activa' : 'Inactiva'}</p>
                      </div>
                      <button type="button" onClick={() => openChangeDialog({
                        entity: 'world_membership',
                        entityId: membership.world_id || worldId,
                        isActive: !membership.is_active,
                        label: world?.name ?? worldId
                      })} className="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-800 hover:bg-white dark:border-gray-600 dark:text-gray-100 dark:hover:bg-gray-700">
                        {membership.is_active ? 'Quitar' : 'Reactivar'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-900">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-semibold text-gray-900 dark:text-white">Cursos inscritos</h3>
                <div className="flex w-full gap-2 sm:w-auto">
                  <select aria-label="Curso para matricular" value={newCourseId} onChange={event => setNewCourseId(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-2 py-2 text-sm dark:border-gray-600 dark:bg-gray-800 sm:w-64">
                    <option value="">Selecciona un curso</option>
                    {courses.filter(course => course.is_active && !activeSelectedCourses.has(course.id)).map(course => (
                      <option key={course.id} value={course.id}>
                        {course.name} · {worldById.get(course.world_id)?.name ?? 'Mundo desconocido'}
                      </option>
                    ))}
                  </select>
                  <button type="button" disabled={!newCourseId} onClick={() => {
                    const course = courseById.get(newCourseId);
                    if (course) openChangeDialog({ entity: 'course_enrollment', entityId: course.id, isActive: true, label: course.name });
                  }} className="rounded-lg bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50">Matricular</button>
                </div>
              </div>
              <div className="mt-3 space-y-2">
                {selectedEnrollments.length === 0 && <p className="text-sm text-gray-600 dark:text-gray-300">Sin matrículas registradas.</p>}
                {selectedEnrollments.map(enrollment => {
                  const course = courseById.get(enrollment.course_id);
                  return (
                    <div key={`${enrollment.course_id}/${enrollment.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-gray-50 p-3 dark:bg-gray-800">
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">{course?.name ?? `Curso ${enrollment.course_id}`}</p>
                        <p className="text-xs text-gray-600 dark:text-gray-300">
                          {worldById.get(course?.world_id ?? '')?.name ?? 'Mundo desconocido'} · {enrollment.is_active ? 'Activa' : 'Inactiva'}
                        </p>
                      </div>
                      <button type="button" onClick={() => openChangeDialog({
                        entity: 'course_enrollment',
                        entityId: enrollment.course_id,
                        isActive: !enrollment.is_active,
                        label: course?.name ?? enrollment.course_id
                      })} className="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-800 hover:bg-white dark:border-gray-600 dark:text-gray-100 dark:hover:bg-gray-700">
                        {enrollment.is_active ? 'Quitar' : 'Reactivar'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-700 dark:bg-gray-900">
              <h3 className="flex items-center gap-2 font-semibold text-gray-900 dark:text-white">
                <History aria-hidden="true" className="h-5 w-5" /> Historial de cambios
              </h3>
              {auditHistory.length === 0 ? (
                <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">No hay cambios administrativos registrados.</p>
              ) : (
                <ol className="mt-3 space-y-3">
                  {auditHistory.map(entry => (
                    <li key={entry.id} className="rounded-lg bg-gray-50 p-3 text-sm dark:bg-gray-800">
                      <p className="font-medium text-gray-900 dark:text-white">
                        {entry.action === 'activated' ? 'Activó' : 'Desactivó'} {entry.entity_type === 'world_membership' ? 'una membresía de mundo' : 'una matrícula'}
                      </p>
                      <p className="mt-1 text-gray-700 dark:text-gray-200">{entry.reason}</p>
                      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        Admin UID: {entry.actor_uid} · {formatDate(entry.changed_at)}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
              <p className="flex items-center gap-2 font-semibold"><GraduationCap aria-hidden="true" className="h-4 w-4" /> Invitaciones pendientes</p>
              <p className="mt-1">El proyecto todavía no tiene un modelo de invitaciones para consultar desde esta vista. Se integrará cuando se implemente el flujo de la Fase 3.</p>
            </div>
          </section>
        ) : (
          <div className="flex min-h-64 items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
            Selecciona un estudiante para revisar su perfil y asociaciones.
          </div>
        )}
      </div>

      {pendingChange && selectedStudent && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="association-dialog-title" className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-gray-900">
            <h2 id="association-dialog-title" className="text-xl font-semibold text-gray-900 dark:text-white">
              {pendingChange.isActive ? 'Confirmar asociación' : 'Confirmar retiro'}
            </h2>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
              {pendingChange.isActive ? 'Se activará' : 'Se desactivará'} {pendingChange.entity === 'world_membership' ? 'la membresía del mundo' : 'la matrícula del curso'} <strong>{pendingChange.label}</strong> para {selectedStudent.name || selectedStudent.email}.
              {' '}No se eliminarán el perfil, el XP ni el progreso histórico.
            </p>
            <label className="mt-4 block">
              <span className="mb-1 block text-sm font-medium text-gray-800 dark:text-gray-200">Motivo (obligatorio)</span>
              <textarea
                autoFocus
                value={reason}
                onChange={event => setReason(event.target.value)}
                rows={3}
                minLength={3}
                maxLength={500}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
                placeholder="Describe brevemente por qué se realiza este cambio"
              />
            </label>
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" disabled={saving} onClick={() => setPendingChange(null)} className="rounded-lg border border-gray-300 px-4 py-2 text-gray-800 dark:border-gray-600 dark:text-gray-100">Cancelar</button>
              <button type="button" disabled={saving || reason.trim().length < 3} onClick={() => void saveAssociationChange()} className="rounded-lg bg-primary-600 px-4 py-2 font-medium text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50">
                {saving ? 'Guardando…' : 'Confirmar cambio'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

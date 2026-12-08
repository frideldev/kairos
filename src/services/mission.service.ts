import {
  addDoc,
  collection,
  collectionGroup,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  QueryConstraint,
  Timestamp,
  deleteField,
  setDoc,
  writeBatch
} from 'firebase/firestore';
import { db, missionsCollection, serverTimestamp, toTimestamp } from '../config/firebase';
import { courseMembershipService } from './course-membership.service';
import type {
  Mission,
  MissionAudience,
  CreateMission,
  UpdateMission
} from '../types/mission.types';

const ASSIGNEES = 'assignees';

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === 'string');
}

export const missionService = {
  // Create
  async create(data: CreateMission, deferAudiencePublication = false): Promise<string> {
    const audienceType = data.audience_type ?? 'course';
    const assignedStudentIds = this.validateAudience(
      audienceType,
      data.assigned_student_ids ?? []
    );
    const missionFields: Partial<CreateMission> = { ...data };
    delete missionFields.assigned_student_ids;
    const missionData = {
      ...missionFields,
      end_time: toTimestamp(data.end_time),
      audience_type: audienceType,
      audience_ready: false,
      ...(audienceType === 'selected'
        ? { pending_student_ids: assignedStudentIds }
        : {}),
      is_secret: data.is_secret ?? false,
      syndicate_xp: data.syndicate_xp ?? true,
      is_active: data.is_active ?? true,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp()
    };
    const docRef = await addDoc(missionsCollection, missionData);
    if (!deferAudiencePublication) {
      await this.publishAudience(docRef.id, data.course_id, audienceType, assignedStudentIds);
    }
    return docRef.id;
  },

  // Read
  async getById(id: string): Promise<Mission | null> {
    const docRef = doc(missionsCollection, id);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() } as Mission;
    }
    return null;
  },

  async getForStudent(id: string, studentId: string): Promise<Mission | null> {
    const mission = await this.getById(id);
    if (!mission) return null;

    const audienceType = mission.audience_type ?? 'course';
    let isAssigned = audienceType === 'course';
    if (audienceType === 'selected') {
      const assignment = await getDoc(doc(
        db,
        'missions',
        id,
        ASSIGNEES,
        studentId
      ));
      isAssigned = assignment.exists() &&
        assignment.data().student_id === studentId &&
        assignment.data().audience_ready === true;
    }

    return {
      ...mission,
      student_can_submit:
        isAssigned && mission.audience_ready !== false && mission.is_active
    };
  },

  async getAll(constraints: QueryConstraint[] = []): Promise<Mission[]> {
    const q = query(missionsCollection, ...constraints);
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Mission));
  },

  async getByCourseId(courseId: string): Promise<Mission[]> {
    // Obtener misiones sin ordenar para evitar problemas con índices compuestos
    const missions = await this.getAll([
      where('course_id', '==', courseId),
      where('is_active', '==', true)
    ]);
    // Ordenar en memoria
    return missions.sort((a, b) => {
      const timeA = a.end_time?.toDate?.()?.getTime() || 0;
      const timeB = b.end_time?.toDate?.()?.getTime() || 0;
      return timeB - timeA; // desc
    });
  },

  async getActiveByCourseId(courseId: string): Promise<Mission[]> {
    const now = new Date();
    // Obtener misiones y filtrar/ordenar en memoria
    const missions = await this.getAll([
      where('course_id', '==', courseId),
      where('is_active', '==', true)
    ]);
    return missions
      .filter(m => {
        const endTime = m.end_time?.toDate?.();
        return endTime && endTime > now;
      })
      .sort((a, b) => {
        const timeA = a.end_time?.toDate?.()?.getTime() || 0;
        const timeB = b.end_time?.toDate?.()?.getTime() || 0;
        return timeA - timeB; // asc
      });
  },

  async getStudentVisibleByCourseId(
    courseId: string,
    studentId: string,
    historicalMissionIds: string[] = []
  ): Promise<Mission[]> {
    const courseAudienceQuery = query(
      missionsCollection,
      where('course_id', '==', courseId),
      where('audience_type', '==', 'course'),
      where('audience_ready', '==', true)
    );
    const assignmentsQuery = query(
      collectionGroup(db, ASSIGNEES),
      where('activity_type', '==', 'mission'),
      where('course_id', '==', courseId),
      where('student_id', '==', studentId),
      where('is_active', '==', true),
      where('audience_ready', '==', true)
    );
    const formerAssignmentsQuery = query(
      collectionGroup(db, ASSIGNEES),
      where('activity_type', '==', 'mission'),
      where('course_id', '==', courseId),
      where('student_id', '==', studentId),
      where('is_active', '==', false),
      where('audience_ready', '==', true)
    );
    const [courseMissions, assignments, formerAssignments] = await Promise.all([
      getDocs(courseAudienceQuery),
      getDocs(assignmentsQuery),
      getDocs(formerAssignmentsQuery)
    ]);

    const missions = new Map<string, Mission>();
    courseMissions.docs.forEach(snapshot => {
      missions.set(snapshot.id, {
        id: snapshot.id,
        ...snapshot.data(),
        student_can_submit: snapshot.data().is_active === true
      } as Mission);
    });

    const activeAssignedIds = assignments.docs.map(snapshot =>
      snapshot.data().mission_id as string
    );
    const historicalIds = new Set(historicalMissionIds);
    const formerAssignedIds = formerAssignments.docs
      .map(snapshot => snapshot.data().mission_id as string)
      .filter(id => historicalIds.has(id));
    const assignedIds = [...new Set([...activeAssignedIds, ...formerAssignedIds])];
    const assignedMissions = await Promise.all(
      assignedIds.map(id => this.getForStudent(id, studentId))
    );
    assignedMissions.forEach(mission => {
      if (mission?.course_id === courseId) {
        missions.set(mission.id, mission);
      }
    });

    return [...missions.values()];
  },

  async getAssignedStudentIds(missionId: string): Promise<string[]> {
    const missionSnapshot = await getDoc(doc(db, 'missions', missionId));
    if (!missionSnapshot.exists()) throw new Error('Misión no encontrada.');
    if (missionSnapshot.data().audience_ready === false) {
      return missionSnapshot.data().pending_student_ids ?? [];
    }
    const assignmentQuery = query(
      collection(db, 'missions', missionId, ASSIGNEES),
      where('is_active', '==', true),
      where('audience_ready', '==', true)
    );
    const assignments = await getDocs(assignmentQuery);
    return assignments.docs.map(assignment => assignment.data().student_id as string);
  },

  /**
   * Devuelve las misiones asignadas a una etapa específica.
   */
  async getByStageId(stageId: string): Promise<Mission[]> {
    const missions = await this.getAll([
      where('stage_id', '==', stageId),
      where('is_active', '==', true)
    ]);
    return missions.sort((a, b) => {
      const timeA = a.start_time?.toDate?.()?.getTime() || 0;
      const timeB = b.start_time?.toDate?.()?.getTime() || 0;
      return timeA - timeB; // asc por fecha de inicio
    });
  },

  /**
   * Devuelve las misiones de un curso que NO tienen etapa asignada (legacy/sin etapa).
   */
  async getUnstagedByCourseId(courseId: string): Promise<Mission[]> {
    const missions = await this.getAll([
      where('course_id', '==', courseId),
      where('is_active', '==', true)
    ]);
    return missions
      .filter(m => !m.stage_id)
      .sort((a, b) => {
        const timeA = a.end_time?.toDate?.()?.getTime() || 0;
        const timeB = b.end_time?.toDate?.()?.getTime() || 0;
        return timeB - timeA; // desc
      });
  },

  async getByWorldId(worldId: string): Promise<Mission[]> {
    // Obtener misiones sin ordenar para evitar problemas con índices compuestos
    const missions = await this.getAll([
      where('world_id', '==', worldId),
      where('is_active', '==', true)
    ]);
    // Ordenar en memoria
    return missions.sort((a, b) => {
      const timeA = a.end_time?.toDate?.()?.getTime() || 0;
      const timeB = b.end_time?.toDate?.()?.getTime() || 0;
      return timeB - timeA; // desc
    });
  },

  // Update
  async update(
    id: string,
    data: UpdateMission,
    deferAudiencePublication = false
  ): Promise<void> {
    const docRef = doc(missionsCollection, id);
    const {
      audience_type: requestedAudienceType,
      assigned_student_ids: requestedStudentIds,
      ...missionFields
    } = data;
    const hasAudienceUpdate =
      requestedAudienceType !== undefined || requestedStudentIds !== undefined;
    const updateData: Record<string, unknown> = {
      ...missionFields,
      updated_at: serverTimestamp()
    };
    if (data.end_time) {
      updateData.end_time = toTimestamp(data.end_time);
    }

    if (hasAudienceUpdate) {
      const missionSnapshot = await getDoc(docRef);
      if (!missionSnapshot.exists()) throw new Error('Misión no encontrada');
      const courseId = missionSnapshot.data().course_id as string;
      const audienceType = requestedAudienceType ??
        (missionSnapshot.data().audience_type as MissionAudience | undefined) ??
        'course';
      const previousAudienceType =
        missionSnapshot.data().audience_type as MissionAudience | undefined;
      const assignedStudentIds = this.validateAudience(
        audienceType,
        requestedStudentIds ?? (
          audienceType === 'selected'
            ? await this.getAssignedStudentIds(id)
            : []
        )
      );
      const formerStudentIds =
        audienceType === 'selected' &&
        (previousAudienceType === undefined || previousAudienceType === 'course')
          ? (await courseMembershipService.getActiveForCourse(courseId))
            .map(membership => membership.user_id)
          : [];
      updateData.audience_type = audienceType;
      updateData.audience_ready = false;
      if (audienceType === 'selected') {
        updateData.pending_student_ids = assignedStudentIds;
      } else {
        updateData.pending_student_ids = deleteField();
      }
      updateData.pending_former_student_ids = formerStudentIds.length > 0
        ? formerStudentIds
        : deleteField();
      await updateDoc(docRef, updateData);
      if (!deferAudiencePublication) {
        await this.publishAudience(
          id,
          courseId,
          audienceType,
          assignedStudentIds,
          formerStudentIds
        );
      }
      return;
    }

    await updateDoc(docRef, updateData);
  },

  async publishAudience(
    missionId: string,
    courseId: string,
    audienceType: MissionAudience,
    studentIds: string[],
    formerStudentIds: string[] = []
  ): Promise<void> {
    const assignedStudentIds = this.validateAudience(audienceType, studentIds);
    const missionRef = doc(db, 'missions', missionId);
    const missionSnapshot = await getDoc(missionRef);
    if (!missionSnapshot.exists()) throw new Error('Misión no encontrada.');
    const pendingFormerIds = missionSnapshot.data().pending_former_student_ids;
    if (pendingFormerIds !== undefined && !isStringArray(pendingFormerIds)) {
      throw new Error('La lista de estudiantes anteriores no es válida.');
    }
    const formerIds: string[] = formerStudentIds.length > 0
      ? formerStudentIds
      : pendingFormerIds ?? [];
    const assignmentsRef = collection(db, 'missions', missionId, ASSIGNEES);
    const existingAssignments = await getDocs(assignmentsRef);
    const desiredStudents = new Set(assignedStudentIds);
    const existingStudentIds = new Set<string>();

    for (const assignment of existingAssignments.docs) {
      const studentId = assignment.data().student_id as string;
      existingStudentIds.add(studentId);
      const shouldBeActive = audienceType === 'selected' &&
        desiredStudents.has(studentId);
      const current = assignment.data();
      if (
        current.is_active !== shouldBeActive ||
        (shouldBeActive && current.audience_ready !== false)
      ) {
        await updateDoc(assignment.ref, {
          is_active: shouldBeActive,
          ...(shouldBeActive ? { audience_ready: false } : {}),
          updated_at: Timestamp.now()
        });
      }
    }

    if (audienceType === 'selected') {
      for (const studentId of desiredStudents) {
        if (existingStudentIds.has(studentId)) continue;
        await setDoc(doc(assignmentsRef, studentId), {
          activity_type: 'mission',
          mission_id: missionId,
          course_id: courseId,
          student_id: studentId,
          is_active: true,
          audience_ready: false,
          assigned_at: Timestamp.now(),
          updated_at: Timestamp.now()
        });
      }
    }

    await updateDoc(missionRef, {
      audience_ready: true,
      pending_student_ids: deleteField(),
      pending_former_student_ids: deleteField(),
      updated_at: Timestamp.now()
    });

    if (audienceType === 'selected') {
      for (let offset = 0; offset < assignedStudentIds.length; offset += 400) {
        const batch = writeBatch(db);
        assignedStudentIds.slice(offset, offset + 400).forEach(studentId => {
          batch.update(doc(assignmentsRef, studentId), {
            audience_ready: true,
            updated_at: Timestamp.now()
          });
        });
        await batch.commit();
      }

      const formerStudents = [...new Set(formerIds)]
        .filter(studentId => !desiredStudents.has(studentId) &&
          !existingStudentIds.has(studentId));
      for (let offset = 0; offset < formerStudents.length; offset += 400) {
        const batch = writeBatch(db);
        formerStudents.slice(offset, offset + 400).forEach(studentId => {
          batch.set(doc(assignmentsRef, studentId), {
            activity_type: 'mission',
            mission_id: missionId,
            course_id: courseId,
            student_id: studentId,
            is_active: false,
            audience_ready: true,
            assigned_at: Timestamp.now(),
            updated_at: Timestamp.now()
          });
        });
        await batch.commit();
      }
    }
  },

  validateAudience(
    audienceType: MissionAudience,
    studentIds: string[]
  ): string[] {
    const uniqueStudentIds = [...new Set(studentIds)];
    if (audienceType === 'selected' && uniqueStudentIds.length === 0) {
      throw new Error('Selecciona al menos un estudiante para una misión individual.');
    }
    if (uniqueStudentIds.some(id => !id.trim())) {
      throw new Error('La lista de estudiantes asignados no es válida.');
    }
    return uniqueStudentIds;
  },

  // Soft delete
  async softDelete(id: string): Promise<void> {
    await this.update(id, { is_active: false });
  },

  // Hard delete
  async delete(id: string): Promise<void> {
    const docRef = doc(missionsCollection, id);
    await deleteDoc(docRef);
  }
};

import {
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  collection,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  QueryConstraint,
  collectionGroup,
  Timestamp,
  deleteField,
  setDoc,
  writeBatch
} from 'firebase/firestore';
import { db, tasksCollection, serverTimestamp } from '../config/firebase';
import type {
  Task,
  TaskAudience,
  CreateTask,
  UpdateTask
} from '../types/task.types';

const ASSIGNEES = 'assignees';

export const taskService = {
  // Create
  async create(data: CreateTask, deferAudiencePublication = false): Promise<string> {
    const audienceType = data.audience_type ?? 'inherit';
    const assignedStudentIds = this.validateAudience(
      audienceType,
      data.assigned_student_ids ?? []
    );
    const missionSnapshot = await getDoc(doc(db, 'missions', data.mission_id));
    if (!missionSnapshot.exists()) throw new Error('La misión de la tarea no existe.');
    const courseId = missionSnapshot.data().course_id;
    if (typeof courseId !== 'string' || !courseId) {
      throw new Error('La misión no pertenece a un curso válido.');
    }
    const taskFields: Partial<CreateTask> = { ...data };
    delete taskFields.assigned_student_ids;
    const taskData = {
      ...taskFields,
      course_id: courseId,
      audience_type: audienceType,
      audience_ready: false,
      ...(audienceType === 'selected'
        ? { pending_student_ids: assignedStudentIds }
        : {}),
      created_at: serverTimestamp(),
      updated_at: serverTimestamp()
    };
    const docRef = await addDoc(tasksCollection, taskData);
    if (!deferAudiencePublication) {
      await this.publishAudience(
        docRef.id,
        data.mission_id,
        courseId,
        audienceType,
        assignedStudentIds
      );
    }
    return docRef.id;
  },

  // Create multiple tasks
  async createBatch(tasks: CreateTask[]): Promise<string[]> {
    const promises = tasks.map(task => this.create(task));
    return Promise.all(promises);
  },

  // Read
  async getById(id: string): Promise<Task | null> {
    const docRef = doc(tasksCollection, id);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() } as Task;
    }
    return null;
  },

  async getAll(constraints: QueryConstraint[] = []): Promise<Task[]> {
    const q = query(tasksCollection, ...constraints);
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task));
  },

  async getByMissionId(missionId: string): Promise<Task[]> {
    return this.getAll([
      where('mission_id', '==', missionId),
      orderBy('order', 'asc')
    ]);
  },

  async getVisibleForStudent(
    missionId: string,
    courseId: string,
    studentId: string,
    historicalTaskIds: string[] = [],
    missionCanSubmit = true
  ): Promise<Task[]> {
    const inheritedTasksQuery = query(
      tasksCollection,
      where('mission_id', '==', missionId),
      where('audience_type', '==', 'inherit'),
      where('audience_ready', '==', true)
    );
    const selectedAssignmentsQuery = query(
      collectionGroup(db, ASSIGNEES),
      where('activity_type', '==', 'task'),
      where('mission_id', '==', missionId),
      where('course_id', '==', courseId),
      where('student_id', '==', studentId),
      where('is_active', '==', true),
      where('audience_ready', '==', true)
    );
    const formerAssignmentsQuery = query(
      collectionGroup(db, ASSIGNEES),
      where('activity_type', '==', 'task'),
      where('mission_id', '==', missionId),
      where('course_id', '==', courseId),
      where('student_id', '==', studentId),
      where('is_active', '==', false),
      where('audience_ready', '==', true)
    );
    const [inheritedTasks, selectedAssignments, formerAssignments] =
      await Promise.all([
        getDocs(inheritedTasksQuery),
        getDocs(selectedAssignmentsQuery),
        getDocs(formerAssignmentsQuery)
      ]);
    const result = new Map<string, Task>();
    inheritedTasks.docs.forEach(snapshot => {
      result.set(snapshot.id, {
        id: snapshot.id,
        ...snapshot.data(),
        student_can_submit: missionCanSubmit
      } as Task);
    });

    const historyTaskIdSet = new Set(historicalTaskIds);
    const assignedTaskIds = [
      ...selectedAssignments.docs.map(snapshot => snapshot.data().task_id as string),
      ...formerAssignments.docs
        .map(snapshot => snapshot.data().task_id as string)
        .filter(taskId => historyTaskIdSet.has(taskId))
    ];
    const selectedTasks = await this.getByIds([...new Set(assignedTaskIds)]);
    const activeTaskIds = new Set(
      selectedAssignments.docs.map(snapshot => snapshot.data().task_id as string)
    );
    selectedTasks.forEach(task => {
      if (task.mission_id === missionId) {
        result.set(task.id, {
          ...task,
          student_can_submit:
            missionCanSubmit &&
            activeTaskIds.has(task.id) &&
            task.is_active
        });
      }
    });

    const historicalIds = new Set(historicalTaskIds);
    return [...result.values()]
      .filter(task => task.is_active || historicalIds.has(task.id))
      .sort((left, right) => left.order - right.order);
  },

  async getByWorldId(worldId: string): Promise<Task[]> {
    return this.getAll([where('world_id', '==', worldId)]);
  },

  // Update
  async update(
    id: string,
    data: UpdateTask,
    deferAudiencePublication = false
  ): Promise<void> {
    const docRef = doc(tasksCollection, id);
    const {
      audience_type: requestedAudienceType,
      assigned_student_ids: requestedStudentIds,
      ...taskFields
    } = data;
    const hasAudienceUpdate =
      requestedAudienceType !== undefined || requestedStudentIds !== undefined;
    const updateData: Record<string, unknown> = {
      ...taskFields,
      updated_at: serverTimestamp()
    };

    if (hasAudienceUpdate) {
      const taskSnapshot = await getDoc(docRef);
      if (!taskSnapshot.exists()) throw new Error('Tarea no encontrada.');
      const task = taskSnapshot.data();
      const audienceType = requestedAudienceType ??
        (task.audience_type as TaskAudience | undefined) ??
        'inherit';
      const assignedStudentIds = this.validateAudience(
        audienceType,
        requestedStudentIds ?? (
          audienceType === 'selected'
            ? await this.getAssignedStudentIds(id)
            : []
        )
      );
      updateData.audience_type = audienceType;
      updateData.audience_ready = false;
      updateData.pending_student_ids = audienceType === 'selected'
        ? assignedStudentIds
        : deleteField();
      await updateDoc(docRef, updateData);
      if (!deferAudiencePublication) {
        await this.publishAudience(
          id,
          task.mission_id as string,
          task.course_id as string,
          audienceType,
          assignedStudentIds
        );
      }
      return;
    }

    await updateDoc(docRef, {
      ...updateData
    });
  },

  async archive(id: string): Promise<void> {
    const taskRef = doc(tasksCollection, id);
    const taskSnapshot = await getDoc(taskRef);
    if (!taskSnapshot.exists()) throw new Error('Tarea no encontrada.');
    const task = taskSnapshot.data();
    if (task.audience_type) {
      await updateDoc(taskRef, {
        is_active: false,
        updated_at: serverTimestamp()
      });
      return;
    }

    const missionSnapshot = await getDoc(doc(db, 'missions', task.mission_id));
    if (!missionSnapshot.exists()) {
      throw new Error('No se puede archivar la tarea porque su misión no existe.');
    }
    await updateDoc(taskRef, {
      course_id: missionSnapshot.data().course_id,
      audience_type: 'inherit',
      audience_ready: true,
      is_active: false,
      updated_at: serverTimestamp()
    });
  },

  async getAssignedStudentIds(taskId: string): Promise<string[]> {
    const taskSnapshot = await getDoc(doc(db, 'tasks', taskId));
    if (!taskSnapshot.exists()) throw new Error('Tarea no encontrada.');
    if (taskSnapshot.data().audience_ready === false) {
      return taskSnapshot.data().pending_student_ids ?? [];
    }
    const assignments = await getDocs(query(
      collection(db, 'tasks', taskId, ASSIGNEES),
      where('is_active', '==', true),
      where('audience_ready', '==', true)
    ));
    return assignments.docs.map(assignment => assignment.data().student_id as string);
  },

  async publishAudience(
    taskId: string,
    missionId: string,
    courseId: string,
    audienceType: TaskAudience,
    studentIds: string[]
  ): Promise<void> {
    const assignedStudentIds = this.validateAudience(audienceType, studentIds);
    const taskRef = doc(db, 'tasks', taskId);
    const assignmentsRef = collection(db, 'tasks', taskId, ASSIGNEES);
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
          activity_type: 'task',
          mission_id: missionId,
          task_id: taskId,
          course_id: courseId,
          student_id: studentId,
          is_active: true,
          audience_ready: false,
          assigned_at: Timestamp.now(),
          updated_at: Timestamp.now()
        });
      }
    }

    await updateDoc(taskRef, {
      audience_ready: true,
      pending_student_ids: deleteField(),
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
    }
  },

  validateAudience(audienceType: TaskAudience, studentIds: string[]): string[] {
    const uniqueStudentIds = [...new Set(studentIds)];
    if (audienceType === 'selected' && uniqueStudentIds.length === 0) {
      throw new Error('Selecciona al menos un estudiante para restringir la tarea.');
    }
    if (uniqueStudentIds.some(id => !id.trim())) {
      throw new Error('La lista de estudiantes asignados a la tarea no es válida.');
    }
    return uniqueStudentIds;
  },

  // Delete
  async delete(id: string): Promise<void> {
    const docRef = doc(tasksCollection, id);
    await deleteDoc(docRef);
  },

  // Delete all tasks from a mission
  async deleteByMissionId(missionId: string): Promise<void> {
    const tasks = await this.getByMissionId(missionId);
    const deletePromises = tasks.map(task => this.delete(task.id));
    await Promise.all(deletePromises);
  },

  // Get multiple tasks by IDs (batch optimized) - OPTIMIZED
  async getByIds(ids: string[]): Promise<Map<string, Task>> {
    const result = new Map<string, Task>();
    
    if (ids.length === 0) return result;

    // Firestore 'in' operator supports max 30 items per query
    const chunkSize = 30;
    const chunks: string[][] = [];
    
    for (let i = 0; i < ids.length; i += chunkSize) {
      chunks.push(ids.slice(i, i + chunkSize));
    }

    // Execute all chunk queries in parallel using documentId()
    const queryPromises = chunks.map(chunk => {
      const q = query(tasksCollection, where('__name__', 'in', chunk.map(id => doc(tasksCollection, id))));
      return getDocs(q);
    });

    const snapshots = await Promise.all(queryPromises);
    
    // Flatten results into map
    snapshots.forEach(snapshot => {
      snapshot.docs.forEach(docSnap => {
        result.set(docSnap.id, { id: docSnap.id, ...docSnap.data() } as Task);
      });
    });

    return result;
  },

  // Get tasks per mission so Firestore rules can verify each parent mission.
  async getByMissionIds(missionIds: string[]): Promise<Map<string, Task[]>> {
    const result = new Map<string, Task[]>();
    
    if (missionIds.length === 0) return result;

    const missionTasks = await Promise.all(
      missionIds.map(async missionId => [
        missionId,
        await this.getByMissionId(missionId)
      ] as const)
    );
    missionTasks.forEach(([missionId, tasks]) => result.set(missionId, tasks));

    return result;
  }
};

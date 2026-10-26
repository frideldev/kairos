import {
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  QueryConstraint
} from 'firebase/firestore';
import { tasksCollection, serverTimestamp } from '../config/firebase';
import type { Task, CreateTask, UpdateTask } from '../types/task.types';

export const taskService = {
  // Create
  async create(data: CreateTask): Promise<string> {
    const taskData = {
      ...data,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp()
    };
    const docRef = await addDoc(tasksCollection, taskData);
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

  async getByWorldId(worldId: string): Promise<Task[]> {
    return this.getAll([where('world_id', '==', worldId)]);
  },

  // Update
  async update(id: string, data: UpdateTask): Promise<void> {
    const docRef = doc(tasksCollection, id);
    await updateDoc(docRef, {
      ...data,
      updated_at: serverTimestamp()
    });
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

  // Get all tasks for multiple missions (batch optimized) - NUEVO
  async getByMissionIds(missionIds: string[]): Promise<Map<string, Task[]>> {
    const result = new Map<string, Task[]>();
    
    if (missionIds.length === 0) return result;

    // Initialize empty arrays for all mission IDs
    missionIds.forEach(id => result.set(id, []));

    // Firestore 'in' operator supports max 30 items per query
    const chunkSize = 30;
    const chunks: string[][] = [];
    
    for (let i = 0; i < missionIds.length; i += chunkSize) {
      chunks.push(missionIds.slice(i, i + chunkSize));
    }

    // Execute all chunk queries in parallel
    const queryPromises = chunks.map(chunk => {
      const q = query(
        tasksCollection,
        where('mission_id', 'in', chunk),
        orderBy('order', 'asc')
      );
      return getDocs(q);
    });

    const snapshots = await Promise.all(queryPromises);
    
    // Group tasks by mission_id
    snapshots.forEach(snapshot => {
      snapshot.docs.forEach(docSnap => {
        const task = { id: docSnap.id, ...docSnap.data() } as Task;
        const missionTasks = result.get(task.mission_id) || [];
        missionTasks.push(task);
        result.set(task.mission_id, missionTasks);
      });
    });

    return result;
  }
};

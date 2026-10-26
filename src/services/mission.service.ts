import {
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  QueryConstraint
} from 'firebase/firestore';
import { missionsCollection, serverTimestamp, toTimestamp } from '../config/firebase';
import type { Mission, CreateMission, UpdateMission } from '../types/mission.types';

export const missionService = {
  // Create
  async create(data: CreateMission): Promise<string> {
    const missionData = {
      ...data,
      end_time: toTimestamp(data.end_time),
      is_secret: data.is_secret ?? false,
      syndicate_xp: data.syndicate_xp ?? true,
      is_active: data.is_active ?? true,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp()
    };
    const docRef = await addDoc(missionsCollection, missionData);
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
  async update(id: string, data: UpdateMission): Promise<void> {
    const docRef = doc(missionsCollection, id);
    const updateData: Record<string, unknown> = { ...data, updated_at: serverTimestamp() };
    if (data.end_time) {
      updateData.end_time = toTimestamp(data.end_time);
    }
    await updateDoc(docRef, updateData);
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

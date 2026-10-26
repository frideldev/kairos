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
import { stagesCollection, serverTimestamp, toTimestamp } from '../config/firebase';
import type { Stage, CreateStageData, UpdateStageData, StageWithMissions } from '../types/stage.types';
import { getStageStatus } from '../types/stage.types';

export const stageService = {
  // ── CREATE ─────────────────────────────────────────────────────────────────

  async create(data: CreateStageData): Promise<string> {
    const stageData = {
      ...data,
      start_date: toTimestamp(data.start_date),
      end_date: toTimestamp(data.end_date),
      is_active: data.is_active ?? true,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp()
    };
    const docRef = await addDoc(stagesCollection, stageData);
    return docRef.id;
  },

  // ── READ ───────────────────────────────────────────────────────────────────

  async getById(id: string): Promise<Stage | null> {
    const docRef = doc(stagesCollection, id);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() } as Stage;
    }
    return null;
  },

  async getAll(constraints: QueryConstraint[] = []): Promise<Stage[]> {
    const q = query(stagesCollection, ...constraints);
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() } as Stage));
  },

  /**
   * Devuelve todas las etapas de un curso, ordenadas por order ASC.
   */
  async getByCourseId(courseId: string): Promise<Stage[]> {
    const stages = await this.getAll([
      where('course_id', '==', courseId),
      where('is_active', '==', true)
    ]);
    return stages.sort((a, b) => a.order - b.order);
  },

  /**
   * Devuelve las etapas de un curso enriquecidas con su estado calculado.
   */
  async getByCourseIdWithStatus(courseId: string): Promise<StageWithMissions[]> {
    const stages = await this.getByCourseId(courseId);
    const now = new Date();
    return stages.map(s => ({
      ...s,
      status: getStageStatus(s, now)
    }));
  },

  /**
   * Devuelve la etapa actualmente activa (por fecha) de un curso.
   * Si hay solapamiento retorna la de mayor order.
   */
  async getActiveByCourseId(courseId: string): Promise<Stage | null> {
    const stages = await this.getByCourseId(courseId);
    const now = new Date();
    const active = stages.filter(s => getStageStatus(s, now) === 'active');
    if (!active.length) return null;
    return active.reduce((prev, curr) => (curr.order > prev.order ? curr : prev));
  },

  /**
   * Devuelve todas las etapas pasadas de un curso (historial), ordenadas desc.
   */
  async getHistoryByCourseId(courseId: string): Promise<Stage[]> {
    const stages = await this.getByCourseId(courseId);
    const now = new Date();
    return stages
      .filter(s => getStageStatus(s, now) === 'past')
      .sort((a, b) => b.order - a.order);
  },

  /**
   * Calcula el orden siguiente disponible para una nueva etapa en el curso.
   */
  async getNextOrder(courseId: string): Promise<number> {
    const stages = await this.getByCourseId(courseId);
    if (!stages.length) return 1;
    return Math.max(...stages.map(s => s.order)) + 1;
  },

  // ── UPDATE ─────────────────────────────────────────────────────────────────

  async update(id: string, data: UpdateStageData): Promise<void> {
    const docRef = doc(stagesCollection, id);
    const updateData: Record<string, unknown> = { ...data, updated_at: serverTimestamp() };
    if (data.start_date) updateData.start_date = toTimestamp(data.start_date);
    if (data.end_date) updateData.end_date = toTimestamp(data.end_date);
    await updateDoc(docRef, updateData);
  },

  // ── DELETE ─────────────────────────────────────────────────────────────────

  /** Soft delete — pone is_active=false */
  async softDelete(id: string): Promise<void> {
    await this.update(id, { is_active: false });
  },

  /** Hard delete */
  async delete(id: string): Promise<void> {
    const docRef = doc(stagesCollection, id);
    await deleteDoc(docRef);
  },

  // ── UTILS ──────────────────────────────────────────────────────────────────

  /**
   * Detecta solapamiento de fechas entre dos etapas.
   * Útil para mostrar advertencia en la UI al crear/editar.
   */
  hasOverlap(a: Stage, b: Stage): boolean {
    const aStart = a.start_date.toDate().getTime();
    const aEnd = a.end_date.toDate().getTime();
    const bStart = b.start_date.toDate().getTime();
    const bEnd = b.end_date.toDate().getTime();
    return aStart < bEnd && bStart < aEnd;
  },

  /**
   * Dado un array de etapas ya cargadas, detecta solapamientos.
   * Devuelve pares de IDs que se solapan.
   */
  findOverlaps(stages: Stage[]): Array<[string, string]> {
    const overlaps: Array<[string, string]> = [];
    for (let i = 0; i < stages.length; i++) {
      for (let j = i + 1; j < stages.length; j++) {
        if (this.hasOverlap(stages[i], stages[j])) {
          overlaps.push([stages[i].id, stages[j].id]);
        }
      }
    }
    return overlaps;
  }
};

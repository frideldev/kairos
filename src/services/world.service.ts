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
import { worldsCollection, serverTimestamp } from '../config/firebase';
import type { World, CreateWorldData, UpdateWorldData } from '../types/world.types';

export const worldService = {
  // Create
  async create(data: CreateWorldData): Promise<string> {
    const worldData = {
      ...data,
      is_active: data.is_active ?? true,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp()
    };
    const docRef = await addDoc(worldsCollection, worldData);
    return docRef.id;
  },

  // Read
  async getById(id: string): Promise<World | null> {
    const docRef = doc(worldsCollection, id);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() } as World;
    }
    return null;
  },

  async getAll(constraints: QueryConstraint[] = []): Promise<World[]> {
    console.log('🔍 WorldService.getAll: Ejecutando query con constraints:', constraints);
    const q = query(worldsCollection, ...constraints);
    const querySnapshot = await getDocs(q);
    console.log('📊 WorldService.getAll: Documentos encontrados:', querySnapshot.size);
    const worlds = querySnapshot.docs.map(doc => {
      const data = doc.data();
      console.log('📄 WorldService.getAll: Documento', doc.id, data);
      return { id: doc.id, ...data } as World;
    });
    return worlds;
  },

  async getActive(): Promise<World[]> {
    console.log('🔍 WorldService: Buscando mundos activos...');
    // Obtenemos todos los mundos activos sin ordenar para evitar problemas con índices compuestos
    const worlds = await this.getAll([where('is_active', '==', true)]);
    console.log('✅ WorldService: Mundos activos encontrados:', worlds);
    // Ordenamos en memoria
    return worlds.sort((a, b) => a.name.localeCompare(b.name));
  },

  // Update
  async update(id: string, data: UpdateWorldData): Promise<void> {
    if (data.category) {
      const currentWorld = await this.getById(id);
      if (
        currentWorld?.category &&
        currentWorld.category !== data.category
      ) {
        throw new Error('La categoría asignada a un mundo no puede cambiarse desde la edición normal.');
      }
    }

    const docRef = doc(worldsCollection, id);
    await updateDoc(docRef, {
      ...data,
      updated_at: serverTimestamp()
    });
  },

  // Soft delete
  async softDelete(id: string): Promise<void> {
    await this.update(id, { is_active: false });
  },

  // Hard delete
  async delete(id: string): Promise<void> {
    const docRef = doc(worldsCollection, id);
    await deleteDoc(docRef);
  }
};

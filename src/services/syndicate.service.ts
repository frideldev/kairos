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
  QueryConstraint,
  increment
} from 'firebase/firestore';
import { FEATURE_FLAGS } from '../config/features';
import { syndicatesCollection, serverTimestamp } from '../config/firebase';
import { syndicatesCfService } from './syndicates-cf.service';
import type { Syndicate, CreateSyndicate, UpdateSyndicate } from '../types/syndicate.types';

// Generate random invite code
const generateInviteCode = (): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

export const syndicateService = {
  // Create
  async create(data: CreateSyndicate): Promise<string> {
    if (FEATURE_FLAGS.USE_CF_SYNDICATE) {
      return syndicatesCfService.createSyndicate(data);
    }

    const syndicateData = {
      ...data,
      invite_code: generateInviteCode(),
      total_xp: 0,
      member_count: 0,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp()
    };
    const docRef = await addDoc(syndicatesCollection, syndicateData);
    return docRef.id;
  },

  // Read
  async getById(id: string): Promise<Syndicate | null> {
    const docRef = doc(syndicatesCollection, id);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() } as Syndicate;
    }
    return null;
  },

  async getByInviteCode(inviteCode: string): Promise<Syndicate | null> {
    const q = query(syndicatesCollection, where('invite_code', '==', inviteCode));
    const querySnapshot = await getDocs(q);
    if (!querySnapshot.empty) {
      const doc = querySnapshot.docs[0];
      return { id: doc.id, ...doc.data() } as Syndicate;
    }
    return null;
  },

  async getAll(constraints: QueryConstraint[] = []): Promise<Syndicate[]> {
    const q = query(syndicatesCollection, ...constraints);
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Syndicate));
  },

  async getByCourseId(courseId: string): Promise<Syndicate[]> {
    return this.getAll([
      where('course_id', '==', courseId),
      orderBy('total_xp', 'desc')
    ]);
  },

  async getByWorldId(worldId: string): Promise<Syndicate[]> {
    return this.getAll([
      where('world_id', '==', worldId),
      orderBy('total_xp', 'desc')
    ]);
  },

  // Update
  async update(id: string, data: UpdateSyndicate): Promise<void> {
    if (FEATURE_FLAGS.USE_CF_SYNDICATE && data.total_xp === undefined) {
      await syndicatesCfService.updateSyndicate(id, data);
      return;
    }

    const docRef = doc(syndicatesCollection, id);
    await updateDoc(docRef, {
      ...data,
      updated_at: serverTimestamp()
    });
  },

  async incrementXP(syndicateId: string, xpAmount: number): Promise<void> {
    const docRef = doc(syndicatesCollection, syndicateId);
    await updateDoc(docRef, {
      total_xp: increment(xpAmount),
      updated_at: serverTimestamp()
    });
  },

  // Delete
  async delete(id: string): Promise<void> {
    const docRef = doc(syndicatesCollection, id);
    await deleteDoc(docRef);
  }
};

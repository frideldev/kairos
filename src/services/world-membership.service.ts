import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  where
} from 'firebase/firestore';
import { db, usersCollection } from '../config/firebase';
import type {
  CreateWorldMembershipData,
  WorldMembership
} from '../types/world-membership.types';

export const worldMembershipService = {
  async add(data: CreateWorldMembershipData): Promise<void> {
    if (data.role !== 'docente' && data.role !== 'estudiante') {
      throw new Error('La membresía debe tener un rol de docente o estudiante.');
    }

    const worldRef = doc(db, 'worlds', data.world_id);
    const userRef = doc(usersCollection, data.user_id);
    const membershipRef = doc(db, 'worlds', data.world_id, 'members', data.user_id);

    await runTransaction(db, async transaction => {
      const [worldSnapshot, userSnapshot, membershipSnapshot] = await Promise.all([
        transaction.get(worldRef),
        transaction.get(userRef),
        transaction.get(membershipRef)
      ]);
      if (!worldSnapshot.exists() || worldSnapshot.data().is_active !== true) {
        throw new Error(`El mundo ${data.world_id} no existe o no está activo.`);
      }
      if (!userSnapshot.exists()) {
        throw new Error(`No existe la cuenta ${data.user_id}; no se creó la membresía.`);
      }
      if (membershipSnapshot.exists()) {
        throw new Error(`El usuario ya tiene una membresía en el mundo ${data.world_id}.`);
      }

      transaction.set(membershipRef, {
        user_id: data.user_id,
        world_id: data.world_id,
        role: data.role,
        is_active: data.is_active ?? true,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp()
      });
    });
  },

  async setActive(userId: string, worldId: string, isActive: boolean): Promise<void> {
    const membershipRef = doc(db, 'worlds', worldId, 'members', userId);

    await runTransaction(db, async transaction => {
      const membershipSnapshot = await transaction.get(membershipRef);
      if (!membershipSnapshot.exists()) {
        throw new Error(`No existe la membresía del usuario en el mundo ${worldId}.`);
      }
      if (membershipSnapshot.data().is_active === isActive) {
        return;
      }

      transaction.update(membershipRef, {
        is_active: isActive,
        updated_at: serverTimestamp()
      });
    });
  },

  async getByUserAndWorld(userId: string, worldId: string): Promise<WorldMembership | null> {
    const membershipRef = doc(db, 'worlds', worldId, 'members', userId);
    const snapshot = await getDoc(membershipRef);
    return snapshot.exists()
      ? { ...snapshot.data(), id: snapshot.id } as WorldMembership
      : null;
  },

  async getByUserId(userId: string): Promise<WorldMembership[]> {
    const memberships = query(
      collectionGroup(db, 'members'),
      where('user_id', '==', userId)
    );
    const snapshot = await getDocs(memberships);
    return snapshot.docs.flatMap(member => {
      const worldRef = member.ref.parent.parent;
      if (worldRef?.parent.id !== 'worlds') {
        return [];
      }
      return [{
        ...member.data(),
        id: `${worldRef.id}/${member.id}`
      } as WorldMembership];
    });
  },

  async getByWorldId(worldId: string): Promise<WorldMembership[]> {
    const memberships = collection(db, 'worlds', worldId, 'members');
    const snapshot = await getDocs(memberships);
    return snapshot.docs.map(member => ({
      ...member.data(),
      id: `${worldId}/${member.id}`
    } as WorldMembership));
  }
};

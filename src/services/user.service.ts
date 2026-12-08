import {
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  limit,
  QueryConstraint,
  runTransaction,
  writeBatch
} from 'firebase/firestore';
import type { DocumentData } from 'firebase/firestore';
import { FEATURE_FLAGS } from '../config/features';
import { db, usersCollection, serverTimestamp } from '../config/firebase';
import { accessCfService } from './access-cf.service';
import type { User, CreateUserData, UpdateUserData } from '../types/user.types';

const getMembershipRef = (userId: string, worldId: string) =>
  doc(db, 'worlds', worldId, 'members', userId);

export const userService = {
  // Create
  async create(uid: string, data: CreateUserData): Promise<void> {
    const userData: DocumentData = {
      ...data,
      xp_total: data.xp_total ?? 0,
      is_active: data.is_active ?? true,
      syndicate_id: null,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp()
    };

    // Remove undefined fields to avoid Firestore errors
    Object.keys(userData).forEach(key => {
      if (userData[key] === undefined) {
        delete userData[key];
      }
    });

    console.log('📝 UserService: Creando usuario en Firestore', { uid, userData });
    const docRef = doc(usersCollection, uid);
    const batch = writeBatch(db);
    batch.set(docRef, userData);

    if (data.world_id && data.role !== 'admin') {
      const membershipRef = getMembershipRef(uid, data.world_id);
      batch.set(membershipRef, {
        user_id: uid,
        world_id: data.world_id,
        role: data.role,
        is_active: userData.is_active,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp()
      });
    }

    await batch.commit();
    console.log('✅ UserService: Usuario creado exitosamente en Firestore');
  },

  // Read
  async getById(id: string): Promise<User | null> {
    const docRef = doc(usersCollection, id);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { ...docSnap.data(), id: docSnap.id } as User;
    }
    return null;
  },

  async getByEmail(email: string): Promise<User | null> {
    const q = query(usersCollection, where('email', '==', email), limit(1));
    const querySnapshot = await getDocs(q);
    if (!querySnapshot.empty) {
      const userDoc = querySnapshot.docs[0];
      return { ...userDoc.data(), id: userDoc.id } as User;
    }
    return null;
  },

  async getAll(constraints: QueryConstraint[] = []): Promise<User[]> {
    const q = query(usersCollection, ...constraints);
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
  },

  async getByWorldId(worldId: string): Promise<User[]> {
    return this.getAll([where('world_id', '==', worldId), where('is_active', '==', true)]);
  },

  async getByRole(worldId: string, role: string): Promise<User[]> {
    return this.getAll([
      where('world_id', '==', worldId),
      where('role', '==', role),
      where('is_active', '==', true)
    ]);
  },

  // Update
  async update(id: string, data: UpdateUserData): Promise<void> {
    const updateData: DocumentData = {
      ...data,
      updated_at: serverTimestamp()
    };

    // Remove undefined fields to avoid Firestore errors
    Object.keys(updateData).forEach(key => {
      if (updateData[key] === undefined) {
        delete updateData[key];
      }
    });

    const userRef = doc(usersCollection, id);
    const needsMembershipSync =
      data.world_id !== undefined ||
      data.role !== undefined ||
      data.is_active !== undefined;

    if (!needsMembershipSync) {
      await updateDoc(userRef, updateData);
      return;
    }

    await runTransaction(db, async transaction => {
      const userSnapshot = await transaction.get(userRef);
      if (!userSnapshot.exists()) {
        throw new Error(`No se encontró el usuario ${id}`);
      }

      const currentUser = { ...userSnapshot.data(), id: userSnapshot.id } as User;
      const previousWorldId = currentUser.world_id;
      const previousRole = currentUser.role;
      const nextWorldId = data.world_id === undefined ? previousWorldId : data.world_id;
      const nextRole = data.role ?? previousRole;
      const previousMembershipRef =
        previousWorldId && previousRole !== 'admin'
          ? getMembershipRef(id, previousWorldId)
          : null;
      const nextMembershipRef =
        nextWorldId && nextRole !== 'admin'
          ? getMembershipRef(id, nextWorldId)
          : null;

      const previousMembershipSnapshot = previousMembershipRef
        ? await transaction.get(previousMembershipRef)
        : null;
      const nextMembershipSnapshot =
        nextMembershipRef &&
        nextMembershipRef.path !== previousMembershipRef?.path
          ? await transaction.get(nextMembershipRef)
          : previousMembershipSnapshot;
      const nextIsActive = data.is_active ?? currentUser.is_active;
      const nextMembershipData = nextMembershipSnapshot?.data();
      const nextMembershipIsCurrent =
        nextMembershipSnapshot?.exists() &&
        nextMembershipData?.user_id === id &&
        nextMembershipData.world_id === nextWorldId &&
        nextMembershipData.role === nextRole &&
        nextMembershipData.is_active === nextIsActive;

      transaction.update(userRef, updateData);

      if (
        previousMembershipRef &&
        previousMembershipSnapshot?.exists() &&
        previousMembershipSnapshot.data().is_active !== false &&
        previousMembershipRef.path !== nextMembershipRef?.path
      ) {
        transaction.update(previousMembershipRef, {
          is_active: false,
          updated_at: serverTimestamp()
        });
      }

      if (nextMembershipRef && !nextMembershipIsCurrent) {
        const membershipData: Record<string, unknown> = {
          user_id: id,
          world_id: nextWorldId,
          role: nextRole,
          is_active: nextIsActive,
          updated_at: serverTimestamp()
        };

        if (!nextMembershipSnapshot?.exists()) {
          membershipData.created_at = serverTimestamp();
        }

        transaction.set(nextMembershipRef, membershipData, { merge: true });
      }
    });
  },

  // Soft delete
  async softDelete(id: string): Promise<void> {
    await this.update(id, { is_active: false });
  },

  // Hard delete
  async delete(id: string): Promise<void> {
    const docRef = doc(usersCollection, id);
    await deleteDoc(docRef);
  },

  // Verification methods
  async getPendingDocentes(): Promise<User[]> {
    return this.getAll([
      where('role', '==', 'docente'),
      where('verification_status', '==', 'pending'),
      where('is_active', '==', false)
    ]);
  },

  async approveDocente(docenteId: string, adminId: string): Promise<void> {
    if (FEATURE_FLAGS.USE_CF_INVITATIONS) {
      await accessCfService.approveDocente(docenteId);
      return;
    }

    const docRef = doc(usersCollection, docenteId);
    await this.update(docenteId, {
      is_active: true,
      verification_status: 'approved',
      verified_by: adminId
    });
    await updateDoc(docRef, {
      verification_date: serverTimestamp(),
      updated_at: serverTimestamp()
    });
  },

  async rejectDocente(docenteId: string, reason: string, adminId: string): Promise<void> {
    if (FEATURE_FLAGS.USE_CF_INVITATIONS) {
      await accessCfService.rejectDocente(docenteId, reason);
      return;
    }

    const docRef = doc(usersCollection, docenteId);
    await this.update(docenteId, {
      is_active: false,
      verification_status: 'rejected',
      rejection_reason: reason,
      verified_by: adminId
    });
    await updateDoc(docRef, {
      verification_date: serverTimestamp(),
      updated_at: serverTimestamp()
    });
  },

  // Get multiple users by IDs (batch optimized) - OPTIMIZED
  async getByIds(ids: string[]): Promise<Map<string, User>> {
    const result = new Map<string, User>();
    
    if (ids.length === 0) return result;

    // Firestore 'in' operator supports max 30 items per query
    const chunkSize = 30;
    const chunks: string[][] = [];
    
    for (let i = 0; i < ids.length; i += chunkSize) {
      chunks.push(ids.slice(i, i + chunkSize));
    }

    // Execute all chunk queries in parallel using documentId()
    const queryPromises = chunks.map(chunk => {
      const q = query(usersCollection, where('__name__', 'in', chunk.map(id => doc(usersCollection, id))));
      return getDocs(q);
    });

    const snapshots = await Promise.all(queryPromises);
    
    // Flatten results into map
    snapshots.forEach(snapshot => {
      snapshot.docs.forEach(docSnap => {
        result.set(docSnap.id, { id: docSnap.id, ...docSnap.data() } as User);
      });
    });

    return result;
  }
};

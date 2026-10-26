import {
  addDoc,
  updateDoc,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  QueryConstraint,
  runTransaction,
  increment,
  Timestamp
} from 'firebase/firestore';
import { progressCollection, serverTimestamp, toTimestamp, db } from '../config/firebase';
import type { Progress, CreateProgressData, UpdateProgressData } from '../types/progress.types';
import { SoftSkillService } from './soft-skill.service';
import { StreakService } from './streak.service';

/** Contexto para actualizar el badge de Responsabilidad al completar una tarea */
export interface ResponsabilidadCtx {
  missionId: string;
  missionEndTime: Timestamp;
  courseId: string;
  worldId: string;
  stageId?: string | null;
}

export const progressService = {
  // Create
  async create(data: CreateProgressData): Promise<string> {
    const progressData = {
      ...data,
      status: data.status ?? 'pending',
      completed_at: data.completed_at ? toTimestamp(data.completed_at) : null,
      xp_earned: data.xp_earned ?? 0,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp()
    };
    const docRef = await addDoc(progressCollection, progressData);
    return docRef.id;
  },

  // Read
  async getById(id: string): Promise<Progress | null> {
    const docRef = doc(progressCollection, id);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() } as Progress;
    }
    return null;
  },

  async getAll(constraints: QueryConstraint[] = []): Promise<Progress[]> {
    const q = query(progressCollection, ...constraints);
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Progress));
  },

  async getByUserAndTask(userId: string, taskId: string): Promise<Progress | null> {
    const q = query(
      progressCollection,
      where('user_id', '==', userId),
      where('task_id', '==', taskId)
    );
    const querySnapshot = await getDocs(q);
    if (!querySnapshot.empty) {
      const doc = querySnapshot.docs[0];
      return { id: doc.id, ...doc.data() } as Progress;
    }
    return null;
  },

  async getByUserAndMission(userId: string, missionId: string): Promise<Progress[]> {
    return this.getAll([
      where('user_id', '==', userId),
      where('mission_id', '==', missionId),
      orderBy('created_at', 'asc')
    ]);
  },

  async getByMission(missionId: string): Promise<Progress[]> {
    return this.getAll([where('mission_id', '==', missionId)]);
  },

  // Update
  async update(id: string, data: UpdateProgressData): Promise<void> {
    const docRef = doc(progressCollection, id);
    const updateData: Record<string, unknown> = { ...data, updated_at: serverTimestamp() };
    if (data.completed_at) {
      updateData.completed_at = toTimestamp(data.completed_at);
    }
    await updateDoc(docRef, updateData);
  },

  // Complete task with atomic XP update (para misiones SIN requires_approval)
  async completeTask(
    progressId: string,
    userId: string,
    xpReward: number,
    syndicateId: string | null,
    syndicateXpEnabled: boolean,
    responsabilidadCtx?: ResponsabilidadCtx
  ): Promise<void> {
    await runTransaction(db, async (transaction) => {
      // Update progress
      const progressRef = doc(progressCollection, progressId);
      transaction.update(progressRef, {
        status: 'completed',
        completed_at: serverTimestamp(),
        xp_earned: xpReward,
        approval_status: 'approved', // Auto-aprobado
        updated_at: serverTimestamp()
      });

      // Increment user XP
      const userRef = doc(db, 'users', userId);
      transaction.update(userRef, {
        xp_total: increment(xpReward),
        updated_at: serverTimestamp()
      });

      // Increment syndicate XP if applicable
      if (syndicateId && syndicateXpEnabled) {
        const syndicateRef = doc(db, 'syndicates', syndicateId);
        transaction.update(syndicateRef, {
          total_xp: increment(xpReward),
          updated_at: serverTimestamp()
        });
      }
    });

    // Badge Responsabilidad (fuera de la transacción — no bloquea en caso de error)
    if (responsabilidadCtx) {
      const isOnTime = new Date() <= responsabilidadCtx.missionEndTime.toDate();
      await SoftSkillService.updateResponsabilidadXP(
        userId,
        responsabilidadCtx.courseId,
        responsabilidadCtx.worldId,
        responsabilidadCtx.missionId,
        isOnTime,
        responsabilidadCtx.stageId
      );
    }

    // Racha: registrar entrega de misión + milestones de responsabilidad
    if (responsabilidadCtx?.courseId) {
      const { newMilestones } = await StreakService.registerActivity(
        'mission_delivery', userId, responsabilidadCtx.courseId
      );
      for (const milestone of newMilestones) {
        await SoftSkillService.awardStreakMilestoneXP(
          userId, responsabilidadCtx.courseId, responsabilidadCtx.worldId, milestone
        );
      }
    }
  },

  // Complete task que requiere aprobación (NO otorga XP hasta que el docente apruebe)
  async completeTaskWithApproval(
    progressId: string,
    xpReward: number,
    responsabilidadCtx?: ResponsabilidadCtx
  ): Promise<void> {
    const isOnTime = responsabilidadCtx
      ? new Date() <= responsabilidadCtx.missionEndTime.toDate()
      : undefined;

    const progressRef = doc(progressCollection, progressId);
    await updateDoc(progressRef, {
      status: 'completed',
      completed_at: serverTimestamp(),
      xp_earned: xpReward,
      approval_status: 'pending_approval',
      ...(isOnTime !== undefined ? { is_on_time_delivery: isOnTime } : {}),
      updated_at: serverTimestamp()
    });
  },

  // Aprobar tarea y otorgar XP
  async approveTask(
    progressId: string,
    userId: string,
    xpReward: number,
    syndicateId: string | null,
    syndicateXpEnabled: boolean,
    docenteId: string
  ): Promise<void> {
    // Leer el progreso antes de la transacción para obtener datos de responsabilidad
    const progressSnap = await getDoc(doc(progressCollection, progressId));
    const progressData = progressSnap.exists() ? progressSnap.data() : null;

    await runTransaction(db, async (transaction) => {
      // Update progress
      const progressRef = doc(progressCollection, progressId);
      transaction.update(progressRef, {
        approval_status: 'approved',
        approved_by: docenteId,
        approved_at: serverTimestamp(),
        updated_at: serverTimestamp()
      });

      // Increment user XP
      const userRef = doc(db, 'users', userId);
      transaction.update(userRef, {
        xp_total: increment(xpReward),
        updated_at: serverTimestamp()
      });

      // Increment syndicate XP if applicable
      if (syndicateId && syndicateXpEnabled) {
        const syndicateRef = doc(db, 'syndicates', syndicateId);
        transaction.update(syndicateRef, {
          total_xp: increment(xpReward),
          updated_at: serverTimestamp()
        });
      }
    });

    // Badge Responsabilidad: otorgar XP al aprobar si la entrega fue marcada
    if (progressData && progressData.is_on_time_delivery !== undefined && progressData.mission_id) {
      try {
        const missionSnap = await getDoc(doc(db, 'missions', progressData.mission_id));
        if (missionSnap.exists()) {
          const mission = missionSnap.data();
          await SoftSkillService.updateResponsabilidadXP(
            userId,
            mission.course_id,
            mission.world_id,
            progressData.mission_id,
            progressData.is_on_time_delivery,
            mission.stage_id ?? null
          );
        }
      } catch (err) {
        console.error('Error granting responsabilidad XP on approval:', err);
      }
    }
  },

  // Rechazar tarea
  async rejectTask(
    progressId: string,
    docenteId: string,
    reason?: string
  ): Promise<void> {
    const progressRef = doc(progressCollection, progressId);
    await updateDoc(progressRef, {
      approval_status: 'rejected',
      approved_by: docenteId,
      approved_at: serverTimestamp(),
      rejection_reason: reason || 'No cumple con los requisitos',
      status: 'pending', // Volver a pendiente para que pueda reintentar
      completed_at: null,
      updated_at: serverTimestamp()
    });
  },

  // Obtener tareas pendientes de aprobación por curso
  async getPendingApprovalsByMission(missionId: string): Promise<Progress[]> {
    return this.getAll([
      where('mission_id', '==', missionId),
      where('approval_status', '==', 'pending_approval'),
      orderBy('completed_at', 'desc')
    ]);
  },

  // Otorgar XP de recompensa de la misión (cuando todas las tareas están aprobadas)
  async awardMissionReward(
    userId: string,
    missionId: string,
    missionXpReward: number,
    syndicateId: string | null,
    syndicateXpEnabled: boolean
  ): Promise<void> {
    await runTransaction(db, async (transaction) => {
      console.log('💰 Otorgando XP de recompensa de misión:', {
        userId,
        missionId,
        missionXpReward,
        syndicateId,
        syndicateXpEnabled
      });

      // Increment user XP
      const userRef = doc(db, 'users', userId);
      transaction.update(userRef, {
        xp_total: increment(missionXpReward),
        updated_at: serverTimestamp()
      });

      // Increment syndicate XP if applicable
      if (syndicateId && syndicateXpEnabled) {
        const syndicateRef = doc(db, 'syndicates', syndicateId);
        transaction.update(syndicateRef, {
          total_xp: increment(missionXpReward),
          updated_at: serverTimestamp()
        });
      }

      console.log('✅ XP de recompensa de misión otorgado exitosamente');
    });
  },

  // Otorgar XP de misión MANUAL por el docente (NUEVO)
  async awardManualMissionXP(
    userId: string,
    missionId: string,
    customXP: number,
    docenteId: string,
    syndicateId: string | null,
    syndicateXpEnabled: boolean
  ): Promise<void> {
    await runTransaction(db, async (transaction) => {
      console.log('💰 Otorgando XP manual de misión:', {
        userId,
        missionId,
        customXP,
        docenteId,
        syndicateId,
        syndicateXpEnabled
      });

      // Increment user XP
      const userRef = doc(db, 'users', userId);
      transaction.update(userRef, {
        xp_total: increment(customXP),
        updated_at: serverTimestamp()
      });

      // Increment syndicate XP if applicable
      if (syndicateId && syndicateXpEnabled) {
        const syndicateRef = doc(db, 'syndicates', syndicateId);
        transaction.update(syndicateRef, {
          total_xp: increment(customXP),
          updated_at: serverTimestamp()
        });
      }

      // Mark mission XP as awarded in one of the student's progress records
      // Find any progress record for this user and mission
      const progressQuery = query(
        progressCollection,
        where('user_id', '==', userId),
        where('mission_id', '==', missionId)
      );
      const progressSnapshot = await getDocs(progressQuery);
      
      if (!progressSnapshot.empty) {
        // Update the first progress record to mark mission XP as awarded
        const firstProgressDoc = progressSnapshot.docs[0];
        const progressRef = doc(progressCollection, firstProgressDoc.id);
        transaction.update(progressRef, {
          mission_xp_awarded: customXP,
          mission_xp_awarded_by: docenteId,
          mission_xp_awarded_at: serverTimestamp(),
          updated_at: serverTimestamp()
        });
      }

      console.log('✅ XP manual de misión otorgado exitosamente');
    });
  },

  // Get progress for multiple users (batch optimized) - FIXED: Sin producto cartesiano
  async getByUserIds(userIds: string[], missionIds?: string[]): Promise<Map<string, Progress[]>> {
    const result = new Map<string, Progress[]>();
    
    if (userIds.length === 0) return result;

    // Initialize empty arrays for all user IDs
    userIds.forEach(id => result.set(id, []));

    // Firestore 'in' operator supports max 30 items per query
    const chunkSize = 30;
    const chunks: string[][] = [];
    
    for (let i = 0; i < userIds.length; i += chunkSize) {
      chunks.push(userIds.slice(i, i + chunkSize));
    }

    // ⚠️ CRITICAL: NO usar dos 'in' clauses - genera producto cartesiano >30
    // En su lugar, filtrar mission_id en memoria SIEMPRE
    const queryPromises = chunks.map(chunk => {
      const constraints: QueryConstraint[] = [where('user_id', 'in', chunk)];
      const q = query(progressCollection, ...constraints);
      return getDocs(q);
    });

    const snapshots = await Promise.all(queryPromises);
    
    // Group progress by user_id y filtrar por mission_id en memoria
    snapshots.forEach(snapshot => {
      snapshot.docs.forEach(docSnap => {
        const progress = { id: docSnap.id, ...docSnap.data() } as Progress;
        
        // Filtrar por mission IDs en memoria (evita producto cartesiano)
        if (missionIds && missionIds.length > 0 && !missionIds.includes(progress.mission_id)) {
          return;
        }
        
        const userProgress = result.get(progress.user_id) || [];
        userProgress.push(progress);
        result.set(progress.user_id, userProgress);
      });
    });

    return result;
  }
};

import {
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  QueryConstraint
} from 'firebase/firestore';
import { badgesCollection, serverTimestamp } from '../config/firebase';
import type { Badge, CreateBadgeData, BadgeType } from '../types/badge.types';

export const badgeService = {
  // Create
  async create(data: CreateBadgeData): Promise<string> {
    const badgeData = {
      ...data,
      earned_at: serverTimestamp(),
      metadata: data.metadata ?? {}
    };
    const docRef = await addDoc(badgesCollection, badgeData);
    return docRef.id;
  },

  // Read
  async getAll(constraints: QueryConstraint[] = []): Promise<Badge[]> {
    const q = query(badgesCollection, ...constraints);
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Badge));
  },

  async getByUserId(userId: string): Promise<Badge[]> {
    return this.getAll([
      where('user_id', '==', userId),
      orderBy('earned_at', 'desc')
    ]);
  },

  async getByWorldId(worldId: string): Promise<Badge[]> {
    return this.getAll([where('world_id', '==', worldId)]);
  },

  async getUserBadge(userId: string, badgeType: BadgeType): Promise<Badge | null> {
    const q = query(
      badgesCollection,
      where('user_id', '==', userId),
      where('badge_type', '==', badgeType)
    );
    const querySnapshot = await getDocs(q);
    if (!querySnapshot.empty) {
      const doc = querySnapshot.docs[0];
      return { id: doc.id, ...doc.data() } as Badge;
    }
    return null;
  },

  async hasUserBadge(userId: string, badgeType: BadgeType): Promise<boolean> {
    const badge = await this.getUserBadge(userId, badgeType);
    return badge !== null;
  },

  // Award badge if not already earned
  async awardBadge(
    worldId: string,
    userId: string,
    badgeType: BadgeType,
    metadata?: Record<string, unknown>
  ): Promise<string | null> {
    const hasIt = await this.hasUserBadge(userId, badgeType);
    if (hasIt) {
      return null; // Already has this badge
    }
    return this.create({ world_id: worldId, user_id: userId, badge_type: badgeType, metadata });
  }
};

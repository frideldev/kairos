import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { GuardianType } from '../types/user.types';

export class GuardianService {
  /**
   * Primera selección de guardián (gratuita, no marca guardian_type_changed_at).
   */
  static async selectGuardian(userId: string, type: GuardianType): Promise<void> {
    const ref = doc(db, 'users', userId);
    await updateDoc(ref, {
      guardian_type: type,
    });
  }

  /**
   * Cambio de guardián (solo permitido una vez).
   * Lanza error si ya se realizó un cambio previo.
   */
  static async changeGuardianType(
    userId: string,
    newType: GuardianType,
    currentChangedAt: string | null | undefined,
  ): Promise<void> {
    if (currentChangedAt) {
      throw new Error('Solo puedes cambiar tu Guardián una vez.');
    }
    const ref = doc(db, 'users', userId);
    await updateDoc(ref, {
      guardian_type: newType,
      guardian_type_changed_at: new Date().toISOString(),
    });
  }

  /**
   * Actualiza el apodo del guardián del usuario.
   */
  static async updateNickname(userId: string, nickname: string): Promise<void> {
    const trimmed = nickname.trim().slice(0, 32);
    const ref = doc(db, 'users', userId);
    await updateDoc(ref, {
      guardian_nickname: trimmed,
    });
  }
}

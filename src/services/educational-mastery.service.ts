import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import {
  DEFAULT_EDUCATIONAL_MASTERY_BANDS,
  validateEducationalMasteryBands
} from '../utils/educational-mastery';
import type { EducationalMasteryBand } from '../utils/educational-mastery';

const TABLE_COLLECTION = 'educational_mastery_tables';
const TABLE_ID = 'educational';

export interface EducationalMasteryTable {
  grade_method: 'weighted_score';
  mastery_bands: EducationalMasteryBand[];
  source: 'default' | 'saved';
}

export const educationalMasteryService = {
  async getCurrent(): Promise<EducationalMasteryTable> {
    const snapshot = await getDoc(doc(db, TABLE_COLLECTION, TABLE_ID));
    if (!snapshot.exists()) {
      return {
        grade_method: 'weighted_score',
        mastery_bands: DEFAULT_EDUCATIONAL_MASTERY_BANDS,
        source: 'default'
      };
    }

    const data = snapshot.data();
    if (data.grade_method !== 'weighted_score') {
      throw new Error('La configuración de nota educativa no es compatible.');
    }
    return {
      grade_method: 'weighted_score',
      mastery_bands: validateEducationalMasteryBands(data.mastery_bands),
      source: 'saved'
    };
  },

  async save(bands: EducationalMasteryBand[], userId: string): Promise<void> {
    if (!userId) {
      throw new Error('No se pudo identificar al administrador autenticado.');
    }
    const masteryBands = validateEducationalMasteryBands(bands);
    await setDoc(doc(db, TABLE_COLLECTION, TABLE_ID), {
      grade_method: 'weighted_score',
      mastery_bands: masteryBands,
      updated_by: userId,
      updated_at: serverTimestamp()
    });
  }
};

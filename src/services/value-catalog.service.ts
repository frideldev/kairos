import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  Timestamp,
  updateDoc
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { DEFAULT_VALUE_CATALOG } from '../constants/valueCatalog';
import type {
  ValueCatalogDraft,
  ValueCatalogEntry
} from '../types/value-catalog.types';

const COLLECTION = 'value_catalog';
const MINIMUM_ACTIVE_VALUES = 10;
const VALID_AGE_GROUPS = new Set(['inicial', 'primaria', 'secundaria', 'superior']);

function validateDraft(draft: ValueCatalogDraft): ValueCatalogDraft {
  const name = draft.name.trim();
  const description = draft.description.trim();
  const ageGroups = [...new Set(draft.age_groups)];
  if (!name || name.length > 80) {
    throw new Error('El nombre del valor debe tener entre 1 y 80 caracteres.');
  }
  if (!description || description.length > 500) {
    throw new Error('La descripción debe tener entre 1 y 500 caracteres.');
  }
  if (ageGroups.length === 0) {
    throw new Error('Selecciona al menos un nivel o grupo de edad.');
  }
  if (ageGroups.some(ageGroup => !VALID_AGE_GROUPS.has(ageGroup))) {
    throw new Error('El catálogo contiene un nivel o grupo de edad no válido.');
  }
  return { name, description, age_groups: ageGroups };
}

export const valueCatalogService = {
  async getAll(): Promise<ValueCatalogEntry[]> {
    const snapshot = await getDocs(collection(db, COLLECTION));
    return snapshot.docs
      .map(entry => ({ id: entry.id, ...entry.data() }) as ValueCatalogEntry)
      .sort((left, right) => left.name.localeCompare(right.name));
  },

  async create(draft: ValueCatalogDraft, userId: string): Promise<string> {
    const validDraft = validateDraft(draft);
    const now = Timestamp.now();
    const reference = await addDoc(collection(db, COLLECTION), {
      ...validDraft,
      is_active: true,
      is_reserved: false,
      created_by: userId,
      created_at: now,
      updated_by: userId,
      updated_at: now
    });
    return reference.id;
  },

  async update(
    id: string,
    draft: ValueCatalogDraft,
    userId: string
  ): Promise<void> {
    const validDraft = validateDraft(draft);
    const reference = doc(db, COLLECTION, id);
    const snapshot = await getDoc(reference);
    if (!snapshot.exists()) {
      throw new Error('El valor ya no existe en el catálogo.');
    }

    await updateDoc(reference, {
      ...validDraft,
      updated_by: userId,
      updated_at: Timestamp.now()
    });
  },

  async setActive(id: string, isActive: boolean, userId: string): Promise<void> {
    const reference = doc(db, COLLECTION, id);
    const snapshot = await getDoc(reference);
    if (!snapshot.exists()) {
      throw new Error('El valor ya no existe en el catálogo.');
    }

    const entry = { id: snapshot.id, ...snapshot.data() } as ValueCatalogEntry;
    if (entry.is_reserved && !isActive) {
      throw new Error('Los valores reservados del sistema no se pueden archivar.');
    }

    if (!isActive && entry.is_active) {
      const activeCount = (await this.getAll()).filter(value => value.is_active).length;
      if (activeCount <= MINIMUM_ACTIVE_VALUES) {
        throw new Error('El catálogo debe conservar al menos diez valores activos.');
      }
    }

    await updateDoc(reference, {
      is_active: isActive,
      updated_by: userId,
      updated_at: Timestamp.now()
    });
  },

  async ensureDefaultEntries(userId: string): Promise<void> {
    await runTransaction(db, async transaction => {
      const references = DEFAULT_VALUE_CATALOG.map(entry => doc(db, COLLECTION, entry.id));
      const snapshots = await Promise.all(references.map(reference => transaction.get(reference)));
      const now = Timestamp.now();

      snapshots.forEach((snapshot, index) => {
        if (snapshot.exists()) return;
        const definition = DEFAULT_VALUE_CATALOG[index];
        transaction.set(references[index], {
          name: definition.name,
          description: definition.description,
          age_groups: [...definition.age_groups],
          is_active: true,
          is_reserved: definition.is_reserved,
          ...(definition.is_reserved && { reserved_type: definition.reserved_type }),
          created_by: userId,
          created_at: now,
          updated_by: userId,
          updated_at: now
        });
      });
    });
  }
};

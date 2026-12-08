import { Timestamp } from 'firebase/firestore';

export type ValueAgeGroup = 'inicial' | 'primaria' | 'secundaria' | 'superior';
export type ReservedValueType = 'responsabilidad' | 'puntualidad';

export interface ValueCatalogEntry {
  id: string;
  name: string;
  description: string;
  age_groups: ValueAgeGroup[];
  is_active: boolean;
  is_reserved: boolean;
  reserved_type?: ReservedValueType;
  created_by: string;
  created_at: Timestamp;
  updated_by: string;
  updated_at: Timestamp;
}

export interface ValueCatalogDraft {
  name: string;
  description: string;
  age_groups: ValueAgeGroup[];
}

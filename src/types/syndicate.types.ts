import { Timestamp } from 'firebase/firestore';

export interface Syndicate {
  id: string;
  course_id: string;
  name: string;
  invite_code: string;
  max_members: number;
  total_xp: number;
  is_active: boolean;
  member_count?: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface CreateSyndicate {
  course_id: string;
  name: string;
  max_members: number;
  total_xp?: number;
  is_active?: boolean;
}

export interface UpdateSyndicate {
  name?: string;
  max_members?: number;
  total_xp?: number;
  is_active?: boolean;
}

export interface SyndicateWithMembers extends Syndicate {
  members: {
    id: string;
    name: string;
    xp_total: number;
  }[];
  member_count: number;
  rank?: number;
}

export interface SyndicateRanking {
  rank: number;
  syndicate_id: string;
  syndicate_name: string;
  total_xp: number;
  member_count: number;
}

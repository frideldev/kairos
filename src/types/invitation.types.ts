import type { Timestamp } from 'firebase/firestore';
import type { UserRole } from './user.types';

export type InvitationStatus = 'pending' | 'accepted' | 'revoked';

export interface Invitation {
  id: string;
  email: string;
  role: Exclude<UserRole, 'admin'>;
  world_id: string;
  course_id?: string;
  course_name?: string;
  created_by: string;
  created_at: Timestamp;
  expires_at: Timestamp;
  status: InvitationStatus;
  accepted_by?: string;
  accepted_at?: Timestamp;
  revoked_by?: string;
  revoked_at?: Timestamp;
}

interface CreateInvitationBase {
  email: string;
  expires_in_days?: number;
}

export type CreateInvitationData =
  | (CreateInvitationBase & {
      role: 'estudiante';
      course_id: string;
    })
  | (CreateInvitationBase & {
      role: 'docente';
      world_id: string;
    });

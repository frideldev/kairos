import { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'docente' | 'estudiante';
export type VerificationStatus = 'pending' | 'approved' | 'rejected';

// ============================================
// TIPOS PARA EL SISTEMA DE GUARDIANES Y RACHA
// ============================================

export type GuardianType = 'ignis' | 'zara' | 'petra' | 'luna' | 'flora' | 'nox';

export type { StreakActivityEntry, StreakData } from '../../shared/domain/course-streak';

export interface User {
  id: string;
  email: string;
  name: string;
  first_name?: string; // Para BadgesPanel
  last_name?: string;  // Para BadgesPanel
  role: UserRole;
  world_id: string | null;
  xp_total?: number;
  last_course_xp_event_id?: string;
  syndicate_id?: string | null;
  is_active: boolean;
  
  // Guardián Kairos
  guardian_type?: GuardianType;         // mascota elegida
  guardian_nickname?: string;           // nombre personalizado del guardián
  guardian_type_changed_at?: string;    // ISO date — solo se permite 1 cambio

  // Verificación de docentes
  verification_status?: VerificationStatus;
  verification_data?: {
    employee_id?: string;
    phone?: string;
    notes?: string;
  };
  verification_date?: Timestamp;
  verified_by?: string; // Admin user ID
  rejection_reason?: string;
  
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface CreateUserData {
  email: string;
  name: string;
  role: UserRole;
  world_id: string | null;
  xp_total?: number;
  is_active?: boolean;
  verification_status?: VerificationStatus;
  verification_data?: {
    employee_id?: string;
    phone?: string;
    notes?: string;
  };
}

export interface UpdateUserData {
  name?: string;
  role?: UserRole;
  world_id?: string | null;
  xp_total?: number;
  syndicate_id?: string | null;
  is_active?: boolean;
  verification_status?: VerificationStatus;
  verification_date?: Timestamp;
  verified_by?: string;
  rejection_reason?: string;
  // Guardián
  guardian_type?: GuardianType;
  guardian_nickname?: string;
  guardian_type_changed_at?: string;
}

export interface UserProfile extends User {
  total_missions_completed?: number;
  total_badges?: number;
  current_rank?: number;
}

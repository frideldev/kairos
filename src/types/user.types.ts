import { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'docente' | 'estudiante';
export type VerificationStatus = 'pending' | 'approved' | 'rejected';

// ============================================
// TIPOS PARA EL SISTEMA DE GUARDIANES Y RACHA
// ============================================

export type GuardianType = 'ignis' | 'zara' | 'petra' | 'luna' | 'flora' | 'nox';

export interface StreakActivityEntry {
  date: string;                                              // "YYYY-MM-DD"
  triggers: ('qr' | 'daily_mission' | 'mission_delivery')[]; // qué contó ese día
  justified: boolean;                                        // día con justificación activa
  shield_used: boolean;                                      // escudo consumido ese día
}

export interface StreakData {
  current_streak: number;          // días consecutivos activos
  longest_streak: number;          // récord histórico
  last_streak_date: string;        // "YYYY-MM-DD" — último día que sumó a racha

  streak_shield_count: number;     // escudos disponibles (máx 3)
  shield_active_until?: string;    // ISO date — si hay un escudo activo ahora
  shield_used_dates: string[];     // historial de fechas en que se usó escudo

  milestones_reached: number[];    // ej: [7, 14, 30]
  total_streak_days: number;       // suma histórica de todos los días de racha

  // Últimos 60 días para heatmap (~3KB, vive dentro del doc users)
  activity_log: StreakActivityEntry[];
}

export interface User {
  id: string;
  email: string;
  name: string;
  first_name?: string; // Para BadgesPanel
  last_name?: string;  // Para BadgesPanel
  role: UserRole;
  world_id: string | null;
  xp_total?: number;
  syndicate_id?: string | null;
  is_active: boolean;
  
  // Guardián Kairos
  guardian_type?: GuardianType;         // mascota elegida
  guardian_nickname?: string;           // nombre personalizado del guardián
  guardian_type_changed_at?: string;    // ISO date — solo se permite 1 cambio

  // Racha diaria
  streak_data?: StreakData;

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
  // Racha
  streak_data?: StreakData;
}

export interface UserProfile extends User {
  total_missions_completed?: number;
  total_badges?: number;
  current_rank?: number;
}

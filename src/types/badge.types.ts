import { Timestamp } from 'firebase/firestore';

export type BadgeType = 
  | 'first_mission' 
  | 'speed_demon' 
  | 'consistent' 
  | 'top_10' 
  | 'syndicate_hero'
  | 'perfect_mission'
  | 'night_owl'
  | 'early_bird'
  | 'xp_milestone_100'
  | 'xp_milestone_500'
  | 'xp_milestone_1000';

export interface Badge {
  id: string;
  world_id: string;
  user_id: string;
  badge_type: BadgeType;
  earned_at: Timestamp;
  metadata?: Record<string, unknown>;
}

export interface CreateBadgeData {
  world_id: string;
  user_id: string;
  badge_type: BadgeType;
  metadata?: Record<string, unknown>;
}

export interface BadgeDefinition {
  type: BadgeType;
  name: string;
  description: string;
  icon: string;
  color: string;
}

export const BADGE_DEFINITIONS: Record<BadgeType, BadgeDefinition> = {
  first_mission: {
    type: 'first_mission',
    name: 'Primera Misión',
    description: 'Completaste tu primera misión',
    icon: '🎯',
    color: 'bg-blue-500'
  },
  speed_demon: {
    type: 'speed_demon',
    name: 'Demonio Veloz',
    description: 'Completaste una misión en menos de 1 hora',
    icon: '⚡',
    color: 'bg-yellow-500'
  },
  consistent: {
    type: 'consistent',
    name: 'Consistente',
    description: 'Completaste tareas 7 días seguidos',
    icon: '📅',
    color: 'bg-green-500'
  },
  top_10: {
    type: 'top_10',
    name: 'Top 10',
    description: 'Entraste al top 10 del ranking',
    icon: '🏆',
    color: 'bg-purple-500'
  },
  syndicate_hero: {
    type: 'syndicate_hero',
    name: 'Héroe del Sindicato',
    description: 'Aportaste más del 50% del XP de tu sindicato',
    icon: '🛡️',
    color: 'bg-red-500'
  },
  perfect_mission: {
    type: 'perfect_mission',
    name: 'Misión Perfecta',
    description: 'Completaste todas las tareas de una misión',
    icon: '✨',
    color: 'bg-pink-500'
  },
  night_owl: {
    type: 'night_owl',
    name: 'Búho Nocturno',
    description: 'Completaste tareas entre 12 AM y 6 AM',
    icon: '🦉',
    color: 'bg-indigo-500'
  },
  early_bird: {
    type: 'early_bird',
    name: 'Madrugador',
    description: 'Completaste tareas antes de las 7 AM',
    icon: '🐦',
    color: 'bg-orange-500'
  },
  xp_milestone_100: {
    type: 'xp_milestone_100',
    name: '100 XP',
    description: 'Alcanzaste 100 XP totales',
    icon: '💯',
    color: 'bg-teal-500'
  },
  xp_milestone_500: {
    type: 'xp_milestone_500',
    name: '500 XP',
    description: 'Alcanzaste 500 XP totales',
    icon: '🌟',
    color: 'bg-cyan-500'
  },
  xp_milestone_1000: {
    type: 'xp_milestone_1000',
    name: '1000 XP',
    description: 'Alcanzaste 1000 XP totales',
    icon: '💎',
    color: 'bg-emerald-500'
  }
};

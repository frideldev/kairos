import { createContext, useState, useCallback, useEffect, useContext } from 'react';
import type { ReactNode } from 'react';
import { AuthContext } from './AuthContext';
import type { BadgeType } from '../types/badge.types';

export type NotificationType =
  | 'badge'
  | 'mission_urgent'
  | 'rank_change'
  | 'syndicate'
  | 'xp_gained'
  | 'guardian_evolution'
  | 'streak_milestone'
  | 'mission_approved'
  | 'justification_granted';

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  icon?: string;
  read: boolean;
  timestamp: Date;
  data?: Record<string, unknown>;
}

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  addNotification: (notification: Omit<Notification, 'id' | 'read' | 'timestamp'>) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearNotifications: () => void;
  showBadgeNotification: (badgeType: BadgeType, badgeName: string) => void;
  showGuardianEvolution: (guardianLabel: string, phaseName: string) => void;
  showStreakMilestone: (days: number) => void;
  showMissionApproved: (missionTitle: string, xp: number) => void;
}

// eslint-disable-next-line react-refresh/only-export-components
export const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider = ({ children }: { children: ReactNode }) => {
  const authContext = useContext(AuthContext);
  const user = authContext?.userProfile;
  
  const [notifications, setNotifications] = useState<Notification[]>(() => {
    // Cargar notificaciones del localStorage
    if (user?.id) {
      const stored = localStorage.getItem(`notifications_${user.id}`);
      if (stored) {
        try {
          const parsed = JSON.parse(stored) as Notification[];
          return parsed.map((n) => ({
            ...n,
            timestamp: new Date(n.timestamp)
          }));
        } catch {
          return [];
        }
      }
    }
    return [];
  });

  // Guardar notificaciones en localStorage cuando cambien
  useEffect(() => {
    if (user?.id) {
      localStorage.setItem(`notifications_${user.id}`, JSON.stringify(notifications));
    }
  }, [notifications, user?.id]);

  const unreadCount = notifications.filter(n => !n.read).length;

  const addNotification = useCallback((notification: Omit<Notification, 'id' | 'read' | 'timestamp'>) => {
    const newNotification: Notification = {
      ...notification,
      id: `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      read: false,
      timestamp: new Date()
    };

    setNotifications(prev => [newNotification, ...prev].slice(0, 50)); // Mantener solo las últimas 50
  }, []);

  const markAsRead = useCallback((id: string) => {
    setNotifications(prev =>
      prev.map(notif =>
        notif.id === id ? { ...notif, read: true } : notif
      )
    );
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications(prev =>
      prev.map(notif => ({ ...notif, read: true }))
    );
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
    if (user?.id) {
      localStorage.removeItem(`notifications_${user.id}`);
    }
  }, [user]);

  const showBadgeNotification = useCallback((badgeType: BadgeType, badgeName: string) => {
    addNotification({
      type: 'badge',
      title: '🎉 ¡Nuevo Badge!',
      message: `Has desbloqueado: ${badgeName}`,
      icon: '🏆',
      data: { badgeType }
    });
  }, [addNotification]);

  const showGuardianEvolution = useCallback((guardianLabel: string, phaseName: string) => {
    addNotification({
      type: 'guardian_evolution',
      title: '✨ ¡Tu Guardián evolucionó!',
      message: `${guardianLabel} ahora es ${phaseName}`,
      icon: '🌟',
    });
  }, [addNotification]);

  const showStreakMilestone = useCallback((days: number) => {
    addNotification({
      type: 'streak_milestone',
      title: `🔥 ¡${days} días de racha!`,
      message: `¡Increíble constancia! Llevas ${days} días consecutivos activo.`,
      icon: '🏅',
    });
  }, [addNotification]);

  const showMissionApproved = useCallback((missionTitle: string, xp: number) => {
    addNotification({
      type: 'mission_approved',
      title: '✅ Misión aprobada',
      message: `"${missionTitle}" fue aprobada. +${xp} XP`,
      icon: '⭐',
    });
  }, [addNotification]);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        addNotification,
        markAsRead,
        markAllAsRead,
        clearNotifications,
        showBadgeNotification,
        showGuardianEvolution,
        showStreakMilestone,
        showMissionApproved,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return context;
};

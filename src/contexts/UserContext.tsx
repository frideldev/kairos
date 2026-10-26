import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { ReactNode } from 'react';
import type { User } from '../types/user.types';
import { userService } from '../services/user.service';
import { useAuth } from '../hooks/useAuth';
import { CacheService, CacheKeys, CacheTTL } from '../services/cache.service';

interface UserContextType {
  userProfile: User | null;
  loading: boolean;
  error: string | null;
  refreshUserProfile: () => Promise<void>;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export const UserProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [userProfile, setUserProfile] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshUserProfile = useCallback(async () => {
    if (!user?.uid) {
      setUserProfile(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      
      // ✅ OPTIMIZADO: Usar caché para perfil de usuario
      const cacheKey = CacheKeys.user(user.uid);
      const profile = await CacheService.cached(
        cacheKey,
        () => userService.getById(user.uid),
        CacheTTL.LONG  // 15 minutos
      );
      
      setUserProfile(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar perfil');
      console.error('Error loading user profile:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    refreshUserProfile();
  }, [refreshUserProfile]);

  return (
    <UserContext.Provider
      value={{
        userProfile,
        loading,
        error,
        refreshUserProfile
      }}
    >
      {children}
    </UserContext.Provider>
  );
};

// The module intentionally exports a context hook alongside its provider.
// eslint-disable-next-line react-refresh/only-export-components
export const useUserProfile = () => {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUserProfile must be used within a UserProvider');
  }
  return context;
};

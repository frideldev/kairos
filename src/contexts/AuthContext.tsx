import { createContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { 
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
import { auth } from '../config/firebase-auth';
import type { User, UserRole } from '../types/user.types';

interface AuthContextType {
  user: FirebaseUser | null;
  userProfile: User | null;
  userRole: UserRole | null;
  worldId: string | null;
  loading: boolean;
  loadingProfile: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isDocente: boolean;
  isEstudiante: boolean;
  refreshUserProfile: (userId?: string) => Promise<void>;
}

// The context is exported for consumers throughout the app, not for Fast Refresh.
// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingProfile, setLoadingProfile] = useState(false);

  // Refresh user profile from Firestore
  const refreshUserProfile = async (requestedUserId?: string) => {
    const userId = requestedUserId ?? user?.uid;
    if (!userId) {
      setUserProfile(null);
      setLoadingProfile(false);
      return;
    }

    // Si ya estamos cargando, no hacer nada para evitar múltiples cargas
    if (loadingProfile && !requestedUserId) {
      return;
    }

    try {
      setLoadingProfile(true);
      const { userService } = await import('../services/user.service');
      const profile = await userService.getById(userId);
      if (profile) {
        setUserProfile(profile);
      } else {
        setUserProfile(null);
      }
    } catch (error) {
      console.error('❌ AuthContext: Error loading user profile:', error);
      setUserProfile(null);
    } finally {
      setLoadingProfile(false);
    }
  };

  // Listen to Firebase Auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  // Load user profile when Firebase user changes
  useEffect(() => {
    if (user) {
      refreshUserProfile();
    } else {
      setUserProfile(null);
      setLoadingProfile(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const login = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const loginWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    const userCredential = await signInWithPopup(auth, provider);
    
    // Check if user profile exists, if not redirect to complete registration
    const { userService } = await import('../services/user.service');
    await userService.getById(userCredential.user.uid);
    // Profile existence will be handled by app routing
  };

  const logout = async () => {
    await signOut(auth);
    setUserProfile(null);
  };

  const value: AuthContextType = {
    user,
    userProfile,
    userRole: userProfile?.role || null,
    worldId: userProfile?.world_id || null,
    loading,
    loadingProfile,
    login,
    loginWithGoogle,
    logout,
    refreshUserProfile,
    isAuthenticated: !!user,
    isAdmin: userProfile?.role === 'admin',
    isDocente: userProfile?.role === 'docente',
    isEstudiante: userProfile?.role === 'estudiante',
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

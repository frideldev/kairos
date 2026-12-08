import { createContext, useState, useEffect, useRef, useCallback } from 'react';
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
import { queryClient } from '../config/query-client';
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
  const loadingProfileRef = useRef(false);
  const inFlightProfileRef = useRef<{ userId: string; promise: Promise<void> } | null>(null);

  // Refresh user profile from Firestore (deduplicated per userId via refs)
  const refreshUserProfile = useCallback(async (requestedUserId?: string) => {
    const userId = requestedUserId ?? user?.uid;
    if (!userId) {
      setUserProfile(null);
      loadingProfileRef.current = false;
      setLoadingProfile(false);
      return;
    }

    if (
      loadingProfileRef.current &&
      inFlightProfileRef.current?.userId === userId
    ) {
      return inFlightProfileRef.current.promise;
    }

    const requestPromise = (async () => {
      try {
        loadingProfileRef.current = true;
        setLoadingProfile(true);
        const { userService } = await import('../services/user.service');
        const profile = await userService.getById(userId);
        setUserProfile(profile ?? null);
      } catch (error) {
        console.error('❌ AuthContext: Error loading user profile:', error);
        setUserProfile(null);
      } finally {
        loadingProfileRef.current = false;
        setLoadingProfile(false);
        if (inFlightProfileRef.current?.userId === userId) {
          inFlightProfileRef.current = null;
        }
      }
    })();

    inFlightProfileRef.current = { userId, promise: requestPromise };
    return requestPromise;
  }, [user?.uid]);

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
    if (user?.uid) {
      void refreshUserProfile(user.uid);
    } else {
      setUserProfile(null);
      loadingProfileRef.current = false;
      setLoadingProfile(false);
    }
  }, [user?.uid, refreshUserProfile]);

  const login = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const loginWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
    // onAuthStateChanged triggers a single profile load via refreshUserProfile
  };

  const logout = async () => {
    await signOut(auth);
    setUserProfile(null);
    queryClient.clear();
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

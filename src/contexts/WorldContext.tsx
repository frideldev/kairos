import React, { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { World } from '../types/world.types';
import { worldService } from '../services/world.service';

interface WorldContextType {
  worlds: World[];
  currentWorld: World | null;
  setCurrentWorld: (world: World | null) => void;
  loading: boolean;
  error: string | null;
  refreshWorlds: () => Promise<void>;
}

const WorldContext = createContext<WorldContextType | undefined>(undefined);

export const WorldProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [worlds, setWorlds] = useState<World[]>([]);
  const [currentWorld, setCurrentWorld] = useState<World | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshWorlds = async () => {
    try {
      setLoading(true);
      setError(null);
      const activeWorlds = await worldService.getActive();
      setWorlds(activeWorlds);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar worlds');
      console.error('Error loading worlds:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshWorlds();
  }, []);

  return (
    <WorldContext.Provider
      value={{
        worlds,
        currentWorld,
        setCurrentWorld,
        loading,
        error,
        refreshWorlds
      }}
    >
      {children}
    </WorldContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useWorld = () => {
  const context = useContext(WorldContext);
  if (context === undefined) {
    throw new Error('useWorld must be used within a WorldProvider');
  }
  return context;
};

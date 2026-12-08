/**
 * 🚀 Cache Service - Optimización de Firestore
 * 
 * Implementa caché con TTL (Time To Live) para reducir lecturas redundantes
 * Usa LocalStorage para persistencia entre sesiones
 */

interface CacheItem<T> {
  value: T;
  expiry: number;
  key: string;
}

export class CacheService {
  private static memoryCache: Map<string, CacheItem<unknown>> = new Map();
  
  /**
   * Almacena un valor en caché con TTL
   * @param key - Clave única del caché
   * @param value - Valor a cachear
   * @param ttl - Time to live en milisegundos (default: 5 minutos)
   */
  static set<T>(key: string, value: T, ttl = 300000): void {
    const item: CacheItem<T> = {
      value,
      expiry: Date.now() + ttl,
      key
    };
    
    // Memory cache (rápido)
    this.memoryCache.set(key, item);
    
    // LocalStorage cache (persistente)
    try {
      localStorage.setItem(`cache_${key}`, JSON.stringify(item));
    } catch (error) {
      console.warn('LocalStorage full, skipping cache:', error);
    }
  }
  
  /**
   * Obtiene un valor del caché
   * @param key - Clave del caché
   * @returns El valor cacheado o null si expiró/no existe
   */
  static get<T>(key: string): T | null {
    // Primero buscar en memoria (más rápido)
    const memItem = this.memoryCache.get(key);
    if (memItem) {
      if (Date.now() < memItem.expiry) {
        return memItem.value as T;
      }
      // Expirado, limpiar
      this.memoryCache.delete(key);
    }
    
    // Buscar en localStorage
    try {
      const item = localStorage.getItem(`cache_${key}`);
      if (!item) return null;
      
      const parsed: CacheItem<T> = JSON.parse(item);
      
      // Verificar expiración
      if (Date.now() > parsed.expiry) {
        localStorage.removeItem(`cache_${key}`);
        return null;
      }
      
      // Restaurar a memoria para siguiente acceso
      this.memoryCache.set(key, parsed);
      return parsed.value;
    } catch (error) {
      console.error('Error reading cache:', error);
      return null;
    }
  }
  
  /**
   * Invalida un valor específico del caché
   */
  static invalidate(key: string): void {
    this.memoryCache.delete(key);
    localStorage.removeItem(`cache_${key}`);
  }
  
  /**
   * Invalida múltiples claves que coincidan con un patrón
   */
  static invalidatePattern(pattern: string): void {
    // Invalidar memoria
    for (const key of this.memoryCache.keys()) {
      if (key.includes(pattern)) {
        this.memoryCache.delete(key);
      }
    }
    
    // Invalidar localStorage
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('cache_') && key.includes(pattern)) {
          localStorage.removeItem(key);
        }
      }
    } catch (error) {
      console.error('Error invalidating cache pattern:', error);
    }
  }
  
  /**
   * Limpia todo el caché
   */
  static clear(): void {
    this.memoryCache.clear();
    
    try {
      // Limpiar solo claves de caché
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('cache_')) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach(key => localStorage.removeItem(key));
    } catch (error) {
      console.error('Error clearing cache:', error);
    }
  }
  
  /**
   * Wrapper para ejecutar una función con caché
   */
  static async cached<T>(
    key: string,
    fn: () => Promise<T>,
    ttl = 300000
  ): Promise<T> {
    // Intentar obtener del caché
    const cached = this.get<T>(key);
    if (cached !== null) {
      console.log(`📦 Cache HIT: ${key}`);
      return cached;
    }
    
    // No está en caché, ejecutar función
    console.log(`🔍 Cache MISS: ${key} - Fetching...`);
    const result = await fn();
    
    // Guardar en caché
    this.set(key, result, ttl);
    return result;
  }
  
  /**
   * Obtiene estadísticas del caché
   */
  static getStats(): { memorySize: number; localStorageSize: number } {
    let localStorageSize = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('cache_')) {
          localStorageSize++;
        }
      }
    } catch (error) {
      console.error('Error getting cache stats:', error);
    }
    
    return {
      memorySize: this.memoryCache.size,
      localStorageSize
    };
  }
}

/**
 * TTL presets comunes
 */
export const CacheTTL = {
  SHORT: 60000,        // 1 minuto
  MEDIUM: 300000,      // 5 minutos
  LONG: 900000,        // 15 minutos
  VERY_LONG: 1800000,  // 30 minutos
  HOUR: 3600000        // 1 hora
};

/**
 * Generadores de claves de caché
 */
export const CacheKeys = {
  user: (userId: string) => `user_${userId}`,
  userCourses: (userId: string) => `user_courses_${userId}`,
  courseEnrollments: (courseId: string) => `course_enrollments_${courseId}`,
  courseMissions: (courseId: string) => `course_missions_${courseId}`,
  userProgress: (userId: string) => `user_progress_${userId}`,
  worldStudents: (worldId: string) => `world_students_${worldId}`,
  missionTasks: (missionId: string) => `mission_tasks_${missionId}`,
  syndicate: (syndicateId: string) => `syndicate_${syndicateId}`
};

/**
 * Hook para invalidar caché relacionado con actualizaciones
 */
export const InvalidateCache = {
  onUserUpdate: (userId: string) => {
    CacheService.invalidate(CacheKeys.user(userId));
    CacheService.invalidatePattern(`user_${userId}`);
  },
  
  onCourseUpdate: (courseId: string) => {
    CacheService.invalidate(CacheKeys.courseEnrollments(courseId));
    CacheService.invalidate(CacheKeys.courseMissions(courseId));
    CacheService.invalidatePattern(`course_${courseId}`);
  },
  
  onMissionUpdate: (missionId: string) => {
    CacheService.invalidate(CacheKeys.missionTasks(missionId));
    CacheService.invalidatePattern(`mission_${missionId}`);
  },
  
  onProgressUpdate: (userId: string) => {
    CacheService.invalidate(CacheKeys.userProgress(userId));
    CacheService.invalidatePattern(`progress_${userId}`);
  }
};

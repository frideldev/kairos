/**
 * Caché en memoria por pestaña/sesión.
 *
 * REGLA DE ORO — qué SE cachea vs qué NO:
 *  ✅ Listas de usuarios (ranking) .........  TTL 90 s   — xp cambia al aprobar, pequeño delay aceptable
 *  ✅ Cursos / etapas .......................  TTL 5 min  — cambian con poca frecuencia durante uso
 *  ✅ Misiones / tareas (definiciones) .....  TTL 5 min  — el docente las crea con antelación
 *  ❌ Progress / approval_status ...........  SIN CACHÉ  — son las "devoluciones" alumno-docente
 *  ❌ attendance_records / QR ..............  SIN CACHÉ  — escritura en tiempo real
 *  ❌ Inscripciones (enrollments) ..........  SIN CACHÉ  — pueden cambiar durante la sesión
 */

type CacheEntry<T> = { data: T; expiresAt: number };

// Almacén en memoria — vive mientras la pestaña esté abierta
const store = new Map<string, CacheEntry<unknown>>();

/** TTLs recomendados (ms) */
export const CACHE_TTL = {
  /** 90 s — lista de estudiantes para ranking: ligero retraso en XP actualizado, aceptable */
  RANKING: 90_000,
  /** 5 min — definiciones estáticas: cursos, etapas, misiones, tareas */
  CONTENT: 300_000,
} as const;

/**
 * Devuelve el valor cacheado si aún es válido; si no, ejecuta `fetcher`,
 * guarda el resultado y lo devuelve.
 *
 * @param key     Clave única del caché (e.g. `course_abc123`)
 * @param ttlMs   Tiempo de vida en milisegundos
 * @param fetcher Función que obtiene el dato fresco desde Firestore
 */
export async function cachedFetch<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>
): Promise<T> {
  const now = Date.now();
  const entry = store.get(key) as CacheEntry<T> | undefined;

  if (entry && entry.expiresAt > now) {
    return entry.data;
  }

  const data = await fetcher();
  store.set(key, { data, expiresAt: now + ttlMs });
  return data;
}

/** Elimina entradas específicas del caché (usar cuando se sabe que el dato cambió). */
export function invalidateCache(...keys: string[]): void {
  keys.forEach(k => store.delete(k));
}

/**
 * Elimina todas las entradas cuya clave comience con `prefix`.
 * Útil para invalidar todo lo relacionado con un recurso.
 *
 * @example
 *   invalidateCachePrefix('course_abc123')  // borra course_abc123, stages_course_abc123, etc.
 */
export function invalidateCachePrefix(prefix: string): void {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key);
  }
}

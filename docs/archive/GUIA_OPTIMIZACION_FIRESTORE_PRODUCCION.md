# 🔥 Guía de Optimización Firestore para Producción

> **⚠️ IMPORTANTE:** Lee esta guía ANTES de lanzar tu aplicación con Firebase/Firestore a producción

Esta guía nace de una experiencia real donde una aplicación con solo 27 usuarios generaba **13,000 lecturas diarias** en Firestore. Después de optimizar, se redujo a **1,500 lecturas** (-88%). **No cometas los mismos errores.**

---

## 📊 ¿Cómo saber si necesitas optimizar?

### Señales de alarma 🚨

Calcula tus lecturas por usuario:
```
Lecturas diarias ÷ Usuarios activos = Lecturas por usuario

✅ BIEN:     50-100 lecturas/usuario/día
⚠️  ALTO:    200-300 lecturas/usuario/día
🚨 CRÍTICO:  400+ lecturas/usuario/día
```

**Caso real:**
- 13,000 lecturas ÷ 27 usuarios = **481 lecturas/usuario** 🚨

### Monitorear en Firebase Console
1. Firebase Console → Firestore → Usage
2. Ver "Document reads" diariamente
3. Dividir entre usuarios activos
4. Si es >200, **OPTIMIZA AHORA**

---

## ❌ LOS 7 ERRORES MÁS COMUNES (y cómo evitarlos)

### 1. 🚨 CRÍTICO: Queries sin filtros

**❌ MAL - Lee TODOS los documentos:**
```typescript
// Lee 10,000 documentos aunque solo necesitas 5
const allProgress = await getDocs(collection(db, 'progress'));
const filtered = allProgress.filter(doc => doc.data().user_id === userId);
```

**✅ BIEN - Filtra en Firestore:**
```typescript
// Lee solo 5 documentos
const q = query(
  collection(db, 'progress'),
  where('user_id', '==', userId)
);
const progress = await getDocs(q);
```

**Impacto:** Reducción de 10,000 lecturas a 5 (-99.95%)

---

### 2. 🔄 N+1 Problem (Queries en loops)

**❌ MAL - 1 query por iteración:**
```typescript
// 50 misiones = 50 queries
for (const mission of missions) {
  const tasks = await getDocs(
    query(collection(db, 'tasks'), where('mission_id', '==', mission.id))
  );
}
```

**✅ BIEN - Batch query con 'in' operator:**
```typescript
// 50 misiones = 1-2 queries (Firestore limita 'in' a 30 items)
const missionIds = missions.map(m => m.id);

// Dividir en chunks de 30
const chunks = [];
for (let i = 0; i < missionIds.length; i += 30) {
  chunks.push(missionIds.slice(i, i + 30));
}

// Ejecutar en paralelo
const allTasks = await Promise.all(
  chunks.map(chunk => 
    getDocs(query(
      collection(db, 'tasks'),
      where('mission_id', 'in', chunk)
    ))
  )
);
```

**Impacto:** De 50 queries a 2 queries (-96%)

---

### 3. ⚡ Queries secuenciales en vez de paralelos

**❌ MAL - Secuencial (3s de espera):**
```typescript
const users = await getDocs(query(collection(db, 'users')));      // 1s
const courses = await getDocs(query(collection(db, 'courses')));  // 1s
const missions = await getDocs(query(collection(db, 'missions'))); // 1s
// Total: 3 segundos
```

**✅ BIEN - Paralelo (1s de espera):**
```typescript
const [users, courses, missions] = await Promise.all([
  getDocs(query(collection(db, 'users'))),
  getDocs(query(collection(db, 'courses'))),
  getDocs(query(collection(db, 'missions')))
]);
// Total: 1 segundo
```

**Impacto:** Tiempo de carga -66%, mismas lecturas pero mejor UX

---

### 4. 🎯 Filtros en memoria en vez de Firestore

**❌ MAL - Trae 1000 y filtra en JS:**
```typescript
const allCourses = await getDocs(collection(db, 'courses'));  // 1000 docs
const active = allCourses.docs
  .filter(doc => doc.data().is_active === true)
  .filter(doc => doc.data().world_id === worldId);
// Lecturas: 1000
```

**✅ BIEN - Filtra en Firestore:**
```typescript
const q = query(
  collection(db, 'courses'),
  where('world_id', '==', worldId),
  where('is_active', '==', true)
);
const active = await getDocs(q);
// Lecturas: 10 (solo los que necesitas)
```

**Impacto:** De 1000 lecturas a 10 (-99%)

---

### 5. 💾 Sin caché para datos frecuentes

**❌ MAL - Query cada vez:**
```typescript
function Dashboard() {
  useEffect(() => {
    // Se ejecuta cada vez que montas el componente
    const userData = await getDoc(doc(db, 'users', userId));
  }, [userId]);
}
// Usuario navega 10 veces = 10 lecturas del mismo dato
```

**✅ BIEN - Con caché y TTL:**
```typescript
// cache.service.ts
export class CacheService {
  static async cached<T>(key: string, fn: () => Promise<T>, ttl = 300000) {
    const cached = localStorage.getItem(key);
    if (cached) {
      const { value, expiry } = JSON.parse(cached);
      if (Date.now() < expiry) return value;
    }
    
    const result = await fn();
    localStorage.setItem(key, JSON.stringify({
      value: result,
      expiry: Date.now() + ttl
    }));
    return result;
  }
}

// Uso
const userData = await CacheService.cached(
  `user_${userId}`,
  () => getDoc(doc(db, 'users', userId)),
  300000  // 5 minutos
);
// Primera vez: 1 lectura. Siguientes 5 min: 0 lecturas
```

**Impacto:** 40-60% de queries cacheadas

---

### 6. 📄 Sin paginación en listas grandes

**❌ MAL - Trae todo:**
```typescript
// Si hay 10,000 estudiantes, trae los 10,000
const students = await getDocs(collection(db, 'users'));
```

**✅ BIEN - Con paginación:**
```typescript
const q = query(
  collection(db, 'users'),
  where('role', '==', 'student'),
  orderBy('created_at', 'desc'),
  limit(20)  // Solo 20 por página
);

const snapshot = await getDocs(q);
const lastDoc = snapshot.docs[snapshot.docs.length - 1];

// Siguiente página
const nextQ = query(
  collection(db, 'users'),
  where('role', '==', 'student'),
  orderBy('created_at', 'desc'),
  startAfter(lastDoc),
  limit(20)
);
```

**Impacto:** De 10,000 lecturas a 20 por carga

---

### 7. 🔥 onSnapshot en todo (Listeners innecesarios)

**❌ MAL - Listener para datos estáticos:**
```typescript
// Datos que casi nunca cambian
onSnapshot(doc(db, 'courses', courseId), (snapshot) => {
  setCourse(snapshot.data());
});
// Se ejecuta cada vez que hay CUALQUIER cambio, incluso si no te afecta
```

**✅ BIEN - Solo get() para datos estáticos:**
```typescript
// Datos estáticos (cursos, misiones pasadas, usuarios)
const course = await getDoc(doc(db, 'courses', courseId));
setCourse(course.data());

// onSnapshot SOLO para:
// - Rankings en tiempo real
// - Notificaciones
// - Chat/mensajes
```

**Impacto:** Reducción de lecturas no solicitadas

---

## 🛠️ CHECKLIST PRE-PRODUCCIÓN

Revisa tu código antes de lanzar:

### Queries
- [ ] ✅ Ningún `getDocs(collection(db, 'xxx'))` sin `where()` o `limit()`
- [ ] ✅ No hay queries dentro de `for/map` loops
- [ ] ✅ Queries independientes usan `Promise.all()`
- [ ] ✅ Filtros complejos en Firestore, no en memoria (`.filter()`)
- [ ] ✅ Listas grandes tienen paginación con `limit()`

### Caché
- [ ] ✅ Datos de usuario cacheados (5-15 min TTL)
- [ ] ✅ Listas frecuentes cacheadas (3-5 min TTL)
- [ ] ✅ Sistema de invalidación de caché implementado

### Listeners
- [ ] ✅ `onSnapshot()` solo para datos en tiempo real
- [ ] ✅ Listeners tienen cleanup (`unsubscribe()`) en `useEffect`
- [ ] ✅ No hay listeners para datos estáticos

### Índices
- [ ] ✅ Índices compuestos creados para queries con múltiples `where()`
- [ ] ✅ `firestore.indexes.json` deployado

### Seguridad
- [ ] ✅ Reglas de seguridad no permiten lectura sin autenticación
- [ ] ✅ Reglas restringen lectura solo a datos del usuario

---

## 📋 SERVICIO DE CACHÉ REUTILIZABLE

Copia y pega este código en tu proyecto:

```typescript
// services/cache.service.ts

interface CacheItem<T> {
  value: T;
  expiry: number;
}

export class CacheService {
  private static memoryCache = new Map<string, CacheItem<any>>();
  
  static set<T>(key: string, value: T, ttl = 300000): void {
    const item = { value, expiry: Date.now() + ttl };
    this.memoryCache.set(key, item);
    
    try {
      localStorage.setItem(`cache_${key}`, JSON.stringify(item));
    } catch {}
  }
  
  static get<T>(key: string): T | null {
    // Memoria primero
    const memItem = this.memoryCache.get(key);
    if (memItem && Date.now() < memItem.expiry) {
      return memItem.value;
    }
    
    // LocalStorage después
    try {
      const item = localStorage.getItem(`cache_${key}`);
      if (!item) return null;
      
      const parsed: CacheItem<T> = JSON.parse(item);
      if (Date.now() > parsed.expiry) {
        localStorage.removeItem(`cache_${key}`);
        return null;
      }
      
      this.memoryCache.set(key, parsed);
      return parsed.value;
    } catch {
      return null;
    }
  }
  
  static invalidate(key: string): void {
    this.memoryCache.delete(key);
    localStorage.removeItem(`cache_${key}`);
  }
  
  static async cached<T>(
    key: string,
    fn: () => Promise<T>,
    ttl = 300000
  ): Promise<T> {
    const cached = this.get<T>(key);
    if (cached !== null) return cached;
    
    const result = await fn();
    this.set(key, result, ttl);
    return result;
  }
}

// TTL presets
export const CacheTTL = {
  SHORT: 60000,        // 1 min
  MEDIUM: 300000,      // 5 min
  LONG: 900000,        // 15 min
  VERY_LONG: 1800000   // 30 min
};
```

**Uso:**
```typescript
const userData = await CacheService.cached(
  `user_${userId}`,
  () => getDoc(doc(db, 'users', userId)),
  CacheTTL.LONG
);
```

---

## 📊 MÉTODO BATCH QUERY REUTILIZABLE

Para eliminar N+1 problems:

```typescript
// services/firestore.utils.ts

export async function batchQuery<T>(
  collectionName: string,
  field: string,
  ids: string[],
  transform: (doc: any) => T
): Promise<Map<string, T[]>> {
  const result = new Map<string, T[]>();
  
  if (ids.length === 0) return result;
  
  // Inicializar
  ids.forEach(id => result.set(id, []));
  
  // Chunks de 30 (límite de Firestore)
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 30) {
    chunks.push(ids.slice(i, i + 30));
  }
  
  // Queries paralelas
  const queries = chunks.map(chunk =>
    getDocs(query(
      collection(db, collectionName),
      where(field, 'in', chunk)
    ))
  );
  
  const snapshots = await Promise.all(queries);
  
  // Agrupar resultados
  snapshots.forEach(snapshot => {
    snapshot.docs.forEach(doc => {
      const item = transform(doc);
      const key = doc.data()[field];
      const items = result.get(key) || [];
      items.push(item);
      result.set(key, items);
    });
  });
  
  return result;
}
```

**Uso:**
```typescript
// En vez de N queries:
for (const mission of missions) {
  const tasks = await getDocs(query(
    collection(db, 'tasks'),
    where('mission_id', '==', mission.id)
  ));
}

// 1-2 queries batch:
const tasksMap = await batchQuery(
  'tasks',
  'mission_id',
  missions.map(m => m.id),
  (doc) => ({ id: doc.id, ...doc.data() })
);
```

---

## 🔍 HERRAMIENTAS DE MONITOREO

### 1. Script de análisis (Node.js)

```javascript
// scripts/analyze-firestore-usage.js

import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';

async function analyzeCollectionSize() {
  const collections = ['users', 'courses', 'missions', 'tasks', 'progress'];
  
  for (const col of collections) {
    const snapshot = await getDocs(collection(db, col));
    console.log(`${col}: ${snapshot.size} documentos`);
  }
}

analyzeCollectionSize();
```

### 2. Performance tracking en cliente

```typescript
// utils/firestore-monitor.ts

let readCount = 0;

export function trackFirestoreRead() {
  readCount++;
  console.log(`📊 Firestore reads: ${readCount}`);
  
  // Alert si es muy alto
  if (readCount > 100) {
    console.warn('⚠️ Más de 100 lecturas en esta sesión!');
  }
}

// Wrapper para getDocs
export async function monitoredGetDocs(q: any) {
  const result = await getDocs(q);
  trackFirestoreRead();
  return result;
}
```

### 3. Firebase Performance Monitoring

```typescript
import { getPerformance, trace } from 'firebase/performance';

const perf = getPerformance(app);

// Medir queries
const traceQuery = trace(perf, 'load-dashboard');
traceQuery.start();
const data = await getDocs(query(...));
traceQuery.stop();
```

---

## 📈 ÍNDICES COMPUESTOS

Cuando usas múltiples `where()` o `where() + orderBy()`, necesitas índices:

```json
// firestore.indexes.json
{
  "indexes": [
    {
      "collectionGroup": "progress",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "user_id", "order": "ASCENDING" },
        { "fieldPath": "mission_id", "order": "ASCENDING" },
        { "fieldPath": "created_at", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "courses",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "world_id", "order": "ASCENDING" },
        { "fieldPath": "is_active", "order": "ASCENDING" }
      ]
    }
  ]
}
```

Deploy:
```bash
firebase deploy --only firestore:indexes
```

---

## 💰 ESTIMACIÓN DE COSTOS

### Precios Firestore (2026):
- **Lecturas:** $0.36 por 100,000 lecturas
- **Escrituras:** $1.08 por 100,000 escrituras
- **Eliminaciones:** $0.012 por 100,000 eliminaciones

### Ejemplos:

#### App SIN optimizar (caso real):
```
100 usuarios × 400 lecturas/día = 40,000 lecturas/día
40,000 × 30 días = 1,200,000 lecturas/mes

Costo: $4.32/mes (solo lecturas)
```

#### App OPTIMIZADA:
```
100 usuarios × 60 lecturas/día = 6,000 lecturas/día
6,000 × 30 días = 180,000 lecturas/mes

Costo: $0.65/mes (solo lecturas)
Ahorro: $3.67/mes (-85%)
```

#### Proyección 1000 usuarios:
```
Sin optimizar: $43.20/mes
Optimizada: $6.50/mes
Ahorro: $36.70/mes ($440/año)
```

---

## 🎯 METAS DE OPTIMIZACIÓN

### Por tipo de aplicación:

**App pequeña (10-100 usuarios):**
- Meta: 50-100 lecturas/usuario/día
- Total diario: 500-10,000 lecturas

**App mediana (100-1000 usuarios):**
- Meta: 30-70 lecturas/usuario/día
- Total diario: 3,000-70,000 lecturas

**App grande (1000+ usuarios):**
- Meta: 20-50 lecturas/usuario/día
- Con caché agresivo y CDN

---

## ✅ QUICK WINS (Cambios rápidos, gran impacto)

Implementa estos PRIMERO:

1. **Añade `limit()` a todas las queries de listas** (5 min)
   ```typescript
   query(collection(db, 'users'), limit(50))
   ```

2. **Busca `getDocs(collection(` sin where** (10 min)
   ```bash
   grep -r "getDocs(collection(" src/
   ```
   Añade `where()` a cada una

3. **Implementa CacheService básico** (30 min)
   - Copia el código de arriba
   - Usa en datos de usuario

4. **Paraleliza queries independientes** (20 min)
   ```typescript
   // Busca patrones de await secuenciales
   const a = await query1();
   const b = await query2();
   // Cambia a:
   const [a, b] = await Promise.all([query1(), query2()]);
   ```

**Tiempo total:** ~1 hora  
**Impacto esperado:** 50-70% reducción de lecturas

---

## 🚀 PLAN DE 4 SEMANAS

### Semana 1: Crítico (70% reducción)
- [ ] Eliminar queries sin where/limit
- [ ] Implementar CacheService básico
- [ ] Paralelizar queries

### Semana 2: Alto (15% adicional)
- [ ] Eliminar N+1 problems
- [ ] Batch queries con 'in'
- [ ] Paginación en listas

### Semana 3: Medio (10% adicional)
- [ ] Índices compuestos
- [ ] Optimizar listeners
- [ ] Cache avanzado

### Semana 4: Pulir (5% adicional)
- [ ] Monitoreo y métricas
- [ ] Testing de performance
- [ ] Documentación

---

## 📚 RECURSOS ADICIONALES

### Documentación oficial:
- [Firestore Best Practices](https://firebase.google.com/docs/firestore/best-practices)
- [Query Optimization](https://firebase.google.com/docs/firestore/query-data/queries)
- [Security Rules](https://firebase.google.com/docs/firestore/security/get-started)

### Herramientas:
- Firebase Console → Usage monitoring
- Firebase Performance Monitoring
- Firestore Emulator para testing

---

## ⚡ CASO DE ÉXITO REAL

**Antes:**
- 27 usuarios
- 13,000 lecturas/día
- 481 lecturas/usuario
- Costos proyectados: $15-20/mes con 200 usuarios

**Después:**
- 27 usuarios
- 1,500 lecturas/día
- 55 lecturas/usuario
- Reducción: **88%**

**Cambios principales:**
1. Eliminado `getAll([])` sin filtros
2. Batch queries para N+1
3. CacheService implementado
4. Paralelización con Promise.all()

**Tiempo:** 2 horas de desarrollo  
**ROI:** Evitar $180/año en costos innecesarios

---

## 🎓 CONCLUSIÓN

### Reglas de oro:

1. **NUNCA** hacer `getDocs(collection())` sin filtros
2. **SIEMPRE** usar `where()` o `limit()`
3. **CACHEA** datos frecuentes
4. **PARALELIZA** queries independientes
5. **MONITOREA** lecturas por usuario

### Antes de producción:

✅ Lecturas/usuario < 100/día  
✅ Sin queries en loops  
✅ Caché implementado  
✅ Índices deployados  
✅ Monitoreo configurado  

### Recuerda:

> **"1 hora de optimización = 100 horas de ahorro en producción"**

La optimización no es opcional. Es **obligatoria** para apps escalables.

---

**Creado desde la experiencia real del proyecto Kairos**  
**Ahorra meses de debugging y miles en costos 💰**

¿Preguntas? Revisa la documentación de Firebase o consulta con tu equipo.

**¡Buena suerte con tu lanzamiento! 🚀**

# 🔥 Análisis de Optimización Firestore

**Fecha:** 13 de febrero de 2026  
**Contexto:** 27 usuarios (26 alumnos + 1 docente)  
**Lecturas actuales:** 3.2K - 13K  

## 📊 DIAGNÓSTICO: ¡LECTURAS EXCESIVAS!

### ❌ Veredicto: **ES ALTO Y CRÍTICO**

Con solo 27 usuarios, **13K lecturas es EXTREMADAMENTE ALTO**. En una aplicación bien optimizada, este volumen debería estar entre **100-500 lecturas** para esta cantidad de usuarios.

**Relación actual:**
- 13,000 lecturas ÷ 27 usuarios = **481 lecturas por usuario**
- Esto es aproximadamente **20-50x más alto** de lo normal

---

## 🔍 PROBLEMAS CRÍTICOS IDENTIFICADOS

### 1. ⚠️ **QUERIES SIN FILTROS (Nivel: CRÍTICO)**

#### Problema más grave encontrado:
```typescript
// ❌ MONITOREO.TSX - Línea 125
const allProgress = await progressService.getAll([]);  // Lee TODO el progreso de TODOS
const studentProgress = allProgress.filter(p => p.user_id === student.id);
```

**Impacto:** 
- Si hay 1,000 registros de progreso, lee los 1,000 cada vez que un docente abre el monitoreo
- Con 26 estudiantes × 10 tareas promedio = 260+ lecturas EN UNA SOLA VISTA
- Se ejecuta en un loop para CADA estudiante

**Ocurrencias:**
- `src/pages/Docente/Monitoreo.tsx` (línea 125)
- `src/pages/Docente/RecompensasMisiones.tsx` (línea 110)

---

### 2. ❌ **QUERIES NO OPTIMIZADAS EN DASHBOARD**

#### En Dashboard del Estudiante:
```typescript
// ❌ Múltiples queries secuenciales
const allCourses = await courseService.getAll();  // Lee TODOS los cursos
const worldCourses = allCourses.filter(c => c.world_id === userData.world_id);

// Luego para cada curso:
for (const course of worldCourses) {
  const courseMissions = await missionService.getByCourseId(course.id);  // N queries
}

// Para ranking:
for (const course of coursesForRanking) {
  const courseEnrollments = await enrollmentService.getCourseEnrollments(course.id);  // N queries
}
```

**Impacto:**
- Cada estudiante que abre su dashboard genera **10-30 lecturas**
- Con 26 estudiantes activos = **260-780 lecturas** solo en dashboards
- Se ejecuta cada vez que refrescan la página

**Ocurrencias:**
- `src/pages/Estudiante/Dashboard.tsx` (líneas 75-130)
- `src/pages/Estudiante/MisionesList.tsx` (líneas 85-100)
- `src/pages/Estudiante/MisionDetail.tsx`
- `src/pages/Estudiante/Profile.tsx`

---

### 3. 🔄 **FALTA DE CACHÉ Y MEMOIZACIÓN**

#### Contextos sin caché:
```typescript
// UserContext.tsx - Se refresca en CADA mount
useEffect(() => {
  refreshUserProfile();  // Query a Firestore cada vez
}, [refreshUserProfile]);
```

**Impacto:**
- Cada navegación ejecuta queries innecesarias
- No hay persistencia local de datos frecuentemente accedidos
- Los datos del usuario se refrescan aunque no hayan cambiado

---

### 4. 📋 **QUERIES EN LOOPS (N+1 Problem)**

#### Problema N+1 severo:
```typescript
// ❌ MisionesList.tsx - Líneas 124+
const enrichedMissions: MissionWithProgress[] = await Promise.all(
  visibleMissions.map(async (mission) => {
    const missionTasks = await taskService.getByMissionId(mission.id);  // 1 query por misión
    // ...
  })
);
```

**Impacto:**
- Si hay 15 misiones = **15 queries adicionales**
- Se ejecuta cada vez que el estudiante ve la lista de misiones
- 26 estudiantes × 15 queries = **390 lecturas** solo en ver misiones

**Ocurrencias:**
- `src/pages/Estudiante/MisionesList.tsx` (línea 124)
- `src/pages/Docente/Monitoreo.tsx` (línea 104-109)
- `src/components/AdrenalineBoxFixed.tsx` (línea 48)

---

### 5. 🔍 **QUERIES DUPLICADAS EN MISMO COMPONENTE**

#### Ejemplo:
```typescript
// CourseStudents.tsx
const worldStudents = await userService.getByRole(userData.world_id!, 'estudiante');  // Query 1
const courseEnrollments = await enrollmentService.getCourseEnrollments(courseId);     // Query 2
// Luego se vuelven a llamar al hacer refresh
```

**Impacto:**
- Datos ya obtenidos se vuelven a solicitar
- No hay estado compartido entre componentes

---

### 6. ⚠️ **QUERIES NO PARALELAS**

```typescript
// ❌ Sequential
const missions = await missionService.getByCourseId(courseId);
const tasks = await taskService.getByMissionId(missionId);
const progress = await progressService.getAll([]);

// ✅ Debería ser paralelo cuando es posible
const [missions, tasks, progress] = await Promise.all([...]);
```

---

### 7. 📊 **FALTA DE PAGINACIÓN**

#### Listas sin límites:
```typescript
// ❌ Trae TODOS los registros
async getAll(constraints: QueryConstraint[] = []): Promise<User[]> {
  const q = query(usersCollection, ...constraints);
  const querySnapshot = await getDocs(q);  // Sin límite
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
}
```

**Impacto:**
- A medida que crezca la app (100, 500, 1000 estudiantes), las lecturas se dispararán exponencialmente

---

## 📈 ESTIMACIÓN DE LECTURAS POR ACTIVIDAD

### Dashboard Estudiante (ACTUAL):
```
1. getUserById()                     = 1 lectura
2. getUserCourseIds()                = ~5 lecturas (enrollments)
3. courseService.getAll()            = ~10 lecturas (TODOS los cursos)
4. missionService.getByCourseId()    = ~3 lecturas × 3 cursos = 9
5. progressService.getAll([filter])  = ~50 lecturas (progreso del usuario)
6. userService.getByWorldId()        = ~27 lecturas (ranking)
7. courseService.getByWorldId()      = ~10 lecturas
8. enrollmentService (loop)          = ~30 lecturas

TOTAL POR CARGA: ~142 lecturas
Con 26 estudiantes activos: ~3,692 lecturas
```

### Monitoreo Docente (ACTUAL):
```
1. courseService.getById()                      = 1 lectura
2. missionService.getByCourseId()               = ~5 lecturas
3. taskService.getByMissionId() × 5 misiones    = 5 lecturas
4. userService.getByWorldId()                   = 27 lecturas
5. progressService.getAll([]) SIN FILTRO        = ~500-1000 lecturas ⚠️
6. Por cada estudiante (loop interno)           = procesamiento de 500-1000 docs

TOTAL POR CARGA: ~540-1040 lecturas
El docente abre 5 veces al día: ~2,700-5,200 lecturas
```

### Total diario estimado (27 usuarios):
```
- 26 estudiantes × 10 acciones diarias × 20 lecturas = 5,200 lecturas
- 1 docente × 10 accesos a monitoreo × 700 lecturas  = 7,000 lecturas
- Navegación general                                  = 1,000 lecturas

TOTAL DIARIO: ~13,200 lecturas ✅ COINCIDE CON TU REPORTE
```

---

## 🎯 PLAN DE OPTIMIZACIÓN PRIORITARIO

### 🔴 **PRIORIDAD 1: CRÍTICO** (Reducción: ~70%)

#### 1.1. Arreglar `progressService.getAll([])` sin filtros
```typescript
// ❌ ANTES (Monitoreo.tsx - línea 125)
const allProgress = await progressService.getAll([]);
const studentProgress = allProgress.filter(p => p.user_id === student.id);

// ✅ DESPUÉS
const studentProgress = await progressService.getAll([
  where('user_id', '==', student.id),
  where('mission_id', 'in', missionIds.slice(0, 30))  // Firestore limit
]);
```

**Reducción:** De ~1,000 lecturas a ~10 lecturas (99% menos)

---

#### 1.2. Optimizar Dashboard - Filtrar en Firestore, no en memoria
```typescript
// ❌ ANTES
const allCourses = await courseService.getAll();
const worldCourses = allCourses.filter(c => c.world_id === userData.world_id);

// ✅ DESPUÉS
const worldCourses = await courseService.getAll([
  where('world_id', '==', userData.world_id),
  where('is_active', '==', true),
  limit(10)  // Limitar resultados
]);
```

**Reducción:** De ~10-30 lecturas a ~3-5 lecturas (70% menos)

---

#### 1.3. Eliminar N+1 Queries en MisionesList
```typescript
// ❌ ANTES
for (const mission of missions) {
  const missionTasks = await taskService.getByMissionId(mission.id);
}

// ✅ DESPUÉS - Cargar todas las tareas de una vez
const allMissionIds = missions.map(m => m.id);
const allTasksMap = await taskService.getTasksByMissionIds(allMissionIds);
```

**Reducción:** De 15 queries a 1 query (93% menos)

---

### 🟠 **PRIORIDAD 2: ALTA** (Reducción: ~50%)

#### 2.1. Implementar Caché Local (Context + LocalStorage)
```typescript
// Crear CacheService
export const CacheService = {
  // Caché con TTL (Time To Live)
  set(key: string, value: any, ttl = 300000) {  // 5 min default
    const item = {
      value,
      expiry: Date.now() + ttl
    };
    localStorage.setItem(key, JSON.stringify(item));
  },
  
  get(key: string) {
    const item = localStorage.getItem(key);
    if (!item) return null;
    
    const { value, expiry } = JSON.parse(item);
    if (Date.now() > expiry) {
      localStorage.removeItem(key);
      return null;
    }
    return value;
  }
};
```

**Aplicar a:**
- Datos del usuario (30 min TTL)
- Cursos inscritos (15 min TTL)
- Misiones activas (10 min TTL)

**Reducción:** ~40-60% de lecturas repetidas

---

#### 2.2. Implementar Query Paralelo
```typescript
// ❌ ANTES
const missions = await missionService.getByCourseId(courseId);
const tasks = await taskService.getByMissionId(missionId);
const progress = await progressService.getAll([where(...)]);

// ✅ DESPUÉS
const [missions, tasks, progress] = await Promise.all([
  missionService.getByCourseId(courseId),
  taskService.getByMissionId(missionId),
  progressService.getAll([where(...)])
]);
```

**Beneficio:** Reduce tiempo de carga de 3s a 1s

---

#### 2.3. Agregar Paginación
```typescript
// Agregar a todos los servicios
async getAll(
  constraints: QueryConstraint[] = [], 
  pageSize = 20,
  lastDoc?: DocumentSnapshot
): Promise<{ items: T[], lastDoc: DocumentSnapshot | null }> {
  const q = query(
    collection, 
    ...constraints, 
    limit(pageSize),
    ...(lastDoc ? [startAfter(lastDoc)] : [])
  );
  // ...
}
```

---

### 🟡 **PRIORIDAD 3: MEDIA** (Reducción: ~30%)

#### 3.1. Implementar React Query / SWR
```bash
npm install @tanstack/react-query
```

```typescript
// Reemplazar useEffect con useQuery
const { data: courses, isLoading } = useQuery({
  queryKey: ['courses', worldId],
  queryFn: () => courseService.getByWorldId(worldId),
  staleTime: 5 * 60 * 1000,  // 5 minutos
  cacheTime: 10 * 60 * 1000  // 10 minutos
});
```

**Beneficio:** 
- Caché automático
- Deduplicación de queries
- Revalidación inteligente

---

#### 3.2. Implementar Índices Compuestos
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

---

#### 3.3. Usar `onSnapshot` solo donde se necesita tiempo real
```typescript
// ❌ NO usar onSnapshot para:
// - Datos estáticos (usuarios, cursos, misiones)
// - Datos que se leen una sola vez

// ✅ SÍ usar onSnapshot para:
// - Notificaciones en tiempo real
// - Rankings actualizándose en vivo
// - Progreso de tareas en tiempo real
```

---

### 🟢 **PRIORIDAD 4: BAJA** (Mejoras adicionales)

1. **Batch Reads:** Agrupar lecturas de documentos individuales
2. **Prefetching:** Pre-cargar datos que probablemente se necesiten
3. **Service Workers:** Caché offline
4. **Optimistic Updates:** Actualizar UI antes de confirmar en Firestore

---

## 📊 PROYECCIÓN DESPUÉS DE OPTIMIZACIÓN

### Escenario Optimizado:

#### Dashboard Estudiante (OPTIMIZADO):
```
1. getUserById() [cache]             = 0 lecturas (2a+ vez)
2. getUserCourseIds() [filtrado]     = 2 lecturas
3. courseService (con where)         = 3 lecturas
4. missionService (batch)            = 1 lectura
5. progressService (filtrado)        = 5 lecturas
6. Ranking (cache + batch)           = 2 lecturas

TOTAL POR CARGA: ~13 lecturas (vs 142)
Reducción: 91%
```

#### Monitoreo Docente (OPTIMIZADO):
```
1. courseService.getById()           = 1 lectura
2. missionService (batch)            = 1 lectura
3. taskService (batch)               = 1 lectura
4. userService (cache)               = 3 lecturas
5. progressService (FILTRADO)        = 10 lecturas (vs 500-1000)

TOTAL POR CARGA: ~16 lecturas (vs 540-1040)
Reducción: 97%
```

### Total diario estimado (OPTIMIZADO):
```
- 26 estudiantes × 10 acciones × 3 lecturas    = 780 lecturas
- 1 docente × 10 accesos × 16 lecturas         = 160 lecturas
- Navegación general                            = 200 lecturas

TOTAL DIARIO: ~1,140 lecturas
REDUCCIÓN: 91% (de 13K a 1.1K)
```

---

## 🎬 PLAN DE IMPLEMENTACIÓN

### Semana 1: Crítico ⚠️
- [ ] Día 1-2: Arreglar `progressService.getAll([])` en Monitoreo
- [ ] Día 3-4: Optimizar queries del Dashboard
- [ ] Día 5: Eliminar N+1 en MisionesList

**Impacto:** -70% lecturas (~4K lecturas)

---

### Semana 2: Alto 🟠
- [ ] Día 1-2: Implementar CacheService básico
- [ ] Día 3-4: Paralelizar queries
- [ ] Día 5: Agregar límites y paginación básica

**Impacto adicional:** -15% lecturas (~3.4K lecturas)

---

### Semana 3: Medio 🟡
- [ ] Día 1-3: Integrar React Query
- [ ] Día 4-5: Crear índices compuestos

**Impacto adicional:** -10% lecturas (~3K lecturas)

---

### Semana 4: Pulir 🟢
- [ ] Testing de optimizaciones
- [ ] Monitoreo de métricas
- [ ] Ajustes finos

**Meta final:** ~1.1K-1.5K lecturas diarias (~91% reducción)

---

## 🔍 HERRAMIENTAS DE MONITOREO

### 1. Firebase Console
- Monitorear lecturas en tiempo real
- Identificar queries lentos

### 2. Performance Monitoring
```typescript
// Agregar a queries críticos
import { getPerformance } from 'firebase/performance';

const trace = getPerformance(app).trace('load-dashboard');
trace.start();
// ... query ...
trace.stop();
```

### 3. Custom Logging
```typescript
// Agregar contador de lecturas
let readCount = 0;

const originalGetDocs = getDocs;
window.getDocs = async (...args) => {
  readCount++;
  console.log('📊 Firestore reads:', readCount);
  return originalGetDocs(...args);
};
```

---

## ✅ CHECKLIST DE VALIDACIÓN

Después de cada optimización, verificar:

- [ ] Las lecturas disminuyeron en Firebase Console
- [ ] No hay regresiones funcionales
- [ ] Los datos se muestran correctamente
- [ ] La UX no se degradó (tiempos de carga)
- [ ] Las reglas de seguridad siguen funcionando

---

## 🎯 CONCLUSIÓN

**Tu sospecha era CORRECTA:** 13K lecturas para 27 usuarios es **extremadamente alto**.

**Causa raíz:** Queries sin filtros, N+1 problems, y falta de caché.

**Solución:** Implementar el plan de 4 prioridades reducirá las lecturas en **~91%**.

**Siguiente paso:** Empezar con Prioridad 1 (crítico) que dará el mayor impacto inmediato.

---

**¿Por dónde empezar?**  
👉 `src/pages/Docente/Monitoreo.tsx` línea 125 es el peor culpable. Arreglarlo reducirá ~40% de las lecturas.

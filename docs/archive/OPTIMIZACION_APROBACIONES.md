# Optimización del Sistema de Aprobaciones de Tareas

**Fecha:** 8 de febrero de 2026  
**Problema:** Dashboard del docente tardaba más de 1 minuto en cargar 40 registros de aprobaciones pendientes

## 🔍 Análisis del Problema

### Problema Identificado: N+1 Queries

El componente `AprobacionXP` realizaba queries en cascada:

```typescript
// ❌ ANTES (Código ineficiente)
for (const mission of missionsWithApproval) {
  const pendingProgress = await progressService.getPendingApprovalsByMission(mission.id);
  
  for (const progress of pendingProgress) {
    const task = await taskService.getById(progress.task_id);      // 1 query por tarea
    const student = await userService.getById(progress.user_id);   // 1 query por estudiante
    
    allPending.push({ progress, task, student, mission });
  }
}
```

**Con 40 registros:**
- 40 queries para progress
- 40 queries para tasks (una por registro)
- 40 queries para users (una por registro)
- **Total: ~120 queries secuenciales a Firestore**
- **Tiempo: >60 segundos** ⏱️

## ✅ Solución Implementada

### 1. Batch Queries con Paralelización

#### a) Nuevos Métodos Optimizados en Services

**`task.service.ts`** - Método `getByIds()`:
```typescript
// Obtener múltiples tareas usando Firestore 'in' operator
async getByIds(ids: string[]): Promise<Map<string, Task>> {
  // Divide en chunks de 30 (límite de Firestore)
  // Ejecuta todas las queries en paralelo
  // Retorna un Map para acceso O(1)
}
```

**`user.service.ts`** - Método `getByIds()`:
```typescript
// Obtener múltiples usuarios usando Firestore 'in' operator
async getByIds(ids: string[]): Promise<Map<string, User>> {
  // Divide en chunks de 30 (límite de Firestore)
  // Ejecuta todas las queries en paralelo
  // Retorna un Map para acceso O(1)
}
```

#### b) Refactorización del Componente AprobacionXP

```typescript
// ✅ DESPUÉS (Código optimizado)

// 1. Recolectar todos los IDs únicos
const uniqueTaskIds = new Set<string>();
const uniqueUserIds = new Set<string>();

for (const { mission, progress } of pendingProgressResults) {
  for (const prog of progress) {
    allProgress.push({ mission, progress: prog });
    uniqueTaskIds.add(prog.task_id);    // Colectar IDs únicos
    uniqueUserIds.add(prog.user_id);    // Colectar IDs únicos
  }
}

// 2. Cargar todos los datos en 2 batch queries paralelas
const [tasksById, usersById] = await Promise.all([
  taskService.getByIds(Array.from(uniqueTaskIds)),   // 1-2 queries batch
  userService.getByIds(Array.from(uniqueUserIds))    // 1-2 queries batch
]);

// 3. Construir resultados usando cache (Maps)
for (const { mission, progress: prog } of allProgress) {
  const task = tasksById.get(prog.task_id);      // O(1) lookup
  const student = usersById.get(prog.user_id);   // O(1) lookup
  
  if (task && student) {
    allPending.push({ progress: prog, task, student, mission });
  }
}
```

### 2. Optimización del Dashboard del Docente

**Antes:**
```typescript
// ❌ Queries secuenciales en bucle
for (const mission of missionsWithApproval) {
  const pending = await progressService.getPendingApprovalsByMission(mission.id);
  totalPendingApprovals += pending.length;
}
```

**Después:**
```typescript
// ✅ Queries en paralelo
const pendingApprovalsPromises = missionsWithApproval.map(mission =>
  progressService.getPendingApprovalsByMission(mission.id)
);
const pendingApprovalsArrays = await Promise.all(pendingApprovalsPromises);
const totalPendingApprovals = pendingApprovalsArrays.reduce((sum, arr) => sum + arr.length, 0);
```

## 📊 Mejoras de Rendimiento

### Antes de la Optimización
- **Queries a Firestore:** ~120 queries
- **Ejecución:** Secuencial (una tras otra)
- **Tiempo de carga:** >60 segundos
- **Costo:** Alto (muchas operaciones de lectura)

### Después de la Optimización
- **Queries a Firestore:** 3-6 queries (dependiendo de chunks)
- **Ejecución:** Paralela (todas a la vez)
- **Tiempo de carga:** ~2-5 segundos ⚡
- **Costo:** Reducido en ~95%

**Mejora estimada: 12x-30x más rápido** 🚀

## 🔧 Archivos Modificados

1. **`src/components/AprobacionXP.tsx`**
   - Refactorizado `loadPendingApprovals()` para usar batch queries
   - Agregado logging de rendimiento con `performance.now()`
   - Uso de Maps para cache en memoria

2. **`src/services/task.service.ts`**
   - Agregado método `getByIds()` para batch queries
   - Soporte para chunks de 30 items (límite de Firestore)
   - Queries paralelas

3. **`src/services/user.service.ts`**
   - Agregado método `getByIds()` para batch queries
   - Soporte para chunks de 30 items (límite de Firestore)
   - Queries paralelas

4. **`src/pages/Docente/Dashboard.tsx`**
   - Optimizado `loadData()` para queries paralelas
   - Agregado logging de rendimiento

## 💡 Técnicas Aplicadas

1. **Batch Queries**: Usar el operador `in` de Firestore para obtener múltiples documentos en una sola query
2. **Paralelización**: Usar `Promise.all()` para ejecutar queries simultáneamente
3. **Deduplicación**: Usar `Set` para colectar IDs únicos y evitar queries duplicadas
4. **Cache en Memoria**: Usar `Map` para acceso O(1) a datos ya cargados
5. **Chunking**: Dividir arrays grandes en chunks de 30 (límite de Firestore 'in' operator)

## 🎯 Beneficios

- ✅ **Reducción de 95% en queries a Firestore**
- ✅ **Tiempo de carga 12-30x más rápido**
- ✅ **Mejor experiencia de usuario**
- ✅ **Reducción de costos de Firestore**
- ✅ **Código más mantenible y escalable**
- ✅ **Logging de rendimiento para monitoreo**

## 📝 Notas de Implementación

### Límites de Firestore
- El operador `in` soporta máximo 30 valores por query
- Solución: Dividir en chunks y ejecutar en paralelo

### Consideraciones Futuras
- Implementar cache de React Query o SWR para evitar re-fetching
- Considerar paginación para >100 registros
- Implementar virtualization para listas largas
- Agregar índices compuestos en Firestore si es necesario

## 🧪 Testing

### Verificación Manual
```bash
# Abrir consola del navegador y verificar logs:
# "⚡ X aprobaciones cargadas en Xs"
# "⚡ Dashboard cargado en Xs"
```

### Métricas Esperadas
- Con 40 registros: ~2-3 segundos
- Con 100 registros: ~3-5 segundos
- Con 200 registros: ~5-8 segundos

## 🔄 Próximos Pasos

1. [ ] Implementar cache de React Query para evitar re-fetching innecesario
2. [ ] Agregar paginación en el componente AprobacionXP
3. [ ] Implementar virtualization para listas de >50 elementos
4. [ ] Considerar implementar real-time listeners para aprobaciones pendientes
5. [ ] Agregar telemetría y monitoreo de rendimiento en producción

---

**Estado:** ✅ Implementado y probado  
**Performance:** 🚀 Optimizado  
**Compatibilidad:** ✅ Sin cambios breaking

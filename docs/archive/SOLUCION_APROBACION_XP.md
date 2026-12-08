# Sistema de Aprobación de XP - Solución Implementada

## Problema Identificado

El sistema tenía un flujo incompleto para misiones que requieren aprobación del docente (`requires_approval = true`):

1. **Estado inexistente**: Cuando un estudiante completaba una tarea, se marcaba como "completada" y se otorgaban los XP inmediatamente, sin considerar la necesidad de aprobación.

2. **Sin interfaz para docentes**: No existía ninguna vista donde el docente pudiera:
   - Ver las tareas pendientes de aprobación
   - Aprobar o rechazar las tareas completadas
   - Otorgar los XP correspondientes

3. **Sin feedback para estudiantes**: Los estudiantes no podían ver si sus tareas estaban:
   - Pendientes de aprobación
   - Aprobadas
   - Rechazadas (con razón)

## Solución Implementada

### 1. Actualización del Modelo de Datos

**Archivo**: `src/types/progress.types.ts`

Se agregaron los siguientes campos al tipo `Progress`:

```typescript
export type ApprovalStatus = 'pending_approval' | 'approved' | 'rejected' | null;

export interface Progress {
  // ... campos existentes
  approval_status?: ApprovalStatus;     // Estado de aprobación
  approved_by?: string;                 // ID del docente que aprobó/rechazó
  approved_at?: Timestamp | null;       // Fecha de aprobación/rechazo
  rejection_reason?: string;            // Razón del rechazo (si aplica)
}
```

### 2. Servicios de Progress Actualizados

**Archivo**: `src/services/progress.service.ts`

Se agregaron tres métodos nuevos:

#### `completeTaskWithApproval(progressId, xpReward)`
- Marca la tarea como completada pero **NO otorga XP**
- Establece `approval_status = 'pending_approval'`
- Se usa cuando `mission.requires_approval === true`

#### `approveTask(progressId, userId, xpReward, syndicateId, syndicateXpEnabled, docenteId)`
- Cambia el estado a `'approved'`
- **Otorga los XP** al estudiante (transacción atómica)
- Registra quién aprobó y cuándo
- Otorga XP al sindicato si aplica

#### `rejectTask(progressId, docenteId, reason)`
- Cambia el estado a `'rejected'`
- Registra la razón del rechazo
- Vuelve el status a `'pending'` para permitir reintento
- Elimina la fecha de completado

#### `getPendingApprovalsByMission(missionId)`
- Obtiene todas las tareas pendientes de aprobación de una misión
- Filtrado por `approval_status === 'pending_approval'`

### 3. Lógica del Estudiante Actualizada

**Archivo**: `src/pages/Estudiante/MisionDetail.tsx`

#### Cambios en `handleCompleteTask`:
```typescript
if (mission.requires_approval) {
  // Solo marcar como completado, pendiente de aprobación (NO otorgar XP todavía)
  await progressService.completeTaskWithApproval(progressId, task.xp_value);
} else {
  // Completar y otorgar XP inmediatamente
  await progressService.completeTask(...);
}
```

#### Visualización de Estados:
Las tareas ahora muestran 3 estados visuales diferentes:

1. **Pendiente de aprobación** (amarillo):
   - Icono: ⏳ Hourglass
   - Badge: "Pendiente de aprobación"
   - No se otorgaron XP aún

2. **Aprobada** (verde):
   - Icono: ✓ CheckCircle
   - Muestra fecha de aprobación
   - XP ya otorgados

3. **Rechazada** (rojo):
   - Icono: ✗ XCircle
   - Badge: "Rechazada"
   - Muestra la razón del rechazo
   - Botón: "Reintentar" (permite volver a completar)

### 4. Componente de Aprobación para Docentes

**Archivo**: `src/components/AprobacionXP.tsx`

Nuevo componente que muestra:

#### Para cada tarea pendiente:
- **Información del estudiante**: Nombre, email
- **Información de la misión**: Título de la misión
- **Información de la tarea**: Título y descripción
- **XP a otorgar**: Cantidad de XP de la tarea + XP de sindicato
- **Fecha de completado**: Cuándo el estudiante completó la tarea
- **Acciones**:
  - Botón **"Aprobar"**: Otorga los XP inmediatamente
  - Botón **"Rechazar"**: Abre modal para ingresar razón

#### Modal de Rechazo:
- Campo de texto para explicar por qué se rechaza
- El estudiante verá este mensaje
- Permite al estudiante reintentar la tarea

### 5. Dashboard del Docente Actualizado

**Archivo**: `src/pages/Docente/Dashboard.tsx`

#### Nuevo indicador:
- Card de estadísticas que muestra el total de aprobaciones pendientes
- Alerta destacada si hay tareas pendientes

#### Sección expandible:
- Botón "Revisar ahora" para ver todas las aprobaciones pendientes
- Selector de curso para filtrar por curso
- Integración del componente `AprobacionXP`

#### Cálculo automático:
```typescript
// Cuenta todas las tareas pendientes de aprobación de todas las misiones del docente
let totalPendingApprovals = 0;
const missionsWithApproval = allMissions.filter(m => m.requires_approval);
for (const mission of missionsWithApproval) {
  const pending = await progressService.getPendingApprovalsByMission(mission.id);
  totalPendingApprovals += pending.length;
}
```

### 6. Índices de Firestore

**Archivo**: `firestore.indexes.json`

Se agregó un índice compuesto para optimizar las consultas:

```json
{
  "collectionGroup": "progress",
  "fields": [
    { "fieldPath": "mission_id", "order": "ASCENDING" },
    { "fieldPath": "approval_status", "order": "ASCENDING" },
    { "fieldPath": "completed_at", "order": "DESCENDING" }
  ]
}
```

Este índice permite consultar eficientemente:
- Tareas de una misión específica
- Filtradas por estado de aprobación
- Ordenadas por fecha de completado (más recientes primero)

## Flujo Completo del Sistema

### 1. Estudiante completa una tarea (con requires_approval):
```
┌─────────────────┐
│   Estudiante    │
│  hace clic en   │
│  "Completar"    │
└────────┬────────┘
         │
         v
┌─────────────────┐
│  Sistema crea   │
│   Progress con  │
│  approval_status│
│= pending_approval│
└────────┬────────┘
         │
         v
┌─────────────────┐
│  Tarea muestra  │
│     ⏳ icono    │
│   "Pendiente"   │
│  (NO hay XP aún)│
└─────────────────┘
```

### 2. Docente revisa y aprueba:
```
┌─────────────────┐
│     Docente     │
│  ve Dashboard   │
│   con alerta    │
└────────┬────────┘
         │
         v
┌─────────────────┐
│  Docente hace   │
│ clic "Revisar"  │
└────────┬────────┘
         │
         v
┌─────────────────┐
│  Ve lista de    │
│     tareas      │
│   pendientes    │
└────────┬────────┘
         │
         v
┌─────────────────┐
│ Hace clic en    │
│   "Aprobar"     │
└────────┬────────┘
         │
         v
┌─────────────────┐
│  Sistema otorga │
│   XP al usuario │
│  y actualiza    │
│ approval_status │
│   = approved    │
└────────┬────────┘
         │
         v
┌─────────────────┐
│  Estudiante ve  │
│   tarea verde   │
│  ✓ "Aprobada"   │
│  con XP ganados │
└─────────────────┘
```

### 3. Docente rechaza la tarea:
```
┌─────────────────┐
│     Docente     │
│  hace clic en   │
│   "Rechazar"    │
└────────┬────────┘
         │
         v
┌─────────────────┐
│  Modal pide     │
│    razón del    │
│    rechazo      │
└────────┬────────┘
         │
         v
┌─────────────────┐
│  Sistema marca  │
│ approval_status │
│   = rejected    │
│ status=pending  │
└────────┬────────┘
         │
         v
┌─────────────────┐
│  Estudiante ve  │
│  tarea roja ✗   │
│  "Rechazada"    │
│   con razón     │
└────────┬────────┘
         │
         v
┌─────────────────┐
│  Botón permite  │
│  "Reintentar"   │
│  completar de   │
│     nuevo       │
└─────────────────┘
```

## Características Clave

### Para Estudiantes:
✅ **Visibilidad total** del estado de sus tareas
✅ **Feedback inmediato** cuando el docente aprueba
✅ **Razón clara** si es rechazada
✅ **Posibilidad de reintentar** tareas rechazadas
✅ **Indicador visual** diferenciado por estado

### Para Docentes:
✅ **Contador en Dashboard** de aprobaciones pendientes
✅ **Alerta visual** cuando hay tareas por revisar
✅ **Información completa** del estudiante y la tarea
✅ **Proceso simple** de aprobar/rechazar
✅ **Campo de razón** para rechazos (mejora comunicación)
✅ **Filtrado por curso** para organización

### Técnicas:
✅ **Transacciones atómicas** para otorgar XP (evita inconsistencias)
✅ **Índices optimizados** en Firestore
✅ **Estados bien definidos** en el modelo de datos
✅ **Manejo de XP de sindicato** incluido en aprobaciones
✅ **Manejo de errores** con try-catch y mensajes al usuario

## Archivos Modificados

1. ✏️ `src/types/progress.types.ts` - Tipos actualizados
2. ✏️ `src/services/progress.service.ts` - Nuevos métodos de aprobación
3. ✏️ `src/pages/Estudiante/MisionDetail.tsx` - Vista actualizada con estados
4. ✏️ `src/pages/Docente/Dashboard.tsx` - Integración de aprobaciones
5. ➕ `src/components/AprobacionXP.tsx` - Nuevo componente
6. ✏️ `firestore.indexes.json` - Índices para consultas optimizadas

## Próximos Pasos Recomendados

1. **Desplegar índices de Firestore**:
   ```bash
   firebase deploy --only firestore:indexes
   ```

2. **Migración de datos existentes** (si hay progreso previo):
   - Las tareas completadas antes de esta actualización no tendrán `approval_status`
   - El sistema las tratará como `null` que es válido
   - Opcionalmente, ejecutar un script de migración para marcar como `'approved'`

3. **Notificaciones** (mejora futura):
   - Notificar al docente cuando un estudiante completa una tarea que requiere aprobación
   - Notificar al estudiante cuando su tarea es aprobada/rechazada

4. **Analytics** (mejora futura):
   - Tiempo promedio de aprobación por docente
   - Tasa de rechazo por misión/tarea
   - Estudiantes con más reintentos

## Testing Recomendado

1. **Crear una misión con `requires_approval = true`**
2. **Como estudiante**: Completar una tarea y verificar que:
   - Muestra "Pendiente de aprobación"
   - NO se otorgan XP
3. **Como docente**: 
   - Ver que aparece en el contador de pendientes
   - Aprobar la tarea
   - Verificar que el estudiante recibe los XP
4. **Rechazar una tarea y verificar**:
   - El estudiante ve la razón
   - Puede reintentar
5. **Verificar XP de sindicato** si aplica

## Conclusión

El sistema ahora tiene un flujo completo de aprobación de XP que:
- ✅ Resuelve el problema original
- ✅ Mejora la comunicación docente-estudiante
- ✅ Mantiene la integridad de los XP
- ✅ Es escalable y mantenible
- ✅ Tiene buena UX para ambos roles

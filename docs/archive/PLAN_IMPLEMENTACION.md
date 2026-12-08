# 🚀 PLAN DE IMPLEMENTACIÓN - MERAKISYS KAIRÓS

## ESTADO ACTUAL ✅

Ya tenemos configurado:
- ✅ React + Vite + TypeScript
- ✅ Firebase Authentication
- ✅ Tailwind CSS v4 con paleta de colores
- ✅ Router con rutas básicas
- ✅ Layout con Sidebar y Header

---

## FASE 1: TIPOS Y CONFIGURACIÓN BASE (HOY)

### 1.1 Definir Tipos TypeScript ⏱️ 30 min

**Archivos a crear:**

`src/types/world.types.ts`
`src/types/user.types.ts`
`src/types/course.types.ts`
`src/types/mission.types.ts`
`src/types/task.types.ts`
`src/types/progress.types.ts`
`src/types/syndicate.types.ts`
`src/types/badge.types.ts`

### 1.2 Actualizar Firebase Config ⏱️ 15 min

**Actualizar:** `src/config/firebase.ts`
- Agregar exports de Firestore
- Configurar colecciones
- Helpers de timestamps

### 1.3 Crear Servicios Base ⏱️ 1 hora

**Archivos a crear:**
- `src/services/world.service.ts`
- `src/services/user.service.ts`
- `src/services/course.service.ts`
- `src/services/mission.service.ts`
- `src/services/task.service.ts`
- `src/services/progress.service.ts`
- `src/services/syndicate.service.ts`
- `src/services/badge.service.ts`

### 1.4 Crear Contextos ⏱️ 45 min

**Archivos a crear:**
- `src/contexts/WorldContext.tsx`
- `src/contexts/UserContext.tsx`

**Actualizar:** `src/contexts/AuthContext.tsx`
- Agregar manejo de roles
- Agregar world_id

### 1.5 Crear Hooks Personalizados ⏱️ 30 min

**Archivos a crear:**
- `src/hooks/useFirestore.ts`
- `src/hooks/useRankings.ts`
- `src/hooks/useAdrenalineTimer.ts`
- `src/hooks/useSyndicate.ts`

---

## FASE 2: MÓDULO ADMINISTRADOR (DÍA 2)

### 2.1 Dashboard Admin ⏱️ 1 hora
- Vista general con estadísticas
- Tarjetas de resumen (worlds, docentes)

### 2.2 Gestión de Worlds ⏱️ 2 horas
- Lista de worlds
- Formulario crear/editar world
- Eliminar world (soft delete)

### 2.3 Gestión de Docentes ⏱️ 3 horas
- Lista de docentes
- Formulario crear/editar docente
- Asignar world al docente
- Activar/desactivar docente

**Rutas:**
- `/admin/dashboard`
- `/admin/worlds`
- `/admin/worlds/new`
- `/admin/worlds/:id/edit`
- `/admin/docentes`
- `/admin/docentes/new`
- `/admin/docentes/:id/edit`

---

## FASE 3: MÓDULO DOCENTE - CURSOS (DÍA 3)

### 3.1 Dashboard Docente ⏱️ 1.5 horas
- Vista general
- Estadísticas de cursos
- Misiones activas
- Progreso general

### 3.2 Gestión de Cursos ⏱️ 3 horas
- Lista de mis cursos
- Crear curso ("Aventura")
- Editar curso
- Ver estadísticas del curso

**Rutas:**
- `/docente/dashboard`
- `/docente/cursos`
- `/docente/cursos/nuevo`
- `/docente/cursos/:courseId`
- `/docente/cursos/:courseId/editar`

---

## FASE 4: MÓDULO DOCENTE - MISIONES (DÍA 4)

### 4.1 Crear Misión Compleja ⏱️ 4 horas
- Formulario multi-paso
  - Paso 1: Datos básicos (título, descripción)
  - Paso 2: Configuración (end_time, is_secret, syndicate_xp)
  - Paso 3: Agregar tareas (array dinámico)
  - Paso 4: Configurar XP por tarea
  - Paso 5: Confirmación y guardar

### 4.2 Lista y Edición de Misiones ⏱️ 2 horas
- Lista de misiones del curso
- Editar misión existente
- Ver progreso de la misión

**Rutas:**
- `/docente/cursos/:courseId/misiones`
- `/docente/cursos/:courseId/misiones/nueva`
- `/docente/cursos/:courseId/misiones/:missionId`
- `/docente/cursos/:courseId/misiones/:missionId/editar`

---

## FASE 5: MÓDULO DOCENTE - MONITOREO (DÍA 5)

### 5.1 Matriz de Progreso ⏱️ 3 horas
- Tabla dinámica: estudiantes x tareas
- Indicadores visuales (✓/✗)
- Filtros por curso/misión
- Export a CSV

### 5.2 Acciones Manuales ⏱️ 2 horas
- Modal de bonificación XP
- Modal otorgar badge
- Validaciones

### 5.3 Gestión de Syndicates ⏱️ 1 hora
- Ver syndicates del curso
- Estadísticas de syndicates

**Rutas:**
- `/docente/cursos/:courseId/monitoreo`
- `/docente/cursos/:courseId/syndicates`
- `/docente/estudiantes/:userId/perfil`

---

## FASE 6: MÓDULO ESTUDIANTE - NAVEGACIÓN (DÍA 6)

### 6.1 Dashboard Estudiante ⏱️ 2 horas
- Header con XP total y rango
- Adrenaline Box (misión más próxima)
- Resumen de cursos
- Últimos badges obtenidos

### 6.2 Vista de Cursos y Misiones ⏱️ 2 horas
- Lista de cursos inscritos
- Misiones del curso
- Filtro por activas/completadas

### 6.3 Vista de Tareas ⏱️ 2 horas
- Lista de tareas de la misión
- Indicador de estado (pending/completed)
- Link externo
- Botón completar

**Rutas:**
- `/estudiante/dashboard`
- `/estudiante/cursos`
- `/estudiante/cursos/:courseId/misiones`
- `/estudiante/misiones/:missionId/tareas`

---

## FASE 7: LÓGICA DE XP Y SYNDICATES (DÍA 7)

### 7.1 Implementar handleCompleteTask ⏱️ 3 horas
- Actualizar progress
- Incrementar user.xp_total (atómico)
- Incrementar syndicate.total_xp (condicional)
- Manejo de errores
- Feedback visual

### 7.2 Sistema de Syndicates ⏱️ 3 horas
- Crear syndicate
- Generar código de invitación único
- Unirse a syndicate
- Vista de mi syndicate
- Lista de miembros

**Rutas:**
- `/estudiante/syndicate`
- `/estudiante/syndicate/crear`
- `/estudiante/syndicate/unirse`

---

## FASE 8: RANKINGS Y BADGES (DÍA 8)

### 8.1 Sistema de Rankings ⏱️ 3 horas
- Ranking individual en tiempo real
- Ranking de syndicates
- Animaciones de cambio de posición
- Mi posición destacada

### 8.2 Sistema de Badges ⏱️ 3 horas
- Definir tipos de badges
- Lógica de otorgamiento automático
- Colección de badges
- Animación de badge obtenido

**Rutas:**
- `/estudiante/rankings`
- `/estudiante/badges`

---

## FASE 9: ADRENALINE BOX Y TIEMPO REAL (DÍA 9)

### 9.1 Componente Adrenaline Box ⏱️ 2 horas
- Hook useAdrenalineTimer
- Diseño visual con colores de urgencia
- Posicionamiento fijo
- Animaciones

### 9.2 Notificaciones en Tiempo Real ⏱️ 2 horas
- Sistema de notificaciones
- Badge obtenido
- Misión próxima a vencer
- Cambio de rango

### 9.3 Optimizaciones ⏱️ 2 horas
- Caché de queries
- Paginación
- Lazy loading de componentes

---

## FASE 10: PULIDO Y TESTING (DÍA 10)

### 10.1 Responsive Design ⏱️ 2 horas
- Revisar todos los breakpoints
- Sidebar móvil
- Tablas responsive

### 10.2 Animaciones y Transiciones ⏱️ 2 horas
- Transiciones suaves
- Loading states
- Skeleton screens

### 10.3 Testing Manual ⏱️ 2 horas
- Flujo completo Admin
- Flujo completo Docente
- Flujo completo Estudiante
- Edge cases

---

## CRONOGRAMA ESTIMADO

| Día | Fase | Horas | Entregable |
|-----|------|-------|------------|
| 1 | Tipos y Config | 4h | Base técnica lista |
| 2 | Admin | 6h | CRUD Admin completo |
| 3 | Docente Cursos | 6h | Gestión de cursos |
| 4 | Docente Misiones | 6h | Crear misiones complejas |
| 5 | Docente Monitoreo | 6h | Matriz y bonificaciones |
| 6 | Estudiante Nav | 6h | Navegación estudiante |
| 7 | XP y Syndicates | 6h | Lógica core gamificación |
| 8 | Rankings y Badges | 6h | Sistema de logros |
| 9 | Tiempo Real | 6h | Adrenaline Box y notif |
| 10 | Pulido | 6h | App lista para producción |

**Total: ~60 horas (10 días de 6 horas)**

---

## PRIORIDADES DE DESARROLLO

### 🔴 Crítico (Core del Negocio)
1. handleCompleteTask (motor de XP)
2. Sistema de roles y permisos
3. Matriz de progreso
4. Rankings en tiempo real

### 🟡 Importante (UX Principal)
1. Adrenaline Box
2. Syndicates
3. Dashboard por rol
4. Formulario de misiones

### 🟢 Deseable (Mejoras)
1. Badges automáticos
2. Notificaciones push
3. Animaciones avanzadas
4. Analytics

---

## COMANDOS ÚTILES

```bash
# Desarrollo
npm run dev

# Build
npm run build

# Preview
npm run preview

# Lint
npm run lint

# Type check
tsc --noEmit
```

---

## SIGUIENTE PASO

**¿Comenzamos con FASE 1: Tipos y Configuración Base?**

Esto incluye:
1. Crear todos los tipos TypeScript
2. Actualizar Firebase config
3. Crear servicios base
4. Crear contextos
5. Crear hooks personalizados

¿Procedo? 🚀

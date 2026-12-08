# 📊 ANÁLISIS COMPLETO - MERAKISYS KAIRÓS
## Sistema de Gamificación Académica

---

## 1. 🎯 RESUMEN EJECUTIVO

### Objetivo Principal
Desarrollar una web app de gamificación para seguimiento de tareas académicas con sistema de XP, misiones y competitividad por equipos (Syndicates).

### Características Clave
- ✅ **Sin Cloud Functions**: Lógica 100% client-side + Firestore Rules
- ✅ **Multitenancy**: Separación por `world_id` (licencias/instituciones)
- ✅ **3 Roles**: Admin, Docente, Estudiante
- ✅ **Gamificación**: XP, Rankings, Badges, Syndicates
- ✅ **Tiempo Real**: Contador de misiones, rankings live

---

## 2. 📐 ARQUITECTURA DE DATOS

### Estructura de Colecciones Firestore

```
📦 Firestore Database
│
├── 🌍 worlds/
│   ├── {world_id}
│   │   ├── name: string
│   │   ├── theme: string
│   │   └── created_at: timestamp
│
├── 👤 users/
│   ├── {user_id}
│   │   ├── world_id: string (FK)
│   │   ├── role: string (admin|docente|estudiante)
│   │   ├── email: string
│   │   ├── name: string
│   │   ├── xp_total: number (Motor Ranking)
│   │   ├── syndicate_id: string (FK opcional)
│   │   ├── created_at: timestamp
│   │   └── avatar_url: string
│
├── 📚 courses/
│   ├── {course_id}
│   │   ├── world_id: string (FK)
│   │   ├── teacher_id: string (FK)
│   │   ├── name: string ("La Aventura")
│   │   ├── description: string
│   │   ├── is_active: boolean
│   │   └── created_at: timestamp
│
├── 🛡️ syndicates/
│   ├── {syndicate_id}
│   │   ├── course_id: string (FK)
│   │   ├── name: string
│   │   ├── total_xp: number (Suma de miembros)
│   │   ├── invitation_code: string (Único, 8 chars)
│   │   ├── member_count: number (3-5)
│   │   ├── created_at: timestamp
│   │   └── created_by: string (user_id)
│
├── 🎯 missions/
│   ├── {mission_id}
│   │   ├── course_id: string (FK)
│   │   ├── title: string
│   │   ├── description: string
│   │   ├── end_time: timestamp (Motor Adrenalina)
│   │   ├── is_secret: boolean
│   │   ├── syndicate_xp_enabled: boolean
│   │   ├── xp_base_reward: number
│   │   ├── order: number
│   │   └── created_at: timestamp
│
├── ✅ tasks/
│   ├── {task_id}
│   │   ├── mission_id: string (FK)
│   │   ├── title: string
│   │   ├── description: string
│   │   ├── xp_reward: number
│   │   ├── external_link: string (URL)
│   │   ├── order: number
│   │   └── created_at: timestamp
│
├── 📊 progress/
│   ├── {progress_id}
│   │   ├── user_id: string (FK)
│   │   ├── task_id: string (FK)
│   │   ├── mission_id: string (FK)
│   │   ├── course_id: string (FK)
│   │   ├── status: string (pending|completed)
│   │   ├── completed_at: timestamp
│   │   └── created_at: timestamp
│
└── 🏆 user_badges/
    ├── {badge_id}
    │   ├── user_id: string (FK)
    │   ├── badge_name: string
    │   ├── badge_type: string
    │   ├── achieved_at: timestamp
    │   └── awarded_by: string (user_id del docente)
```

### Índices Compuestos Requeridos

```javascript
// Firestore Composite Indexes Needed:
1. progress: [user_id, course_id, status]
2. progress: [task_id, user_id]
3. users: [world_id, role, xp_total DESC]
4. syndicates: [course_id, total_xp DESC]
5. missions: [course_id, end_time]
6. tasks: [mission_id, order]
```

---

## 3. 🎨 ANÁLISIS UI/UX

### Paleta de Colores

```css
/* Colores Principales */
--primary-mint: #26d07c;      /* Verde menta principal */
--primary-mint-light: #7ae8b8;
--primary-mint-dark: #189c54;

--secondary-blue: #005b90;     /* Azul suave */
--secondary-blue-light: #4da7db;
--secondary-blue-dark: #003d62;

/* Acentos de Adrenalina */
--adrenaline-red: #ff4757;     /* Contador de tiempo */
--adrenaline-orange: #ffa502;  /* Alertas de plazo */

/* Neutrales */
--bg-primary: #f0fdfa;
--bg-secondary: #e6f2f9;
--text-primary: #1a202c;
--text-secondary: #4a5568;
```

### Componentes UI Principales

#### A. Sidebar Unificado (Condicional por Rol)
```
┌─────────────────────┐
│ 🎮 MERAKISYS KAIRÓS │
├─────────────────────┤
│ [Avatar]            │
│ Nombre Usuario      │
│ XP: 1,250 ⚡        │
├─────────────────────┤
│ • Dashboard         │
│ ─ Admin Only ─      │
│ • Gestión Docentes  │
│ • Gestión Worlds    │
│ ─ Docente Only ─    │
│ • Mis Cursos        │
│ • Crear Misión      │
│ • Monitoreo         │
│ ─ Estudiante Only ─ │
│ • Mis Aventuras     │
│ • Mi Syndicate      │
│ • Rankings          │
│ • Badges            │
└─────────────────────┘
```

#### B. Adrenaline Box (Estudiante)
```
╔═══════════════════════════════╗
║ ⏰ MISIÓN ACTIVA             ║
║ "Desarrollo Web Módulo 3"    ║
║                               ║
║   ⏱️ 02:45:33                ║
║   Tiempo Restante            ║
║                               ║
║ XP Disponible: 500 ⚡         ║
╚═══════════════════════════════╝
```

#### C. Matriz de Progreso (Docente)
```
┌───────────────────────────────────────────┐
│ Estudiante    │ Tarea 1 │ Tarea 2 │ Tarea 3 │
├───────────────────────────────────────────┤
│ Juan Pérez    │   ✓     │   ✗     │   ✗     │
│ María García  │   ✓     │   ✓     │   ✗     │
│ Carlos López  │   ✓     │   ✓     │   ✓     │
└───────────────────────────────────────────┘
```

#### D. Ranking Board (Tiempo Real)
```
╔═══════════════════════════════════════╗
║ 🏆 RANKING INDIVIDUAL                ║
╠═══════════════════════════════════════╣
║ 1. 👤 Ana Torres      2,450 XP ⚡    ║
║ 2. 👤 Pedro Silva     2,100 XP ⚡    ║
║ 3. 👤 Luis Martínez   1,890 XP ⚡    ║
╚═══════════════════════════════════════╝

╔═══════════════════════════════════════╗
║ 🛡️ RANKING SYNDICATES               ║
╠═══════════════════════════════════════╣
║ 1. ⚔️ Los Titanes     8,750 XP ⚡    ║
║ 2. ⚔️ Code Warriors   7,200 XP ⚡    ║
║ 3. ⚔️ Tech Ninjas     6,500 XP ⚡    ║
╚═══════════════════════════════════════╝
```

---

## 4. 🔄 FLUJOS OPERATIVOS DETALLADOS

### A. 👑 FLUJO ADMINISTRADOR

```mermaid
graph TD
    A[Login Admin] --> B[Dashboard Admin]
    B --> C{Seleccionar Acción}
    C --> D[Gestión Worlds]
    C --> E[Gestión Docentes]
    
    D --> D1[Crear World]
    D --> D2[Editar World]
    D --> D3[Listar Worlds]
    
    E --> E1[Crear Docente]
    E --> E2[Editar Docente]
    E --> E3[Listar Docentes]
    E --> E4[Desactivar Docente]
```

**Pantallas Requeridas:**
1. `/admin/dashboard` - Vista general
2. `/admin/worlds` - CRUD de worlds
3. `/admin/worlds/new` - Crear world
4. `/admin/docentes` - Lista de docentes
5. `/admin/docentes/new` - Crear docente
6. `/admin/docentes/:id/edit` - Editar docente

---

### B. 👩‍🏫 FLUJO DOCENTE

```mermaid
graph TD
    A[Login Docente] --> B[Dashboard Docente]
    B --> C{Seleccionar Acción}
    
    C --> D[Mis Cursos]
    C --> E[Crear Misión]
    C --> F[Monitoreo]
    C --> G[Gestionar Syndicates]
    
    E --> E1[Formulario Misión]
    E1 --> E2[Agregar Tareas]
    E2 --> E3[Configurar XP]
    E3 --> E4[Guardar Misión + Tareas]
    
    F --> F1[Matriz de Progreso]
    F1 --> F2{Acción Manual}
    F2 --> F3[Bonificar XP]
    F2 --> F4[Otorgar Badge]
```

**Pantallas Requeridas:**
1. `/docente/dashboard` - Vista general con estadísticas
2. `/docente/cursos` - Lista de cursos del docente
3. `/docente/cursos/:courseId/misiones` - Lista de misiones del curso
4. `/docente/cursos/:courseId/misiones/nueva` - Crear misión compleja
5. `/docente/cursos/:courseId/monitoreo` - Matriz de progreso
6. `/docente/cursos/:courseId/syndicates` - Ver syndicates del curso
7. `/docente/estudiantes/:userId/perfil` - Ver perfil y otorgar bonificación

---

### C. 🧑‍💻 FLUJO ESTUDIANTE

```mermaid
graph TD
    A[Login Estudiante] --> B[Dashboard Estudiante]
    B --> C{Seleccionar Acción}
    
    C --> D[Mis Aventuras]
    C --> E[Mi Syndicate]
    C --> F[Rankings]
    C --> G[Mis Badges]
    
    D --> D1[Ver Misiones Activas]
    D1 --> D2[Ver Tareas de Misión]
    D2 --> D3{Completar Tarea}
    D3 --> D4[handleCompleteTask]
    D4 --> D5[Actualizar Progress]
    D5 --> D6[Sumar XP a user.xp_total]
    D6 --> D7{Syndicate XP?}
    D7 -->|Sí| D8[Sumar XP a syndicate.total_xp]
    D7 -->|No| D9[Fin]
    D8 --> D9
    
    E --> E1{Tiene Syndicate?}
    E1 -->|No| E2[Crear o Unirse]
    E1 -->|Sí| E3[Ver Syndicate]
    E2 --> E4[Crear Nuevo]
    E2 --> E5[Unirse con Código]
```

**Pantallas Requeridas:**
1. `/estudiante/dashboard` - Vista con XP, rango, Adrenaline Box
2. `/estudiante/cursos` - Lista de cursos inscritos
3. `/estudiante/cursos/:courseId/misiones` - Misiones del curso
4. `/estudiante/misiones/:missionId/tareas` - Tareas de la misión
5. `/estudiante/syndicate` - Mi syndicate o crear/unirse
6. `/estudiante/rankings` - Rankings individual y syndicate
7. `/estudiante/badges` - Colección de badges

---

## 5. ⚙️ LÓGICA DE NEGOCIO CRÍTICA

### Función Principal: handleCompleteTask

```typescript
const handleCompleteTask = async (
  userId: string,
  taskId: string,
  missionId: string,
  courseId: string,
  xpReward: number,
  syndicateXpEnabled: boolean,
  syndicateId: string | null
) => {
  const batch = writeBatch(db);
  
  try {
    // 1. Actualizar Progress
    const progressRef = doc(collection(db, 'progress'));
    batch.set(progressRef, {
      user_id: userId,
      task_id: taskId,
      mission_id: missionId,
      course_id: courseId,
      status: 'completed',
      completed_at: serverTimestamp(),
      created_at: serverTimestamp()
    });
    
    // 2. Actualizar XP del Usuario (ATÓMICO)
    const userRef = doc(db, 'users', userId);
    batch.update(userRef, {
      xp_total: increment(xpReward)
    });
    
    // 3. Si tiene Syndicate XP habilitado
    if (syndicateXpEnabled && syndicateId) {
      const syndicateRef = doc(db, 'syndicates', syndicateId);
      batch.update(syndicateRef, {
        total_xp: increment(xpReward)
      });
    }
    
    // 4. Ejecutar batch
    await batch.commit();
    
    // 5. Verificar badges (client-side)
    await checkAndAwardBadges(userId, xpReward);
    
    return { success: true };
  } catch (error) {
    console.error('Error completing task:', error);
    throw error;
  }
};
```

### Cálculo de Tiempo Restante (Adrenaline Box)

```typescript
const useAdrenalineTimer = (endTime: Timestamp) => {
  const [timeRemaining, setTimeRemaining] = useState<string>('');
  const [isUrgent, setIsUrgent] = useState(false);
  
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      const end = endTime.toMillis();
      const diff = end - now;
      
      if (diff <= 0) {
        setTimeRemaining('¡TIEMPO AGOTADO!');
        setIsUrgent(true);
        clearInterval(interval);
        return;
      }
      
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);
      
      setTimeRemaining(
        `${hours.toString().padStart(2, '0')}:${minutes
          .toString()
          .padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
      );
      
      // Urgente si quedan menos de 24 horas
      setIsUrgent(diff < 24 * 60 * 60 * 1000);
    }, 1000);
    
    return () => clearInterval(interval);
  }, [endTime]);
  
  return { timeRemaining, isUrgent };
};
```

### Sistema de Rankings en Tiempo Real

```typescript
const useRankings = (worldId: string, courseId?: string) => {
  const [individualRanking, setIndividualRanking] = useState<User[]>([]);
  const [syndicateRanking, setSyndicateRanking] = useState<Syndicate[]>([]);
  
  useEffect(() => {
    // Ranking Individual
    const usersQuery = query(
      collection(db, 'users'),
      where('world_id', '==', worldId),
      where('role', '==', 'estudiante'),
      orderBy('xp_total', 'desc'),
      limit(10)
    );
    
    const unsubUsers = onSnapshot(usersQuery, (snapshot) => {
      const users = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as User));
      setIndividualRanking(users);
    });
    
    // Ranking Syndicates (si hay courseId)
    let unsubSyndicates: Unsubscribe | undefined;
    if (courseId) {
      const syndicatesQuery = query(
        collection(db, 'syndicates'),
        where('course_id', '==', courseId),
        orderBy('total_xp', 'desc'),
        limit(10)
      );
      
      unsubSyndicates = onSnapshot(syndicatesQuery, (snapshot) => {
        const syndicates = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as Syndicate));
        setSyndicateRanking(syndicates);
      });
    }
    
    return () => {
      unsubUsers();
      unsubSyndicates?.();
    };
  }, [worldId, courseId]);
  
  return { individualRanking, syndicateRanking };
};
```

---

## 6. 📋 PLAN DE IMPLEMENTACIÓN

### FASE 1: Setup y Fundamentos (2-3 días)
- ✅ Proyecto React + TypeScript configurado (YA HECHO)
- ✅ Firebase configurado (YA HECHO)
- ✅ Tailwind CSS v4 (YA HECHO)
- ⬜ Estructura de carpetas definitiva
- ⬜ Configuración de Firestore
- ⬜ Definición de tipos TypeScript
- ⬜ Contextos de autenticación y mundo

### FASE 2: Autenticación y Roles (1-2 días)
- ⬜ Sistema de registro con selección de world
- ⬜ Asignación de roles
- ⬜ PrivateRoute por rol
- ⬜ Sidebar condicional

### FASE 3: Módulo Administrador (2-3 días)
- ⬜ Dashboard admin
- ⬜ CRUD de Worlds
- ⬜ CRUD de Docentes
- ⬜ Listados y búsquedas

### FASE 4: Módulo Docente - Parte 1 (3-4 días)
- ⬜ Dashboard docente
- ⬜ CRUD de Cursos
- ⬜ Formulario complejo de Misiones
- ⬜ Gestión de Tareas en Misión

### FASE 5: Módulo Docente - Parte 2 (2-3 días)
- ⬜ Matriz de Progreso
- ⬜ Modal de bonificación manual
- ⬜ Otorgar badges
- ⬜ Estadísticas del curso

### FASE 6: Módulo Estudiante - Parte 1 (3-4 días)
- ⬜ Dashboard estudiante
- ⬜ Vista de cursos y misiones
- ⬜ Vista de tareas
- ⬜ Implementar handleCompleteTask
- ⬜ Adrenaline Box

### FASE 7: Módulo Estudiante - Parte 2 (2-3 días)
- ⬜ Sistema de Syndicates
- ⬜ Crear syndicate con código
- ⬜ Unirse a syndicate
- ⬜ Vista de syndicate

### FASE 8: Rankings y Gamificación (2-3 días)
- ⬜ Ranking individual en tiempo real
- ⬜ Ranking de syndicates
- ⬜ Sistema de badges
- ⬜ Colección de badges
- ⬜ Notificaciones de logros

### FASE 9: Pulido y Testing (2-3 días)
- ⬜ Responsive design
- ⬜ Animaciones y transiciones
- ⬜ Testing de flujos completos
- ⬜ Optimización de queries
- ⬜ Manejo de errores

### FASE 10: Documentación y Deploy (1-2 días)
- ⬜ README completo
- ⬜ Guía de uso por rol
- ⬜ Deploy a Firebase Hosting
- ⬜ Configuración de dominio

---

## 7. 📦 ESTRUCTURA DE CARPETAS PROPUESTA

```
kairos/
├── src/
│   ├── assets/
│   │   ├── images/
│   │   └── icons/
│   ├── components/
│   │   ├── common/
│   │   │   ├── Button.tsx
│   │   │   ├── Card.tsx
│   │   │   ├── Modal.tsx
│   │   │   ├── Input.tsx
│   │   │   └── Badge.tsx
│   │   ├── layout/
│   │   │   ├── Sidebar.tsx
│   │   │   ├── Header.tsx
│   │   │   └── Layout.tsx
│   │   ├── admin/
│   │   │   ├── WorldForm.tsx
│   │   │   ├── WorldList.tsx
│   │   │   ├── TeacherForm.tsx
│   │   │   └── TeacherList.tsx
│   │   ├── docente/
│   │   │   ├── CourseForm.tsx
│   │   │   ├── CourseCard.tsx
│   │   │   ├── MissionForm.tsx
│   │   │   ├── TaskForm.tsx
│   │   │   ├── ProgressMatrix.tsx
│   │   │   └── BonificationModal.tsx
│   │   ├── estudiante/
│   │   │   ├── AdrenalineBox.tsx
│   │   │   ├── MissionCard.tsx
│   │   │   ├── TaskCard.tsx
│   │   │   ├── SyndicateCard.tsx
│   │   │   ├── RankingBoard.tsx
│   │   │   └── BadgeCollection.tsx
│   │   └── PrivateRoute.tsx
│   ├── contexts/
│   │   ├── AuthContext.tsx
│   │   ├── WorldContext.tsx
│   │   └── UserContext.tsx
│   ├── hooks/
│   │   ├── useAuth.ts
│   │   ├── useFirestore.ts
│   │   ├── useRankings.ts
│   │   ├── useAdrenalineTimer.ts
│   │   └── useSyndicate.ts
│   ├── pages/
│   │   ├── auth/
│   │   │   ├── Login.tsx
│   │   │   └── Register.tsx
│   │   ├── admin/
│   │   │   ├── Dashboard.tsx
│   │   │   ├── Worlds.tsx
│   │   │   └── Teachers.tsx
│   │   ├── docente/
│   │   │   ├── Dashboard.tsx
│   │   │   ├── Courses.tsx
│   │   │   ├── Missions.tsx
│   │   │   └── Monitoring.tsx
│   │   └── estudiante/
│   │       ├── Dashboard.tsx
│   │       ├── Courses.tsx
│   │       ├── Missions.tsx
│   │       ├── Tasks.tsx
│   │       ├── Syndicate.tsx
│   │       ├── Rankings.tsx
│   │       └── Badges.tsx
│   ├── services/
│   │   ├── firebase.ts
│   │   ├── auth.service.ts
│   │   ├── world.service.ts
│   │   ├── user.service.ts
│   │   ├── course.service.ts
│   │   ├── mission.service.ts
│   │   ├── task.service.ts
│   │   ├── progress.service.ts
│   │   ├── syndicate.service.ts
│   │   └── badge.service.ts
│   ├── types/
│   │   ├── world.types.ts
│   │   ├── user.types.ts
│   │   ├── course.types.ts
│   │   ├── mission.types.ts
│   │   ├── task.types.ts
│   │   ├── progress.types.ts
│   │   ├── syndicate.types.ts
│   │   └── badge.types.ts
│   ├── utils/
│   │   ├── xp.utils.ts
│   │   ├── time.utils.ts
│   │   ├── validation.utils.ts
│   │   └── constants.ts
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
```

---

## 8. 🎯 PRÓXIMOS PASOS INMEDIATOS

### Paso 1: Definir Tipos TypeScript
Crear todos los tipos e interfaces en la carpeta `types/`

### Paso 2: Configurar Firebase
Actualizar la configuración de Firebase y crear los servicios base

### Paso 3: Estructura de Contextos
Implementar WorldContext y UserContext

### Paso 4: Comenzar con Módulo Admin
Empezar con la funcionalidad más simple para establecer patrones

---

¿Deseas que proceda con la implementación comenzando por los tipos TypeScript y la configuración de Firebase?

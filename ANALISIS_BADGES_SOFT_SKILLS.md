# Análisis: Sistema de Niveles de Maestría con Soft Skills (Resiliencia, Puntualidad, Innovación)

## 📋 Resumen Ejecutivo

Se propone implementar un **sistema de niveles de maestría** basado en soft skills que determina el perfil del ingeniero. El sistema suma los XP de 3 categorías para clasificar al estudiante en niveles desde "ENTROPÍA" hasta "LEYENDA".

### 🎯 Sistema de Niveles de Maestría

| Nivel | Rango de XP | Perfil del Ingeniero |
|-------|-------------|---------------------|
| 🏆 **LEYENDA** | +750 XP | Socio Senior / Candidato a Premios Élite |
| 💼 **PROFESIONAL** | 600-749 XP | Consultor Junior / Perfil Empleable |
| ⚙️ **OPERATIVO** | 450-599 XP | Técnico Confiable / Cumplidor |
| 🆘 **SUPERVIVENCIA** | 300-449 XP | Pasajero / Requiere mentoría urgente |
| ⚠️ **ENTROPÍA** | <300 XP | Sistema Fallido / Requiere intervención |

**Importante**: El XP total es la **suma de los 3 badges** (Puntualidad + Innovación + Resiliencia)

### 🔄 Sistema Automático - Puntualidad
- **Códigos QR** generados por el docente para cada sesión de clase
- **Escaneo desde la app** móvil del estudiante (primeros 5-10 min)
- **Registro automático** de asistencia con timestamp
- **Asignación automática**: 
  - ✅ **+5 XP** si llegan puntuales
  - ❌ **0 XP** si llegan tarde

### 👨‍🏫 Sistema Manual - Innovación (Soluciones en Misiones)
- **15 XP**: Solución **disruptiva** o destacada
- **5 XP**: Solución **estándar** o básica
- **Docente elige** el tipo de reconocimiento

### 👨‍🏫 Sistema Manual - Resiliencia (Retos Kairos)
- **25 XP**: Por reto/desafío completado con esfuerzo destacado
- **Docente decide** cuándo otorgar este reconocimiento
- Ejemplos: Superar dificultades, persistencia, mejora notable

El sistema suma todos los XP para determinar el nivel de maestría del estudiante, completamente independiente del sistema de ranking actual.

---

## 🎯 Objetivos

### Para el Docente:
1. **Generación de códigos QR** para control de asistencia automático
2. **Vista rápida de estudiantes** del curso con estado de asistencia
3. **Interfaz simple e intuitiva** con botones grandes y claros (Resiliencia/Innovación)
4. **Dashboard de asistencia** con estadísticas de puntualidad
5. **Vista de progreso** para ver qué tan bien van sus estudiantes en cada soft skill
6. **Control de sesiones** (clases) con inicio/fin y configuración de tolerancia

### Para el Estudiante:
1. **Escaneo rápido de QR** desde la app para registrar asistencia
2. **Feedback inmediato** al registrar asistencia (puntual o tarde)
3. **Card visible en su dashboard** con el progreso de sus badges de soft skills
4. **Historial de asistencias** con fechas, horas y XP obtenido
5. **Motivación adicional** independiente del ranking competitivo
6. **Reconocimiento de cualidades personales** más allá del rendimiento académico

---

## 📊 Análisis de Datos

### 1. Estructura Actual de Badges

**Archivo**: `src/types/badge.types.ts`

```typescript
export type BadgeType = 
  | 'first_mission' 
  | 'speed_demon' 
  | 'consistent' 
  | 'top_10' 
  | 'syndicate_hero'
  | 'perfect_mission'
  | 'night_owl'
  | 'early_bird'
  | 'xp_milestone_100'
  | 'xp_milestone_500'
  | 'xp_milestone_1000';

export interface Badge {
  id: string;
  world_id: string;
  user_id: string;
  badge_type: BadgeType;
  earned_at: Timestamp;
  metadata?: Record<string, any>;
}
```

**🔍 Análisis**: 
- Los badges actuales son **binarios** (se ganan o no se ganan)
- No hay sistema de **acumulación progresiva** de puntos
- Los badges existentes son **automáticos** basados en acciones del sistema

---

### 2. Nueva Arquitectura: Sistema QR + Soft Skills

Para implementar el sistema completo necesitamos **TRES colecciones nuevas**:

#### 📅 Colección 1: `class_sessions` (Sesiones de Clase)

```typescript
export interface ClassSession {
  id: string;
  world_id: string;
  course_id: string;
  docente_id: string;
  session_name: string;          // ej: "Clase 1: Introducción a React"
  session_date: Timestamp;       // Fecha de la sesión
  start_time: Timestamp;         // Hora de inicio
  end_time: Timestamp | null;    // Hora de fin (puede ser manual o automático)
  tolerance_minutes: number;     // Minutos de tolerancia (ej: 10 min)
  qr_code: string;               // Token único para el QR
  qr_expires_at: Timestamp;      // Cuándo expira el QR (ej: 30 min después del inicio)
  is_active: boolean;            // Si está activa actualmente
  total_students: number;        // Cuántos estudiantes están inscritos
  present_count: number;         // Cuántos ya marcaron asistencia
  punctual_count: number;        // Cuántos fueron puntuales
  late_count: number;            // Cuántos llegaron tarde
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface CreateClassSessionData {
  world_id: string;
  course_id: string;
  docente_id: string;
  session_name: string;
  session_date: Date;
  start_time: Date;
  tolerance_minutes?: number;    // Default: 10 minutos
  duration_minutes?: number;     // Default: 90 minutos (1.5 horas)
}
```

#### ✅ Colección 2: `attendance_records` (Registros de Asistencia)

```typescript
export interface AttendanceRecord {
  id: string;
  world_id: string;
  session_id: string;            // ID de la sesión de clase
  course_id: string;
  user_id: string;               // ID del estudiante
  marked_at: Timestamp;          // Cuándo marcó asistencia
  is_punctual: boolean;          // Si llegó puntual o tarde
  minutes_late: number;          // Minutos de retraso (0 si es puntual)
  xp_earned: number;             // XP ganado (5 si puntual, 0 si tarde)
  location?: {                   // Opcional: geolocalización
    latitude: number;
    longitude: number;
  };
  device_info?: string;          // Opcional: info del dispositivo
  created_at: Timestamp;
}

export interface CreateAttendanceData {
  session_id: string;
  qr_token: string;              // Token del QR escaneado
  user_id: string;
  location?: {
    latitude: number;
    longitude: number;
  };
}
```

#### 💪 Colección 3: `soft_skills_xp` (XP de Soft Skills)

```typescript
export type SoftSkillType = 'resiliencia' | 'puntualidad' | 'innovacion';

export interface SoftSkillXP {
  id: string;
  world_id: string;
  user_id: string;
  course_id: string;
  skill_type: SoftSkillType;
  total_xp: number;              // XP acumulado total
  current_level: number;         // Nivel actual (1, 2, 3...)
  xp_to_next_level: number;      // XP que falta para el siguiente nivel
  
  // Estadísticas específicas por skill
  stats?: {
    // Para puntualidad
    total_classes?: number;      // Total de clases a las que asistió
    punctual_classes?: number;   // Clases donde fue puntual
    late_classes?: number;       // Clases donde llegó tarde
    punctuality_rate?: number;   // % de puntualidad
    
    // Para resiliencia e innovación
    total_awards?: number;       // Veces que el docente otorgó XP
    last_awarded_at?: Timestamp; // Última vez que recibió XP
  };
  
  created_at: Timestamp;
  updated_at: Timestamp;
}
```

#### 📜 Colección 4: `soft_skills_log` (Historial de Otorgamientos MANUAL)

```typescript
export interface SoftSkillLog {
  id: string;
  world_id: string;
  user_id: string;
  course_id: string;
  skill_type: 'resiliencia' | 'innovacion'; // Solo manual
  xp_awarded: number;
  awarded_by: string;            // ID del docente
  reason?: string;               // Opcional: razón del otorgamiento
  created_at: Timestamp;
}
```

**📝 Nota**: Los registros de puntualidad NO van en `soft_skills_log` porque ya están en `attendance_records`.

---

### 3. Sistema de Niveles de Maestría (Global - Suma de las 3 Soft Skills)

```typescript
export const MASTERY_LEVELS = {
  LEYENDA: {
    name: 'LEYENDA',
    min_xp: 750,
    max_xp: Infinity,
    icon: '🏆',
    color: 'bg-gradient-to-r from-yellow-400 via-yellow-500 to-yellow-600',
    description: 'Socio Senior / Candidato a Premios Élite',
    nota_final: 100
  },
  PROFESIONAL: {
    name: 'PROFESIONAL',
    min_xp: 600,
    max_xp: 749,
    icon: '💼',
    color: 'bg-gradient-to-r from-blue-500 to-blue-600',
    description: 'Consultor Junior / Perfil Empleable',
    nota_final: { min: 85, max: 95 }
  },
  OPERATIVO: {
    name: 'OPERATIVO',
    min_xp: 450,
    max_xp: 599,
    icon: '⚙️',
    color: 'bg-gradient-to-r from-green-500 to-green-600',
    description: 'Técnico Confiable / Cumplidor',
    nota_final: { min: 70, max: 84 }
  },
  SUPERVIVENCIA: {
    name: 'SUPERVIVENCIA',
    min_xp: 300,
    max_xp: 449,
    icon: '🆘',
    color: 'bg-gradient-to-r from-orange-500 to-orange-600',
    description: 'Pasajero / Requiere mentoría urgente',
    nota_final: { min: 51, max: 69 }
  },
  ENTROPIA: {
    name: 'ENTROPÍA',
    min_xp: 0,
    max_xp: 299,
    icon: '⚠️',
    color: 'bg-gradient-to-r from-red-500 to-red-600',
    description: 'Sistema Fallido / Requiere intervención',
    nota_final: { min: 0, max: 50 }
  }
};

export const SOFT_SKILL_DEFINITIONS = {
  resiliencia: {
    name: 'Resiliencia',
    description: 'Superación de retos y desafíos Kairos',
    icon: '💪',
    color: 'bg-blue-500',
    award_type: 'manual',
    xp_value: 25              // XP fijo por reto completado
  },
  puntualidad: {
    name: 'Puntualidad',
    description: 'Compromiso con los tiempos y asistencia',
    icon: '⏰',
    color: 'bg-green-500',
    award_type: 'automatic',   // Sistema QR
    xp_value: 5                // XP por llegada puntual
  },
  innovacion: {
    name: 'Innovación',
    description: 'Soluciones creativas en misiones',
    icon: '💡',
    color: 'bg-purple-500',
    award_type: 'manual',
    xp_values: {
      estandar: 5,             // Solución básica
      disruptivo: 15           // Solución destacada
    }
  }
};
```

### 4. Cálculo de Nivel de Maestría

```typescript
function calculateMasteryLevel(totalXP: number): MasteryLevel {
  if (totalXP >= 750) return MASTERY_LEVELS.LEYENDA;
  if (totalXP >= 600) return MASTERY_LEVELS.PROFESIONAL;
  if (totalXP >= 450) return MASTERY_LEVELS.OPERATIVO;
  if (totalXP >= 300) return MASTERY_LEVELS.SUPERVIVENCIA;
  return MASTERY_LEVELS.ENTROPIA;
}

function calculateXPToNextLevel(totalXP: number): number {
  if (totalXP >= 750) return 0; // Ya está en el máximo
  if (totalXP >= 600) return 750 - totalXP;
  if (totalXP >= 450) return 600 - totalXP;
  if (totalXP >= 300) return 450 - totalXP;
  return 300 - totalXP;
}
```

---

### 4. Lógica de Asignación de XP

#### 🔄 Puntualidad (Automático)

```typescript
// Al escanear QR:
function calculateAttendanceXP(session: ClassSession, markedAt: Date): AttendanceResult {
  const startTime = session.start_time.toDate();
  const toleranceEnd = new Date(startTime.getTime() + session.tolerance_minutes * 60000);
  const minutesLate = Math.max(0, Math.floor((markedAt.getTime() - startTime.getTime()) / 60000));
  
  const isPunctual = markedAt <= toleranceEnd;
  const xpEarned = isPunctual ? 5 : 0;
  
  return {
    is_punctual: isPunctual,
    minutes_late: minutesLate,
    xp_earned: xpEarned,
    message: isPunctual 
      ? '✅ ¡Felicidades! Llegaste puntual (+5 XP)' 
      : `⏰ Llegaste ${minutesLate} minutos tarde (0 XP)`
  };
}
```

**Reglas de Puntualidad**:
- **Puntual**: Llegó antes de `start_time + tolerance_minutes` → +5 XP
- **Tarde**: Llegó después de la tolerancia → 0 XP
- **Muy tarde**: Llegó después de que el QR expiró → No puede marcar asistencia

#### 👨‍🏫 Resiliencia e Innovación (Manual)

**Innovación** (Soluciones en Misiones):
```typescript
// Otorgamiento por docente con selección de tipo:
function awardInnovationXP(studentId: string, type: 'estandar' | 'disruptivo') {
  const xpAmount = type === 'disruptivo' ? 15 : 5;
  return awardManualXP(studentId, 'innovacion', xpAmount, type);
}
```
- **Estándar** (5 XP): Solución básica, cumple con lo requerido
- **Disruptivo** (15 XP): Solución destacada, creativa, va más allá

**Resiliencia** (Retos y Superación):
```typescript
// Otorgamiento por docente:
function awardResilienceXP(studentId: string) {
  return awardManualXP(studentId, 'resiliencia', 25, 'reto_completado');
}
```
- **25 XP fijo**: Por reto Kairos completado con esfuerzo destacado
- Ejemplos: Superar dificultades técnicas, persistencia, mejora notable

---

## 🎨 Análisis UI/UX

### PARTE 1: Sistema de Asistencia con QR (Puntualidad)

#### Vista del Docente: "Gestión de Sesiones"

##### Wireframe: Lista de Sesiones

```
┌─────────────────────────────────────────────────────────────┐
│  📅 Sesiones de Clase - [Nombre del Curso]                 │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  [+ Nueva Sesión]                                           │
│                                                              │
│  📊 Resumen del Curso                                       │
│  ┌──────────────┬──────────────┬──────────────┐           │
│  │   Sesiones   │ Puntualidad  │  Asistencia  │           │
│  │   Total: 24  │  Promedio    │   Promedio   │           │
│  │              │    87%       │     92%      │           │
│  └──────────────┴──────────────┴──────────────┘           │
│                                                              │
│  🟢 Sesiones Activas (1)                                   │
│                                                              │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  📍 Sesión Activa                                   │   │
│  │  Clase 5: Components en React                       │   │
│  │                                                       │   │
│  │  🕐 Inicio: 10:00 AM                                 │   │
│  │  ⏰ Tolerancia: 10 minutos                           │   │
│  │  👥 Asistencia: 18/24 (75%)                          │   │
│  │  ✅ Puntuales: 15 (83%)                              │   │
│  │  ⏰ Tarde: 3 (17%)                                   │   │
│  │                                                       │   │
│  │  [📱 Ver QR]  [📊 Ver Detalle]  [🔴 Finalizar]     │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                              │
│  📚 Sesiones Programadas (3)                               │
│                                                              │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Clase 6: Hooks avanzados                           │   │
│  │  📅 07/02/2026  🕐 10:00 AM                         │   │
│  │  [Iniciar Sesión]  [✏️ Editar]  [🗑️ Eliminar]      │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                              │
│  📝 Sesiones Pasadas (20)                                  │
│                                                              │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Clase 4: State Management                          │   │
│  │  📅 03/02/2026  ✅ Finalizada                       │   │
│  │  👥 22/24 (92%)  ⏰ Puntuales: 20 (91%)            │   │
│  │  [📊 Ver Detalle]  [📥 Exportar]                   │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

##### Modal: Crear Nueva Sesión

```
┌──────────────────────────────────────────┐
│  📝 Nueva Sesión de Clase                │
├──────────────────────────────────────────┤
│                                           │
│  Nombre de la sesión                     │
│  ┌────────────────────────────────────┐  │
│  │ Clase 5: Components en React     │  │
│  └────────────────────────────────────┘  │
│                                           │
│  Fecha                                   │
│  ┌────────────────────────────────────┐  │
│  │ 📅 05/02/2026                     │  │
│  └────────────────────────────────────┘  │
│                                           │
│  Hora de inicio                          │
│  ┌────────────────────────────────────┐  │
│  │ 🕐 10:00 AM                       │  │
│  └────────────────────────────────────┘  │
│                                           │
│  Duración (minutos)                      │
│  ┌────────────────────────────────────┐  │
│  │ 90 minutos                        │  │
│  └────────────────────────────────────┘  │
│                                           │
│  Tolerancia para puntualidad (min)       │
│  ┌────────────────────────────────────┐  │
│  │ 10 minutos                        │  │
│  └────────────────────────────────────┘  │
│                                           │
│  💡 Los estudiantes que lleguen dentro   │
│  de los primeros 10 minutos recibirán    │
│  +5 XP de Puntualidad                    │
│                                           │
│  ☑️ Iniciar sesión inmediatamente        │
│                                           │
│        [Cancelar]    [Crear Sesión]      │
└──────────────────────────────────────────┘
```

##### Modal: Mostrar QR Code

```
┌──────────────────────────────────────────┐
│  📱 Código QR - Clase 5                  │
├──────────────────────────────────────────┤
│                                           │
│         ┌─────────────────┐              │
│         │                 │              │
│         │   [QR CODE]     │              │
│         │   [GRAPHIC]     │              │
│         │                 │              │
│         └─────────────────┘              │
│                                           │
│  🕐 Válido hasta: 10:30 AM               │
│  ⏰ Puntual hasta: 10:10 AM              │
│                                           │
│  👥 Asistencia: 18/24 (75%)              │
│  ✅ Puntuales: 15                         │
│  ⏰ Tarde: 3                              │
│                                           │
│  📊 Últimos registros:                   │
│  • Juan Pérez - 10:02 ✅ Puntual         │
│  • María López - 10:08 ✅ Puntual        │
│  • Carlos Ruiz - 10:15 ⏰ Tarde          │
│                                           │
│  [💾 Descargar QR]  [🖨️ Imprimir]       │
│  [📧 Enviar por Email]                   │
│                                           │
│            [🔴 Finalizar Sesión]         │
│                  [Cerrar]                │
└──────────────────────────────────────────┘
```

##### Vista Detallada de Sesión

```
┌─────────────────────────────────────────────────────────────┐
│  📊 Detalle de Sesión                                       │
│  Clase 4: State Management - 03/02/2026                    │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  📈 Estadísticas Generales                                  │
│  ┌──────────────┬──────────────┬──────────────┐           │
│  │  Asistencia  │  Puntualidad │   XP Total   │           │
│  │    22/24     │    20/22     │   110 XP     │           │
│  │     92%      │     91%      │  (22 alumnos)│           │
│  └──────────────┴──────────────┴──────────────┘           │
│                                                              │
│  🔍 Buscar estudiante...                                    │
│                                                              │
│  ✅ Asistieron (22)                                         │
│                                                              │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  👤 Juan Pérez               10:02 AM                │   │
│  │     ✅ Puntual (+5 XP)                               │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                              │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  👤 María López              10:08 AM                │   │
│  │     ✅ Puntual (+5 XP)                               │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                              │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  👤 Carlos Ruiz              10:15 AM                │   │
│  │     ⏰ Tarde - 15 min (0 XP)                         │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                              │
│  ❌ No Asistieron (2)                                       │
│                                                              │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  👤 Pedro Sánchez                                    │   │
│  │     ❌ Ausente (0 XP)                                │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                              │
│  [📥 Exportar CSV]  [📊 Ver Gráficas]  [← Volver]         │
└─────────────────────────────────────────────────────────────┘
```

#### Vista del Estudiante: Escanear QR

##### Flow de Escaneo:

```
┌──────────────────────────────────────────┐
│  📱 Marcar Asistencia                    │
├──────────────────────────────────────────┤
│                                           │
│  📅 Clase 5: Components en React         │
│  🕐 Inicio: 10:00 AM                     │
│  ⏰ Puntual hasta: 10:10 AM              │
│                                           │
│         ┌─────────────────┐              │
│         │                 │              │
│         │   [CAMERA]      │              │
│         │   [VIEWFINDER]  │              │
│         │                 │              │
│         └─────────────────┘              │
│                                           │
│  💡 Enfoca el código QR mostrado         │
│     por tu docente                       │
│                                           │
│  🕐 Hora actual: 10:05 AM                │
│  ✅ Estás dentro del horario puntual     │
│                                           │
│              [Cancelar]                  │
└──────────────────────────────────────────┘

     ↓ (Después de escanear exitosamente)

┌──────────────────────────────────────────┐
│  ✅ ¡Asistencia Registrada!              │
├──────────────────────────────────────────┤
│                                           │
│         🎉 ¡Felicidades! 🎉              │
│                                           │
│  ✅ Llegaste puntual                     │
│  📍 Clase 5: Components en React         │
│  🕐 Hora: 10:05 AM                       │
│  ⏰ 5 minutos después del inicio         │
│                                           │
│         ┌──────────────┐                 │
│         │   +5 XP      │                 │
│         │  Puntualidad │                 │
│         └──────────────┘                 │
│                                           │
│  📊 Tu progreso:                         │
│  • Nivel 2: Bronce                       │
│  • 125 / 250 XP                          │
│  • 18% hacia Nivel 3                     │
│                                           │
│            [Ver Dashboard]               │
└──────────────────────────────────────────┘

     ↓ (Si llega tarde)

┌──────────────────────────────────────────┐
│  ⏰ Asistencia Registrada                │
├──────────────────────────────────────────┤
│                                           │
│  📍 Clase 5: Components en React         │
│  🕐 Hora: 10:15 AM                       │
│  ⏰ 15 minutos de retraso                │
│                                           │
│         ┌──────────────┐                 │
│         │   0 XP       │                 │
│         │  Llegaste    │                 │
│         │    tarde     │                 │
│         └──────────────┘                 │
│                                           │
│  💡 Intenta llegar puntual la            │
│     próxima vez para ganar XP            │
│                                           │
│  📊 Tu tasa de puntualidad: 85%          │
│                                           │
│            [Ver Dashboard]               │
└──────────────────────────────────────────┘
```

---

### PARTE 2: Sistema Manual (Resiliencia e Innovación)

---

### PARTE 2: Sistema Manual (Resiliencia e Innovación)

#### Vista del Docente: "Soft Skills del Curso"

```
┌─────────────────────────────────────────────────────────────┐
│  💪 Soft Skills - [Nombre del Curso]                        │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  📊 Resumen de la Clase                                     │
│  ┌──────────────┬──────────────┬──────────────┐           │
│  │ 💪 Resiliencia│ ⏰ Puntualidad│ 💡 Innovación│           │
│  │   2,450 XP   │   1,890 XP   │   3,120 XP   │           │
│  │  Total clase │  85% tasa    │  Total clase │           │
│  └──────────────┴──────────────┴──────────────┘           │
│                                                              │
│  🔍 Buscar estudiante...                                    │
│                                                              │
│  📋 Estudiantes (24)                                        │
│                                                              │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  👤 Juan Pérez                                       │   │
│  │     juan.perez@email.com                             │   │
│  │                                                       │   │
│  │  📊 Nivel: 💼 PROFESIONAL (645 XP)                  │   │
│  │     Falta 105 XP para 🏆 LEYENDA                    │   │
│  │                                                       │   │
│  │  💪 Resiliencia: 250 (10 retos)                     │   │
│  │  ⏰ Puntualidad: 245 (49 clases)                    │   │
│  │  💡 Innovación: 150 XP                              │   │
│  │                                                       │   │
│  │  Otorgar XP:                                         │   │
│  │  [  💪 +25 Resiliencia  ]                           │   │
│  │  [  💡 +5 Estándar  ] [  💡 +15 Disruptivo  ]       │   │
│  │  [   📊 Ver Progreso Completo                    ]  │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                              │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  👤 María González                                   │   │
│  │     maria.gonzalez@email.com                         │   │
│  │                                                       │   │
│  │  📊 Nivel: 🆘 SUPERVIVENCIA (385 XP)                │   │
│  │     Falta 65 XP para ⚙️ OPERATIVO                   │   │
│  │                                                       │   │
│  │  💪 Resiliencia: 125 (5 retos)                      │   │
│  │  ⏰ Puntualidad: 180 (36 clases)                    │   │
│  │  💡 Innovación: 80 XP                               │   │
│  │                                                       │   │
│  │  Otorgar XP:                                         │   │
│  │  [  💪 +25 Resiliencia  ]                           │   │
│  │  [  💡 +5 Estándar  ] [  💡 +15 Disruptivo  ]       │   │
│  │  [   📊 Ver Progreso Completo                    ]  │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

**📝 Características Importantes**:

1. **Puntualidad NO tiene botón** (solo lectura, se gestiona con QR)
2. **Innovación tiene 2 botones**:
   - `[💡 +5 Estándar]`: Solución básica
   - `[💡 +15 Disruptivo]`: Solución destacada
3. **Resiliencia tiene 1 botón**:
   - `[💪 +25 Resiliencia]`: Reto completado
4. **Nivel de Maestría visible**: Muestra el nivel global y XP al siguiente

#### Características UX:

1. **Búsqueda Rápida**: 
   - Campo de búsqueda siempre visible
   - Filtrado en tiempo real por nombre o email
   - Ordenar por: nombre, XP total, cada soft skill

2. **Botones de Acción** (Solo Resiliencia e Innovación):
   - **Tamaño**: Grandes (mínimo 120x44px) para facilitar el clic rápido
   - **Colores**: 
     - Resiliencia: Azul vibrante
     - Innovación: Morado vibrante
   - **Feedback**: 
     - Animación al hacer clic (confetti 🎉)
     - Toast: "✅ +5 Resiliencia otorgados a Juan Pérez"
     - Actualización inmediata del contador
   - **Cooldown**: 
     - 30 segundos entre otorgamientos al mismo estudiante (configurable)
     - Botón deshabilitado con temporizador visual

3. **Vista de Puntualidad**:
   - **Solo lectura** (no hay botón)
   - Muestra el XP acumulado automáticamente
   - Porcentaje de puntualidad (ej: "85% - 17/20 clases")
   - Click en el XP de puntualidad → ver historial de asistencias
   ```
   ┌──────────────────────────────────────────┐
   │  📊 Progreso de Juan Pérez               │
   ├──────────────────────────────────────────┤
   │                                           │
   │  💪 Resiliencia                          │
   │  ├─ Nivel 2: Bronce                      │
   │  ├─ XP: 125 / 250                        │
   │  └─ Progreso: [████████░░░░░] 50%       │
   │                                           │
   │  ⏰ Puntualidad                          │
   │  ├─ Nivel 3: Plata                       │
   │  ├─ XP: 280 / 500                        │
   │  └─ Progreso: [███████████░] 56%        │
   │                                           │
   │  💡 Innovación                           │
   │  ├─ Nivel 1: Iniciado                    │
   │  ├─ XP: 45 / 100                         │
   │  └─ Progreso: [████░░░░░░░░] 45%        │
   │                                           │
   │  📜 Historial Reciente                   │
   │  • +5 Resiliencia - hace 2 días         │
   │  • +5 Innovación - hace 3 días          │
   │  • +5 Puntualidad - hace 1 semana       │
   │                                           │
   │                     [Cerrar]             │
   └──────────────────────────────────────────┘
   ```

### Vista del Estudiante: Dashboard

#### Nuevo Card: "Mi Nivel de Maestría"

```
┌─────────────────────────────────────────────────────────┐
│  🎯 Mi Nivel de Maestría                                │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  🏆 Nivel Actual                                        │
│  ┌─────────────────────────────────────────────────┐   │
│  │                                                  │   │
│  │        💼 PROFESIONAL                           │   │
│  │        645 XP Total                             │   │
│  │                                                  │   │
│  │  [████████████████░░░░] 86%                    │   │
│  │                                                  │   │
│  │  🏆 Faltan 105 XP para LEYENDA                  │   │
│  │                                                  │   │
│  │  📊 Perfil: Consultor Junior /                  │   │
│  │     Perfil Empleable                            │   │
│  │                                                  │   │
│  └─────────────────────────────────────────────────┘   │
│                                                          │
│  📊 Desglose por Soft Skill:                           │
│                                                          │
│  💪 Resiliencia (Retos)                                │
│  ┌─────────────────────────────────────────────────┐   │
│  │  250 XP | 10 retos completados                  │   │
│  │  ⚡ Promedio: 25 XP por reto                    │   │
│  │  🎯 Último: "Radar Chart" - hace 2 días        │   │
│  └─────────────────────────────────────────────────┘   │
│                                                          │
│  ⏰ Puntualidad (Asistencia)                           │
│  ┌─────────────────────────────────────────────────┐   │
│  │  245 XP | 49 clases asistidas                   │   │
│  │  ✅ 49 puntuales (100%) | ⏰ 0 tarde (0%)       │   │
│  │  🔥 Racha: 15 clases seguidas puntual           │   │
│  │  🏅 ¡Puntualidad perfecta!                      │   │
│  └─────────────────────────────────────────────────┘   │
│                                                          │
│  💡 Innovación (Soluciones)                            │
│  ┌─────────────────────────────────────────────────┐   │
│  │  150 XP | 14 soluciones evaluadas               │   │
│  │  🌟 8 disruptivas (120 XP)                      │   │
│  │  ⭐ 6 estándar (30 XP)                          │   │
│  │  📈 Ratio: 57% soluciones destacadas           │   │
│  └─────────────────────────────────────────────────┘   │
│                                                          │
│  [📱 Marcar Asistencia]  [Ver Historial Completo]      │
└─────────────────────────────────────────────────────────┘
```

#### Ejemplo: Estudiante en ENTROPÍA (Necesita Mejorar)

```
┌─────────────────────────────────────────────────────────┐
│  🎯 Mi Nivel de Maestría                                │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  ⚠️ Nivel Actual                                       │
│  ┌─────────────────────────────────────────────────┐   │
│  │                                                  │   │
│  │        ⚠️ ENTROPÍA                              │   │
│  │        185 XP Total                             │   │
│  │                                                  │   │
│  │  [██████░░░░░░░░░░░░] 62%                      │   │
│  │                                                  │   │
│  │  🆘 Necesitas 115 XP para SUPERVIVENCIA         │   │
│  │                                                  │   │
│  │  ⚠️ Requiere intervención urgente               │   │
│  │  💡 Sugerencias para mejorar:                   │   │
│  │     • Llega puntual (+5 XP/clase)              │   │
│  │     • Completa retos (+25 XP/reto)             │   │
│  │     • Mejora tus soluciones (+15 XP)           │   │
│  │                                                  │   │
│  └─────────────────────────────────────────────────┘   │
│                                                          │
│  📊 Desglose por Soft Skill:                           │
│                                                          │
│  💪 Resiliencia: 50 XP (2 retos)                       │
│  ⏰ Puntualidad: 75 XP (15/35 clases - 43%)            │
│  💡 Innovación: 60 XP (12 soluciones)                  │
│                                                          │
│  [📱 Marcar Asistencia]  [Ver Historial Completo]      │
└─────────────────────────────────────────────────────────┘
```

#### Características Importantes:

1. **NO muestra la nota final** (solo para el docente/admin)
2. **Muestra XP faltantes para el siguiente nivel**
3. **Barra de progreso visual** dentro del nivel actual
4. **Desglose detallado** de cada soft skill
5. **Estadísticas específicas**:
   - Resiliencia: # de retos
   - Puntualidad: % de asistencia puntual
   - Innovación: Ratio disruptivo/estándar
6. **Feedback motivacional** según el nivel
7. **Sugerencias de mejora** para niveles bajos

---

## 🏗️ Arquitectura de Implementación

### 1. Nuevos Tipos TypeScript

**Archivo**: `src/types/class-session.types.ts`

```typescript
import { Timestamp } from 'firebase/firestore';

export interface ClassSession {
  id: string;
  world_id: string;
  course_id: string;
  docente_id: string;
  session_name: string;
  session_date: Timestamp;
  start_time: Timestamp;
  end_time: Timestamp | null;
  tolerance_minutes: number;
  qr_code: string;               // Token único
  qr_expires_at: Timestamp;
  is_active: boolean;
  total_students: number;
  present_count: number;
  punctual_count: number;
  late_count: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface CreateClassSessionData {
  world_id: string;
  course_id: string;
  docente_id: string;
  session_name: string;
  session_date: Date;
  start_time: Date;
  tolerance_minutes?: number;
  duration_minutes?: number;
}

export interface AttendanceRecord {
  id: string;
  world_id: string;
  session_id: string;
  course_id: string;
  user_id: string;
  marked_at: Timestamp;
  is_punctual: boolean;
  minutes_late: number;
  xp_earned: number;
  location?: { latitude: number; longitude: number };
  device_info?: string;
  created_at: Timestamp;
}

export interface ScanQRData {
  qr_token: string;
  user_id: string;
  location?: { latitude: number; longitude: number };
}
```

**Archivo**: `src/types/soft-skill.types.ts`

```typescript
import { Timestamp } from 'firebase/firestore';

export type SoftSkillType = 'resiliencia' | 'puntualidad' | 'innovacion';
export type AwardType = 'manual' | 'automatic';

export interface SoftSkillXP {
  id: string;
  world_id: string;
  user_id: string;
  course_id: string;
  skill_type: SoftSkillType;
  total_xp: number;
  current_level: number;
  xp_to_next_level: number;
  
  stats?: {
    // Para puntualidad (automático)
    total_classes?: number;
    punctual_classes?: number;
    late_classes?: number;
    punctuality_rate?: number;
    
    // Para resiliencia e innovación (manual)
    total_awards?: number;
    last_awarded_at?: Timestamp;
  };
  
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface SoftSkillLog {
  id: string;
  world_id: string;
  user_id: string;
  course_id: string;
  skill_type: 'resiliencia' | 'innovacion'; // Solo manual
  xp_awarded: number;
  awarded_by: string;
  reason?: string;
  created_at: Timestamp;
}

export interface SoftSkillProgress {
  skill_type: SoftSkillType;
  total_xp: number;
  current_level: number;
  level_name: string;
  xp_to_next_level: number;
  progress_percentage: number;
  color: string;
  icon: string;
  award_type: AwardType;
  stats?: {
    total_classes?: number;
    punctual_classes?: number;
    late_classes?: number;
    punctuality_rate?: number;
    total_awards?: number;
  };
}
```

---

### 2. Nuevos Servicios

**Archivo**: `src/services/class-session.service.ts`

```typescript
// Funciones principales:
- createSession()              // Crear sesión con QR único
- startSession()               // Activar sesión
- endSession()                 // Finalizar sesión
- getActiveSession()           // Obtener sesión activa del curso
- getCourseSession()           // Obtener todas las sesiones del curso
- validateQRToken()            // Validar QR escaneado
- generateQRToken()            // Generar token único para QR
```

**Archivo**: `src/services/attendance.service.ts`

```typescript
// Funciones principales:
- markAttendance()             // Registrar asistencia (transacción atómica)
- getUserAttendance()          // Obtener asistencias de un estudiante
- getSessionAttendance()       // Obtener asistencias de una sesión
- calculatePunctuality()       // Calcular si es puntual
- hasAttendance()              // Verificar si ya marcó asistencia
```

**Archivo**: `src/services/soft-skill.service.ts`

```typescript
// Funciones principales:
- initializeSoftSkills()       // Inicializar XP para un estudiante
- awardManualXP()              // Otorgar XP manual (Resiliencia/Innovación)
- awardPunctualityXP()         // Otorgar XP automático (Puntualidad)
- getUserSoftSkills()          // Obtener todas las soft skills de un usuario
- getCourseStudentsSoftSkills() // Obtener soft skills de todos los estudiantes
- getSoftSkillLogs()           // Obtener historial de otorgamientos manuales
- calculateLevel()             // Calcular nivel basado en XP
- calculateStats()             // Calcular estadísticas por skill
```

---

### 3. Utilidades y Helpers

**Archivo**: `src/utils/qr-generator.ts`

```typescript
import QRCode from 'qrcode';
import { nanoid } from 'nanoid';

export const generateQRToken = (): string => {
  return nanoid(32); // Token único de 32 caracteres
};

export const generateQRCodeImage = async (token: string): Promise<string> => {
  const qrData = JSON.stringify({
    token,
    type: 'attendance',
    version: '1.0'
  });
  return await QRCode.toDataURL(qrData);
};

export const parseQRData = (qrString: string): { token: string; type: string } => {
  try {
    return JSON.parse(qrString);
  } catch (error) {
    throw new Error('QR inválido');
  }
};
```

**Archivo**: `src/utils/qr-scanner.ts`

```typescript
import { BrowserQRCodeReader } from '@zxing/browser';

export class QRScanner {
  private reader: BrowserQRCodeReader;
  
  constructor() {
    this.reader = new BrowserQRCodeReader();
  }
  
  async startScanning(videoElement: HTMLVideoElement): Promise<string> {
    const result = await this.reader.decodeOnceFromVideoDevice(
      undefined,
      videoElement
    );
    return result.getText();
  }
  
  stopScanning(): void {
    this.reader.reset();
  }
}
```

---

### 4. Nuevas Vistas

### 4. Nuevas Vistas

#### Para Docentes:

**Sistema de Asistencia (QR)**:
- `src/pages/Docente/ClassSessions.tsx` - Lista de sesiones
- `src/pages/Docente/CreateSession.tsx` - Crear nueva sesión
- `src/pages/Docente/SessionDetail.tsx` - Detalle de sesión con QR
- `src/components/QRCodeDisplay.tsx` - Componente de mostrar QR

**Sistema de Soft Skills Manual**:
- `src/pages/Docente/SoftSkills.tsx` - Lista de estudiantes con botones
- `src/pages/Docente/SoftSkillsProgress.tsx` - Vista de progreso general
- `src/components/SoftSkillButton.tsx` - Botón de otorgar XP

#### Para Estudiantes:

**Sistema de Asistencia (QR)**:
- `src/pages/Estudiante/ScanQR.tsx` - Escanear QR para asistencia
- `src/components/QRScanner.tsx` - Componente de escáner
- `src/pages/Estudiante/AttendanceHistory.tsx` - Historial de asistencias

**Sistema de Soft Skills**:
- `src/components/SoftSkillsCard.tsx` - Card para dashboard
- `src/pages/Estudiante/SoftSkillsDetail.tsx` - Vista detallada

---

### 5. Integración en el Sistema

#### Rutas:
```typescript
// Docente
/docente/cursos/:courseId/sesiones              // Lista de sesiones
/docente/cursos/:courseId/sesiones/crear        // Crear sesión
/docente/cursos/:courseId/sesiones/:sessionId   // Detalle sesión + QR
/docente/cursos/:courseId/soft-skills           // Soft skills manual

// Estudiante
/estudiante/marcar-asistencia                   // Escanear QR
/estudiante/asistencias                         // Historial
/estudiante/soft-skills                         // Detalle soft skills
```

#### Menú del Docente:
```tsx
// En el menú de cada curso
<MenuItem to={`/docente/cursos/${courseId}/sesiones`} icon={Calendar}>
  Sesiones de Clase
</MenuItem>
<MenuItem to={`/docente/cursos/${courseId}/soft-skills`} icon={Award}>
  Soft Skills
</MenuItem>
```

#### Dashboard del Estudiante:
```tsx
// Botón flotante o prominente
<FloatingButton 
  onClick={() => navigate('/estudiante/marcar-asistencia')}
  icon={QrCode}
  badge={hasActiveSession ? '🔴' : null}
>
  Marcar Asistencia
</FloatingButton>

// Card de soft skills
<SoftSkillsCard userSkills={skills} />
```

---

## 🔒 Seguridad (Firestore Rules)

```javascript
// class_sessions collection
match /class_sessions/{docId} {
  // Docentes pueden crear y gestionar sesiones
  allow create, update: if request.auth != null && 
    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'docente' &&
    request.resource.data.world_id == get(/databases/$(database)/documents/users/$(request.auth.uid)).data.world_id &&
    request.resource.data.docente_id == request.auth.uid;
  
  // Lectura para docentes y estudiantes del mismo curso
  allow read: if request.auth != null && 
    (resource.data.docente_id == request.auth.uid || 
     get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'estudiante');
}

// attendance_records collection
match /attendance_records/{docId} {
  // Estudiantes pueden crear su propio registro
  allow create: if request.auth != null && 
    request.resource.data.user_id == request.auth.uid &&
    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'estudiante';
  
  // Lectura para el estudiante dueño o docentes del curso
  allow read: if request.auth != null && 
    (resource.data.user_id == request.auth.uid || 
     get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['docente', 'admin']);
}

// soft_skills_xp collection
match /soft_skills_xp/{docId} {
  // Sistema puede crear (automático para puntualidad)
  // Docentes pueden crear y actualizar (manual para resiliencia/innovación)
  allow create, update: if request.auth != null && 
    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['docente', 'admin'] &&
    request.resource.data.world_id == get(/databases/$(database)/documents/users/$(request.auth.uid)).data.world_id;
  
  // Estudiantes solo lectura de sus propios datos
  allow read: if request.auth != null && 
    (resource.data.user_id == request.auth.uid || 
     get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['docente', 'admin']);
}

// soft_skills_log collection (solo para otorgamientos manuales)
match /soft_skills_log/{docId} {
  // Docentes pueden crear
  allow create: if request.auth != null && 
    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'docente' &&
    request.resource.data.awarded_by == request.auth.uid;
  
  // Lectura para docentes y estudiantes (sus propios logs)
  allow read: if request.auth != null && 
    (resource.data.user_id == request.auth.uid || 
     resource.data.awarded_by == request.auth.uid ||
     get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin');
}
```

---

## 📈 Índices Firestore Necesarios

```json
{
  "indexes": [
    {
      "collectionGroup": "class_sessions",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "course_id", "order": "ASCENDING" },
        { "fieldPath": "is_active", "order": "ASCENDING" },
        { "fieldPath": "session_date", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "class_sessions",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "docente_id", "order": "ASCENDING" },
        { "fieldPath": "session_date", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "attendance_records",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "user_id", "order": "ASCENDING" },
        { "fieldPath": "course_id", "order": "ASCENDING" },
        { "fieldPath": "marked_at", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "attendance_records",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "session_id", "order": "ASCENDING" },
        { "fieldPath": "marked_at", "order": "ASCENDING" }
      ]
    },
    {
      "collectionGroup": "soft_skills_xp",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "user_id", "order": "ASCENDING" },
        { "fieldPath": "course_id", "order": "ASCENDING" },
        { "fieldPath": "skill_type", "order": "ASCENDING" }
      ]
    },
    {
      "collectionGroup": "soft_skills_xp",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "course_id", "order": "ASCENDING" },
        { "fieldPath": "skill_type", "order": "ASCENDING" },
        { "fieldPath": "total_xp", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "soft_skills_log",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "user_id", "order": "ASCENDING" },
        { "fieldPath": "created_at", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "soft_skills_log",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "course_id", "order": "ASCENDING" },
        { "fieldPath": "skill_type", "order": "ASCENDING" },
        { "fieldPath": "created_at", "order": "DESCENDING" }
      ]
    }
  ]
}
```

---

## 🎯 Ventajas de esta Arquitectura

### ✅ Sistema Híbrido (Automático + Manual)
- **Puntualidad**: Totalmente automático, sin intervención del docente
- **Resiliencia/Innovación**: Control total del docente sobre los reconocimientos
- **Flexibilidad**: Cada soft skill tiene su propio flujo optimizado

### ✅ Seguridad y Anti-Fraude
- **QR único por sesión**: No reutilizable entre clases
- **Expiración temporal**: QR válido solo durante la sesión
- **Geolocalización opcional**: Verificar que están en el aula (futuro)
- **Registro inmutable**: No se puede modificar asistencia después
- **Validación de duplicados**: No puede marcar dos veces la misma sesión

### ✅ Trazabilidad Completa
- **Asistencia**: Fecha, hora exacta, minutos de retraso
- **Otorgamientos manuales**: Quién, cuándo, por qué
- **Historial**: Completo para análisis y reportes
- **Estadísticas automáticas**: Tasas de puntualidad, promedios, etc.

### ✅ UX Optimizada
- **Docentes**: Gestión sencilla de sesiones, QR automático
- **Estudiantes**: Escaneo rápido, feedback inmediato
- **Independencia**: No afecta el sistema de ranking actual

### ✅ Escalabilidad
- Fácil agregar más soft skills
- Sistema de niveles configurable
- Soporte multi-curso
- Exportación de datos para análisis

---

## 📦 Dependencias Nuevas

### NPM Packages

```json
{
  "dependencies": {
    "qrcode": "^1.5.3",              // Generar QR en servidor
    "@zxing/library": "^0.20.0",     // Escanear QR en cliente
    "@zxing/browser": "^0.1.3",      // Browser API para scanner
    "nanoid": "^5.0.4"               // Generar tokens únicos
  },
  "devDependencies": {
    "@types/qrcode": "^1.5.5"
  }
}
```

### Instalación:

```bash
npm install qrcode @zxing/library @zxing/browser nanoid
npm install --save-dev @types/qrcode
```

---

## 🚀 Plan de Implementación Actualizado

### Fase 1: Backend - Sistema de Asistencia QR (4-5 horas)
1. ✅ Crear tipos TypeScript (class-session, attendance)
2. ✅ Crear servicio de sesiones de clase
3. ✅ Crear servicio de asistencia
4. ✅ Implementar generador de QR
5. ✅ Lógica de validación y cálculo de puntualidad
6. ✅ Configurar índices de Firestore
7. ✅ Actualizar reglas de seguridad
8. ✅ Testing de servicios

### Fase 2: Backend - Sistema de Soft Skills (2-3 horas)
1. ✅ Crear tipos TypeScript (soft-skill)
2. ✅ Crear servicio de soft skills
3. ✅ Lógica de niveles y progreso
4. ✅ Integración con sistema de asistencia
5. ✅ Testing de servicios

### Fase 3: Frontend Docente - Gestión de Sesiones (4-5 horas)
1. ✅ Página de lista de sesiones
2. ✅ Modal de crear sesión
3. ✅ Componente de mostrar QR
4. ✅ Vista detallada de sesión
5. ✅ Actualización en tiempo real de asistencias
6. ✅ Estadísticas y gráficas
7. ✅ Testing funcional

### Fase 4: Frontend Docente - Soft Skills Manual (2-3 horas)
1. ✅ Página de soft skills
2. ✅ Botones de otorgar XP
3. ✅ Modal de progreso detallado
4. ✅ Animaciones y feedback
5. ✅ Testing funcional

### Fase 5: Frontend Estudiante - Escaneo QR (3-4 horas)
1. ✅ Página de escanear QR
2. ✅ Integración con cámara
3. ✅ Componente de scanner
4. ✅ Feedback visual (puntual/tarde)
5. ✅ Manejo de errores (QR inválido, expirado, etc.)
6. ✅ Testing en diferentes dispositivos

### Fase 6: Frontend Estudiante - Dashboard (2-3 horas)
1. ✅ Card de soft skills en dashboard
2. ✅ Botón de marcar asistencia
3. ✅ Vista detallada de progreso
4. ✅ Historial de asistencias
5. ✅ Animaciones
6. ✅ Testing funcional

### Fase 7: Integración y Polish (2-3 horas)
1. ✅ Integrar rutas en el sistema
2. ✅ Actualizar menús
3. ✅ Notificaciones push (opcional)
4. ✅ Optimización de rendimiento
5. ✅ Testing de integración completo
6. ✅ Ajustes finales de UI/UX

### Fase 8: Testing y Documentación (1-2 horas)
1. ✅ Testing end-to-end
2. ✅ Documentación de usuario
3. ✅ Guía para docentes
4. ✅ Troubleshooting

**Tiempo Total Estimado**: 20-28 horas (3-4 días de trabajo)

---

## 🎨 Propuestas de Valor Agregado (Opcionales)

### 1. Gamificación Adicional
- **Títulos especiales**: Al alcanzar cierto nivel (ej: "Maestro de la Resiliencia")
- **Combinaciones**: Bonos si tienes 3 soft skills en nivel oro o superior

### 2. Reportes para Docentes
- **Comparativa del curso**: Ver qué soft skill es la más desarrollada
- **Estudiantes destacados**: Top 3 por cada soft skill
- **Evolución temporal**: Gráfica de cómo evoluciona el curso

### 3. Reconocimientos Públicos
- **Leaderboard de soft skills** (separado del ranking de XP)
- **"Estudiante del mes"** en cada soft skill
- **Certificados digitales** al alcanzar nivel diamante

### 4. Integración con Sistema Actual
- **Bonus XP**: Al alcanzar ciertos niveles de soft skills, otorgar XP bonus para el ranking
- **Desbloqueo de contenido**: Misiones especiales solo para niveles altos de soft skills

---

## 🤔 Decisiones Pendientes para Aprobar

### 1. ⏰ Puntualidad - APROBADO ✅

**DECISIÓN FINAL**:
- ✅ QR válido durante los primeros 5-10 minutos (docente define al crear sesión)
- ✅ SIN tolerancia adicional configurable
- ✅ Es binario: dentro del tiempo = +5 XP, fuera = 0 XP
- ✅ Simple y claro, sin excepciones

---

### 2. 🔒 Validación Anti-Fraude
**Opciones**:
- A) Solo validar QR y tiempo (básico)
- B) QR + tiempo + geolocalización (el estudiante debe estar cerca del aula)
- C) QR + tiempo + límite de intentos fallidos

**Recomendación**: **Opción A** para MVP, **Opción B** como mejora futura

---

### 3. ⏱️ Cooldown para Otorgamientos Manuales - APROBADO ✅

**DECISIÓN FINAL**:
- ✅ 30 segundos de cooldown por estudiante (evita doble click accidental)
- ✅ Aplica solo para el mismo tipo de XP
- ✅ Ejemplo: Si otorgas Innovación, esperas 30s para volver a dar Innovación al mismo estudiante
- ✅ Resiliencia e Innovación son independientes (puedes dar ambas sin esperar)

---

### 4. 📊 Integración con Sistema de Ranking
**Opciones**:
- A) Completamente separado (no afecta el ranking)
- B) Bonus menor: Los soft skills suman un pequeño % al XP total del ranking
- C) Sistema paralelo: Leaderboard propio de soft skills

**Recomendación**: **Opción A** (completamente separado) como solicitaste

---

### 5. 🕐 Duración del QR - APROBADO ✅

**DECISIÓN FINAL**:
- ✅ QR válido solo durante los primeros 5-10 minutos para puntualidad
- ✅ Después puede seguir funcionando PERO otorga 0 XP
- ✅ Registra asistencia sin importar cuándo escanee
- ✅ QR permanece activo hasta que el docente finalice la sesión manualmente

---

### 6. 📱 Estudiantes sin Smartphone
**Opciones**:
- A) Solo escaneo desde app móvil (obligatorio)
- B) El docente puede marcar asistencia manualmente desde su panel
- C) Código alfanumérico que pueden escribir en la web

**Recomendación**: **Opción B** (el docente puede marcar manualmente) - Inclusivo

---

### 7. 📊 Visibilidad de Estadísticas
**Opciones**:
- A) Cada estudiante solo ve sus propias estadísticas
- B) Los estudiantes pueden ver un ranking de soft skills del curso
- C) Todo es privado, solo el docente ve todo

**Recomendación**: **Opción A** (privado) - Evita competencia innecesaria

---

### 8. 🎨 Valores de XP - APROBADOS ✅

**YA DEFINIDOS POR EL CLIENTE**:
- ✅ Puntualidad: **+5 XP** puntual, **0 XP** tarde (binario)
- ✅ Innovación: **+15 XP** disruptivo, **+5 XP** estándar (docente elige)
- ✅ Resiliencia: **+25 XP** por reto (docente decide cuándo otorgar)

---

### 9. 📊 Sistema de Niveles - APROBADO ✅

**YA DEFINIDOS POR EL CLIENTE**:
- ✅ LEYENDA: ≥750 XP
- ✅ PROFESIONAL: 600-749 XP
- ✅ OPERATIVO: 450-599 XP
- ✅ SUPERVIVENCIA: 300-449 XP
- ✅ ENTROPÍA: <300 XP

---

### 10. 🎓 Vista del Estudiante - APROBADO ✅

**YA DEFINIDO POR EL CLIENTE**:
- ✅ Mostrar nivel actual y XP total
- ✅ Mostrar XP faltantes para el siguiente nivel
- ✅ **NO mostrar la nota final** (solo para docente/admin)
- ✅ Mostrar desglose de las 3 soft skills

---

### 9. 🔄 ¿Qué pasa si llega muy tarde?
**Opciones**:
- A) Puede marcar asistencia sin límite (0 XP pero registra presencia)
- B) El QR expira después de X tiempo y ya no puede marcar
- C) Puede marcar tarde pero cuenta como "ausente" con nota

**Recomendación**: **Opción A** - Registra asistencia para control, pero 0 XP

---

### 10. 📈 Reporte de Asistencia para Administración
**Opciones**:
- A) Solo el docente puede exportar reportes
- B) Admins pueden ver reportes de todos los cursos
- C) Sistema automático de reportes mensuales

**Recomendación**: **Opción B** - Admins tienen acceso completo

---

## 🔍 Consideraciones Técnicas Importantes

### 1. **Permisos de Cámara**
- La app necesitará solicitar permisos de cámara
- Debe funcionar en HTTPS (requisito del navegador)
- Fallback si no se otorgan permisos

### 2. **Sincronización de Tiempo**
- Usar `serverTimestamp()` de Firebase para evitar manipulación
- El cliente nunca determina si es "puntual", siempre el servidor

### 3. **Transacciones Atómicas**
- Marcar asistencia + otorgar XP + actualizar soft skill = 1 transacción
- Evita inconsistencias si algo falla

### 4. **Performance**
- Índices correctos para queries rápidas
- Caché de sesiones activas
- Lazy loading de historial de asistencias

### 5. **Offline Support** (Opcional - Futuro)
- Service workers para escaneo offline
- Sincronización cuando vuelva la conexión

---

## 💡 Features Adicionales (Opcionales - Futuro)

### 1. **Notificaciones Push**
- "🔔 La clase de React comenzó, marca tu asistencia"
- "✅ ¡Ganaste +5 XP de Puntualidad!"

### 2. **Estadísticas Avanzadas para Docentes**
- Gráficos de evolución de puntualidad
- Estudiantes en riesgo (baja asistencia)
- Comparativa entre cursos

### 3. **Gamificación Extra**
- Racha de puntualidad: "5 clases seguidas puntual = Bonus"
- Títulos especiales: "Nunca llegó tarde" = Badge especial
- Desafíos semanales

### 4. **Integración con Calendario**
- Sincronizar sesiones con Google Calendar
- Recordatorios automáticos

### 5. **Códigos Alfanuméricos**
- Para estudiantes sin smartphone
- Código corto de 6 dígitos mostrado junto al QR

---

## 📝 Flujo Completo del Sistema

### Escenario 1: Clase Normal con QR

```
1. DOCENTE:
   - Crea sesión de clase (Clase 5: Components)
   - Configura: Inicio 10:00 AM, Tolerancia 10 min
   - Sistema genera QR único
   
2. DOCENTE en clase:
   - Proyecta QR en pantalla / muestra desde su dispositivo
   - Ve en tiempo real quién marca asistencia
   
3. ESTUDIANTE puntual (llega 10:05 AM):
   - Abre app → "Marcar Asistencia"
   - Escanea QR
   - ✅ "¡Puntual! +5 XP"
   - Su badge de Puntualidad se actualiza
   
4. ESTUDIANTE tarde (llega 10:15 AM):
   - Abre app → "Marcar Asistencia"
   - Escanea QR
   - ⏰ "Llegaste 15 min tarde (0 XP)"
   - Se registra asistencia pero sin XP
   
5. DOCENTE durante clase:
   - Ve comportamiento destacado de Juan
   - Abre "Soft Skills" → Busca "Juan"
   - Click en "💪 +5 Resiliencia"
   - ✅ Juan recibe notificación
   
6. FIN DE CLASE:
   - Docente finaliza sesión
   - QR queda inactivo
   - Estadísticas guardadas
```

### Escenario 2: Estudiante sin Smartphone

```
1. ESTUDIANTE sin smartphone:
   - Le dice al docente que llegó
   
2. DOCENTE:
   - Abre "Detalle de Sesión"
   - Busca al estudiante
   - Click en "Marcar asistencia manualmente"
   - Sistema registra con la hora actual
   - Calcula si es puntual
```

---

## 📞 Resumen para Aprobación

### ✅ Lo que está CLARO:
1. **Puntualidad**: Sistema QR automático
2. **Resiliencia/Innovación**: Botones manuales del docente
3. **Separado del ranking**: No afecta el XP competitivo
4. **3 niveles de progreso**: Por cada soft skill

### ❓ Lo que NECESITO que apruebes:
1. Tolerancia configurable por sesión (10 min default)
2. Cooldown de 30 seg para otorgamientos manuales
3. QR expira 30 min después del inicio (configurable)
4. Docente puede marcar asistencia manualmente
5. Estadísticas privadas (cada estudiante solo ve las suyas)
6. Sistema binario: +5 XP puntual / 0 XP tarde
7. Puede marcar tarde sin límite (registra pero 0 XP)

### 🚀 Próximos Pasos ACTUALIZADOS:

#### ✅ YA APROBADO:
1. ✅ Sistema de niveles de maestría (ENTROPÍA → LEYENDA)
2. ✅ Valores de XP: Puntualidad (+5), Innovación (+5/+15), Resiliencia (+25)
3. ✅ XP es suma de las 3 soft skills
4. ✅ Estudiante NO ve nota, solo nivel y XP
5. ✅ Docente puede elegir estándar/disruptivo para innovación

#### ❓ PENDIENTE DE APROBAR:
1. Tolerancia configurable por sesión (5-10 min default)
2. Anti-fraude: QR + tiempo vs geolocalización
3. Cooldown de 30 seg para manual (evitar clicks accidentales)
4. Docente puede marcar asistencia manualmente (estudiantes sin smartphone)
5. Estadísticas privadas (cada estudiante solo ve las suyas)
6. Puede marcar tarde sin límite (registra pero 0 XP)

#### 🔜 ACCIÓN:
1. **Revisas** las 6 decisiones pendientes
2. **Confirmas** si hay algo que cambiar
3. **Das el OK final** para implementar
4. **Procedo** con la implementación completa (20-28 horas)

---

## 📊 RESUMEN DE CAMBIOS CLAVE (Sistema de Niveles de Maestría)

### 🎯 Valores de XP Actualizados

| Soft Skill | Tipo | Valores XP | Descripción |
|------------|------|------------|-------------|
| ⏰ **Puntualidad** | Automático (QR) | **+5 XP** puntual<br>**0 XP** tarde | QR válido primeros 5-10 min |
| 💡 **Innovación** | Manual (Docente) | **+15 XP** disruptivo<br>**+5 XP** estándar | Soluciones en misiones:<br>• Disruptiva = destacada<br>• Estándar = básica |
| 💪 **Resiliencia** | Manual (Docente) | **+25 XP** por reto | Retos Kairos completados:<br>• Superar dificultades<br>• Persistencia destacada |

### 🏆 Sistema de Niveles Global (Suma de las 3 Soft Skills)

```
LEYENDA       ≥750 XP   🏆  Socio Senior / Premios Élite
PROFESIONAL   600-749   💼  Consultor Junior / Empleable
OPERATIVO     450-599   ⚙️  Técnico Confiable / Cumplidor
SUPERVIVENCIA 300-449   🆘  Pasajero / Mentoría urgente
ENTROPÍA      <300      ⚠️  Sistema Fallido / Intervención
```

### 🎓 Interfaz del Docente - Botones Actualizados

```
Para cada estudiante:
┌─────────────────────────────────────────┐
│ Otorgar XP:                             │
│ [  💪 +25 Resiliencia  ]                │
│ [  💡 +5 Estándar  ] [  💡 +15 Disruptivo  ] │
└─────────────────────────────────────────┘
```

**Innovación tiene 2 botones**:
- `[💡 +5 Estándar]` → Solución básica que cumple
- `[💡 +15 Disruptivo]` → Solución destacada, creativa

**Resiliencia tiene 1 botón**:
- `[💪 +25 Resiliencia]` → Reto Kairos completado

### 📱 Dashboard del Estudiante

**Muestra**:
- ✅ Nivel de Maestría actual (ej: 💼 PROFESIONAL)
- ✅ XP total (suma de los 3 badges)
- ✅ XP faltantes para el siguiente nivel
- ✅ Barra de progreso visual
- ✅ Desglose por cada soft skill
- ✅ Descripción del perfil (sin nota numérica)

**NO muestra**:
- ❌ Nota final (50-100) → Solo para docente/admin

### 📈 Ejemplos de Progresión

**Estudiante A** (Nivel PROFESIONAL):
```
💪 Resiliencia:  250 XP (10 retos × 25 XP)
⏰ Puntualidad:  245 XP (49 clases × 5 XP)
💡 Innovación:   150 XP (8 × 15 + 6 × 5)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
TOTAL:           645 XP → 💼 PROFESIONAL
Falta:           105 XP para 🏆 LEYENDA
```

**Estudiante B** (Nivel ENTROPÍA - Necesita ayuda):
```
💪 Resiliencia:  50 XP (2 retos × 25 XP)
⏰ Puntualidad:  75 XP (15/35 clases - 43%)
💡 Innovación:   60 XP (12 soluciones)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
TOTAL:           185 XP → ⚠️ ENTROPÍA
Falta:           115 XP para 🆘 SUPERVIVENCIA
```

### 🔄 Flujo Completo

1. **Puntualidad** (Automático):
   - Estudiante escanea QR en primeros 5-10 min → +5 XP
   - Sistema registra y suma automáticamente

2. **Innovación** (Manual):
   - Docente revisa solución de la misión
   - Si es destacada → Click `[💡 +15 Disruptivo]`
   - Si es básica → Click `[💡 +5 Estándar]`

3. **Resiliencia** (Manual):
   - Estudiante completa reto Kairos
   - Docente valida el esfuerzo destacado
   - Click `[💪 +25 Resiliencia]`

4. **Cálculo del Nivel**:
   - Sistema suma los 3 XP automáticamente
   - Determina el nivel de maestría
   - Muestra progreso al siguiente nivel

### 🎨 Estadísticas Mejoradas

**Puntualidad**:
- Total de clases asistidas
- Clases puntuales vs tarde
- % de puntualidad
- Racha actual (clases seguidas puntual)

**Innovación**:
- Total de soluciones evaluadas
- # Soluciones disruptivas vs estándar
- Ratio de calidad (% disruptivas)
- Última evaluación

**Resiliencia**:
- Total de retos completados
- Promedio de XP por reto (siempre 25)
- Último reto completado

---

## ✅ DECISIONES FINALES APROBADAS

### 1. ⏰ Puntualidad (Automático con QR)
**APROBADO**:
- QR válido durante los primeros 5-10 minutos (docente define al crear sesión)
- **SIN tolerancia adicional ni configuración extra**
- Sistema binario simple:
  - Escaneas dentro del tiempo → +5 XP
  - Escaneas después → 0 XP (pero registra asistencia)
- Claro, directo y sin excepciones

### 2. 💡 Innovación (Manual - 2 niveles)
**APROBADO**:
- 2 botones: `[+5 Estándar]` y `[+15 Disruptivo]`
- Docente elige según la calidad de la solución
- **Comentarios OPCIONALES**: Puede agregar contexto pero no es obligatorio
- Se registra en historial para trazabilidad

### 3. 💪 Resiliencia (Manual - Criterio docente)
**APROBADO**:
- **25 XP fijos** por reconocimiento
- **100% criterio del docente** - es una puntuación directa y manual
- **NO vinculado a tareas/misiones específicas**
- El docente decide cuándo el estudiante mostró:
  - Persistencia ante dificultades
  - Superación de obstáculos técnicos
  - Esfuerzo notable y actitud positiva
  - No rendirse ante problemas complejos
  - Aprender de errores y mejorar
- **Comentarios OPCIONALES**: Puede documentar el motivo
- Es una opción de los 25 XP que está disponible, el docente la usa cuando lo considere apropiado

### 4. 📊 Niveles de Maestría (Global)
**APROBADO**:
- 5 niveles: ENTROPÍA → SUPERVIVENCIA → OPERATIVO → PROFESIONAL → LEYENDA
- XP total = suma de las 3 soft skills
- Rangos finales: <300, 300-449, 450-599, 600-749, ≥750
- Estudiante ve: nivel + XP acumulados (NO la nota numérica)
- Docente/admin ve: nivel + XP + nota calculada

### 5. 🎯 Vista del Estudiante
**APROBADO**:
- Dashboard muestra:
  - Nivel de maestría actual (icono + nombre)
  - XP total acumulado
  - XP faltantes para el siguiente nivel
  - Desglose de XP por soft skill (opcional en sección expandible)
- **NO muestra la nota final** (solo docentes/admins la ven)

---

## ✨ Conclusión

Este sistema de **Niveles de Maestría** combina:
- ✅ **Sistema automático** (puntualidad con QR - sin carga al docente)
- ✅ **Evaluación diferenciada** (estándar vs disruptivo en innovación)
- ✅ **Reconocimiento de esfuerzo** (resiliencia con 25 XP a criterio del docente)
- ✅ **Niveles globales** (suma de las 3 soft skills determina el perfil)
- ✅ **Feedback claro** (XP faltantes para el siguiente nivel)
- ✅ **Motivación** (desde ENTROPÍA hasta LEYENDA)
- ✅ **Trazabilidad completa** (historial de todo)
- ✅ **UX optimizada** (rápido para docentes y estudiantes)
- ✅ **Simplicidad** (sin configuraciones complicadas)
- ✅ **Flexibilidad** (comentarios opcionales, criterio docente)

**¡TODO APROBADO - LISTO PARA IMPLEMENTAR!** 🚀

**Tiempo estimado**: 20-28 horas (3-4 días de desarrollo)
**Fases**: 8 fases desde backend hasta testing final



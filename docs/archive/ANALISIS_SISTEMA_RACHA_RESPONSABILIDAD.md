# ANÁLISIS: Sistema de Racha + Insignia de Responsabilidad
**Fecha:** Mayo 2026  
**Contexto:** Propuesta de alumnos para aumentar uso diario de Kairos  
**Estado:** Análisis y planificación — NO implementado aún

---

## 1. DIAGNÓSTICO: ¿Por qué Kairos tiene poco uso?

La raíz del problema identificada por los alumnos: **Kairos no tiene un motivo para entrar todos los días.**

- El alumno entra cuando tiene una misión activa → completa tareas → cierra sesión → no vuelve hasta la próxima misión.
- No hay recompensa por consistencia diaria.
- El ciclo actual (como se describe en el PDF): `Misión nueva → Tarea → Revisión → Largo período sin actividad → CICLO MONÓTONO`.
- Para el docente también: `inicio → revisión → largo período hasta nueva tarea`.

**La solución:** Un sistema de racha crea el **hábito de abrir la app todos los días**, que es la base del engagement de plataformas masivas (Duolingo: 500M usuarios, retención diaria del 47%).

---

## 2. ANÁLISIS DE TENDENCIA: Sistemas de Racha en Plataformas Top

### 2.1 Duolingo (el referente)
| Característica | Descripción |
|---|---|
| Mecánica base | 1 lección/día = +1 día de racha |
| Freeze | Escudo que protege la racha por 1 día sin actividad |
| Milestones | 7, 30, 100, 365 días con celebraciones |
| Streak Society | Club para usuarios con >100 días |
| Leaderboard de racha | Compites con amigos por mayor racha |
| Notificaciones | "¡No rompas tu racha de 12 días!" |
| Super Streak | Bonus de XP por mantener racha |
| **Por qué funciona** | Pérdida de racha duele más que no ganar XP → principio de aversión a la pérdida |

### 2.2 GitHub (contribución visual)
- **Heatmap de actividad**: grilla verde que muestra días activos → efecto de colección y orgullo visual.
- La grilla vacía se siente como "vergüenza pública" → los dev hacen commits pequeños para mantenerla verde.
- **Aplicable a Kairos:** mostrar historial de racha como semáforo semanal.

### 2.3 Snapchat
- Racha bilateral (ambos deben actuar cada 24h) → **en Kairos podría ser: alumno completa + docente revisa**.
- El emoji de fuego con número genera identidad visual y "valor emocional" de la cifra.

### 2.4 Headspace / Calm (apps de meditación)
- **"Just 3 minutes today"** — umbral mínimo muy bajo para no romper racha.
- Aplicable: que completar UNA tarea de una misión ya cuente como día activo.

### 2.5 Strava / Habitica / Bereal
- Strava: streak de semanas activas, no días (menos presión, más sostenible).
- Habitica: convierte hábitos en RPG → personaje se degrada si no completas tareas.
- Bereal: ventana de tiempo aleatoria → genera urgencia y apertura diaria.

### 2.6 Chess.com / LeetCode
- Puzzle diario obligatorio → el usuario TIENE que entrar para no perder la racha del puzzle.
- **Aplicable a Kairos:** "Ejercicio del día" o "Misión Flash" de bajo esfuerzo.

---

## 3. PROPUESTA: SISTEMA DE RACHA KAIROS

### 3.1 Filosofía de diseño
> **"Cada día que Kairos está presente en tu vida académica es un día que te hace mejor profesional."**

La racha no debe sentirse como una obligación punitiva, sino como un reflejo de tu constancia. El diseño usa **tres palancas psicológicas**:
1. **Aversión a la pérdida**: no quiero perder mis 14 días de racha.
2. **Identidad**: soy un estudiante de racha larga → orgullo.
3. **Recompensa variable**: bonus de XP que crece con la racha.

---

### 3.2 Los 4 Triggers de Racha (actividades que dan +1 día)

Para que un día cuente como "activo" en la racha, el alumno necesita completar **al menos UNO** de los siguientes:

| # | Trigger | Fuente | Categoría |
|---|---|---|---|
| 1 | **Asistencia puntual a clase** (QR dentro del deadline) | `attendance.service` → `punctuality_deadline` | Puntualidad |
| 2 | **Entrega de misión a tiempo** (task completada antes de `end_time`) | `progress.service` → `completed_at` vs `mission.end_time` | Responsabilidad |
| 3 | **Login diario** (abrir la app y navegar al dashboard) | Nuevo trigger en `AuthContext` / `Dashboard` | Presencia |
| 4 | **Tarea aprobada** (docente aprueba entrega pendiente) | `progress` con `approval_status: 'approved'` | Responsabilidad |

> **Regla:** Solo se puede sumar 1 día por día calendario (00:00 - 23:59). Si el alumno hace las 4 actividades en el mismo día, sigue siendo +1 día de racha.

---

### 3.3 Insignia de Responsabilidad

Paralela a la Insignia de Puntualidad ya existente, con la misma estructura técnica en `soft_skills_xp`.

**Triggers específicos de Responsabilidad:**
- Completar una tarea ANTES del `end_time` de la misión = **+5 XP Responsabilidad**
- Si la misión requiere aprobación (`requires_approval: true`):
  - Enviar antes del deadline = +2 XP inmediatos
  - Aprobación del docente = +3 XP adicionales (total 5)
- Completar TODAS las tareas de una misión antes del deadline = **+10 XP (bonus)**

**Penalización (NO se resetea XP, solo la racha):**
- Tarea completada DESPUÉS del `end_time` → no suma a racha, no suma XP de Responsabilidad.

**Metadata del registro en `soft_skills_xp`:**
```typescript
// Para 'responsabilidad' (nuevo BadgeType)
metadata: {
  total_missions_attempted: number;
  on_time_count: number;
  late_count: number;
  responsibility_rate: number;     // % entregas a tiempo
  current_streak: number;          // días consecutivos con al menos 1 entrega a tiempo
  longest_streak: number;          // racha histórica máxima
  last_activity_date: string;      // YYYY-MM-DD para control de consecutividad
  streak_freeze_used: number;      // cuántos freezes ha usado
  streak_freeze_available: number; // freezes disponibles
}
```

---

### 3.4 Racha Global Unificada ("Racha Kairos")

**Separada de la insignia de Responsabilidad**, la racha global combina todas las actividades:

```
Racha Kairos = días consecutivos con al menos 1 trigger activo (QR / entrega / login)
```

**Almacenamiento:** En el documento del usuario en la colección `users`:
```typescript
// Nuevo campo en User
streak_data: {
  current_streak: number;
  longest_streak: number;
  last_active_date: string;       // "2026-05-14"
  streak_freeze_available: number;
  freeze_used_dates: string[];    // fechas donde se usó freeze
  milestones_reached: number[];   // [7, 30, 100] días alcanzados
}
```

---

### 3.5 Milestones y Recompensas de Racha

| Días | Recompensa | Tipo |
|---|---|---|
| 3 días | Badge "Inicio de racha" + 10 XP ranking | Pequeño celebración |
| 7 días | +3% bonus XP en TODAS las misiones | Multiplicador |
| 14 días | Insignia "Quincenal" + 25 XP ranking | Badge visual |
| 21 días | Título visible "Consistente" en perfil | Identidad |
| 30 días | +5% bonus XP + Insignia de Responsabilidad DESBLOQUEADA | Meta principal |
| 60 días | +7% bonus XP + badge "Incansable" | Elite |
| 100 días | +10% bonus XP + badge "Leyenda" + mención en ranking | Hall of Fame |

> **Nota:** El bonus de XP es multiplicador sobre las misiones completadas en ese período, no sobre el XP de responsabilidad.

---

### 3.6 Streak Freeze (Escudo de Racha)

**Mecánica:** El alumno puede "congelar" la racha por 1 día sin romperla.

- **Cómo se gana un freeze:**
  - 7 días consecutivos de racha → 1 freeze acumulado
  - 30 días → +1 freeze adicional (hasta máximo 3)
- **Cómo se usa:**
  - El alumno ve que no va a poder completar ningún trigger ese día
  - En el dashboard aparece "Usar Escudo de Racha" (solo si tiene disponibles)
  - O se activa automáticamente si el sistema detecta que perdió la racha pero tenía un freeze disponible
- **Regla:** Máximo 2 freezes seguidos (no puede congelar por 2 días seguidos)

---

### 3.7 "Fase Diaria" — El Motor de Engagement

Para garantizar un trigger de bajo esfuerzo disponible cada día (independientemente de si hay misiones o clases):

**Propuesta: "Fase Diaria"** (como se ve en el mockup del dashboard)

- 1-3 micro-tareas opcionales que el docente puede configurar por etapa/semana
- Pueden ser: revisar material, responder una pregunta flash, revisar notas de clase
- Completa la fase diaria = +1 día de racha + pequeño XP
- Si no hay fase diaria configurada: el login solo (visitar dashboard) cuenta como trigger de baja prioridad

> **¿Esto ya existe?** El mockup muestra "Comenzar Fase Diaria" pero no está implementado aún. Se puede construir sobre el sistema de misiones existente con un flag `is_daily_phase: true`.

---

## 4. ANÁLISIS UI/UX DEL SISTEMA DE RACHA

### 4.1 Anatomía del Widget de Racha (Dashboard)

Basado en el mockup compartido, el widget de "Insignia de Responsabilidad" debería tener:

```
┌─────────────────────────────────────────────────────────┐
│  🏆 Insignia de Responsabilidad          [Icono badge]  │
│  Completa entregas a tiempo. ¡Cada misión cuenta!       │
│                                                          │
│  🔥 Racha Actual    ⊙ Progreso      ⚡ XP Hoy           │
│     14               67%              +10                │
│  días consecutivos  insignia          ganados            │
│                                                          │
│  [  Completar Misión Activa  →  ]                        │
└─────────────────────────────────────────────────────────┘
```

**Especificaciones de diseño:**
- **Gradiente:** naranja-rosa-rojo (urgencia y calidez) → refuerza sensación de "fuego"
- **Icono de racha:** llama de fuego (🔥) mejor que trofeo para comunicar "streak"
- **Micro-copy:** "Completa entregas a tiempo. ¡Cada misión cuenta!" → foco en acción
- **CTA dinámico:** si hay misión activa → "Ir a [Nombre Misión]", si no → "Ver misiones"
- **Color del número de racha:** crece en intensidad con los días (gris 1-2, amarillo 3-6, naranja 7-13, rojo 14+, morado 30+)

### 4.2 Heatmap Semanal de Racha

Debajo del widget principal, mostrar los últimos 7 días:

```
Lun  Mar  Mié  Jue  Vie  Sáb  Dom
 ✅   ✅   ✅   ✅   ✅   ⭕   ✅
```

- ✅ verde = trigger completado
- 🛡️ azul = freeze usado
- ⭕ gris = sin actividad (racha rota)
- 🔒 = día futuro

**Extensión:** mostrar últimas 4 semanas como mini GitHub heatmap.

### 4.3 Animaciones y Celebraciones

| Evento | Animación | Duración |
|---|---|---|
| +1 día racha | Pequeña llama que crece | 1.5s |
| Milestone 7 días | Confetti + sonido opcional | 3s |
| Milestone 30 días | Pantalla completa de celebración + badge desbloqueado | 5s |
| Racha rota | Llama que se apaga + mensaje empático | 2s |
| Freeze activado | Escudo azul + "¡Racha protegida!" | 2s |

**Mensaje cuando se rompe la racha (tono empático, no punitivo):**
> "Tu racha de 12 días terminó 💪 Pero tu progreso no se pierde — ¡empieza una nueva racha hoy!"

### 4.4 Notificaciones Push / In-App

| Tipo | Horario | Mensaje |
|---|---|---|
| Recordatorio de racha | 2h antes de las 23:59 | "¡Tienes hasta medianoche para mantener tu racha de 8 días!" |
| Misión con deadline próximo | 24h y 2h antes del `end_time` | "La misión [título] vence en 2 horas. ¡Entrega a tiempo para la racha!" |
| Celebración de milestone | Inmediato | "🔥 ¡7 días de racha! Desbloqueaste +3% de bonus XP" |
| Racha en riesgo | Si no hay actividad a las 20:00 | "Tu racha de 5 días está en riesgo. Completa algo hoy." |

> **Implementación técnica:** Firebase Cloud Messaging (FCM) o in-app notifications via `NotificationPanel.tsx` ya existente.

### 4.5 Perfil del Estudiante — Sección Racha

Agregar a la página de Perfil:
- Racha actual con número grande y llama animada
- Historial mensual (heatmap 90 días)
- Racha más larga alcanzada ("Récord personal: 23 días")
- Comparación con el promedio del curso

### 4.6 Ranking con Dimensión de Racha

Agregar columna opcional al Ranking:
```
# | Nombre      | XP Total | Racha | Nivel Responsabilidad
1 | Ana García  | 2,450    | 🔥 34  | Maestro
2 | Luis Pérez  | 2,100    | 🔥 12  | Avanzado
3 | Tú          | 1,890    | 🔥 7   | Intermedio
```

---

## 5. INTEGRACIÓN CON EL SISTEMA EXISTENTE

### 5.1 Relación con Insignia de Puntualidad

| | Puntualidad (existente) | Responsabilidad (nueva) |
|---|---|---|
| Trigger | QR scan antes del deadline | Misión completada antes de `end_time` |
| XP por evento | 5 XP | 5 XP (10 XP si completa toda la misión) |
| Racha interna | `current_streak` de sesiones puntuales | `current_streak` de días con entrega a tiempo |
| Afecta ranking | No | No |
| Fuente automática | Sí (sistema QR) | Sí (al completar task / aprobar docente) |
| Badge separado | `puntualidad` en `soft_skills_xp` | `responsabilidad` en `soft_skills_xp` |

### 5.2 Racha Unificada vs Rachas Separadas

**Recomendación: SISTEMA HÍBRIDO**

1. **Racha Kairos** (en `users.streak_data`) → racha global de uso de la plataforma, alimentada por cualquier trigger.
2. **Racha de Responsabilidad** (en `soft_skills_xp` tipo `responsabilidad`) → racha específica de entregas a tiempo.
3. **Racha de Puntualidad** (ya existe en `soft_skills_xp` tipo `puntualidad`) → racha de asistencia puntual.

El Dashboard muestra la **Racha Kairos** (más motivadora, más fácil de mantener) como número principal. Las rachas específicas son detalles en SoftSkillsDashboard.

### 5.3 Cómo se detecta "entrega a tiempo"

```typescript
// En progress.service.ts — al llamar completeTask() o completeTaskWithApproval()
const mission = await missionService.getById(missionId);
const completedAt = Timestamp.now();
const isOnTime = completedAt.toMillis() <= mission.end_time.toMillis();

if (isOnTime) {
  // 1. Otorgar XP de responsabilidad
  await SoftSkillService.updateResponsabilidadXP(
    userId, courseId, worldId, missionId, true
  );
  // 2. Actualizar racha global Kairos
  await StreakService.registerActivity(userId, 'mission_delivery', completedAt.toDate());
}
```

### 5.4 Cómo se detecta "login diario"

```typescript
// En Dashboard.tsx — useEffect al montar el componente
useEffect(() => {
  if (currentUser) {
    StreakService.registerActivity(currentUser.uid, 'daily_login', new Date());
  }
}, [currentUser]);
```

---

## 6. NUEVAS SUGERENCIAS ADICIONALES

### 6.1 Streak de "Sindicato" (Racha Grupal)
- Si TODOS los miembros de un sindicato mantienen su racha por 7 días → el sindicato gana bonus XP
- Genera presión social positiva: "No rompas la racha de nuestro sindicato"
- El sindicato con mayor racha grupal aparece destacado en el ranking

### 6.2 "Desafío Semanal de Racha"
- Cada semana el docente puede activar un "Desafío de Racha": 5 días seguidos de entrega a tiempo
- Los que lo completan ganan un badge temporal y XP extra
- Crea urgencia semanal en lugar de solo milestones lejanos

### 6.3 "Racha de Revisión" para Docentes
- El docente también tiene racha: días consecutivos en que revisa/aprueba entregas
- +XP para el sindicato de sus mejores alumnos si el docente mantiene racha de revisión rápida
- Incentiva que el docente no deje acumularse las aprobaciones

### 6.4 "Notificación de Solidaridad de Racha"
- Si un compañero de sindicato está a punto de romper su racha → notificación a los otros miembros
- "Ana está a 2 horas de romper su racha de 15 días. ¡Anímala!"
- Genera uso social y colaboración

### 6.5 Racha Mínima para Desbloquear Contenido
- Ciertas misiones "secretas" (`is_secret: true`) solo se desbloquean si tienes racha de X días
- Crea curiosidad y recompensa a los más constantes

### 6.6 "Modo Exámenes" (Pausa de Racha)
- El docente puede activar un período de pausa donde la racha no se pierde aunque no haya actividad
- Para períodos de exámenes finales donde Kairos no tiene misiones activas

### 6.7 Integración con Asistencia QR en la Racha Global
- Si el alumno asiste puntualmente a clase (QR) → ese día se marca como activo en la Racha Kairos
- Es decir: asistir a clase es equivalente a "login" para efectos de racha
- Esto premia la presencia física también

---

## 7. PLAN DE IMPLEMENTACIÓN (por fases)

### FASE A — Fundamentos (1-2 semanas)
1. Agregar `responsabilidad` a `BadgeType` en `soft-skill.types.ts`
2. Agregar `getDefaultMetadata` para `responsabilidad` con `current_streak`, `longest_streak`, `last_activity_date`
3. Crear `updateResponsabilidadXP()` en `soft-skill.service.ts` (análogo a `updatePuntualidadXP`)
4. Conectar con `progress.service.completeTask()` y `completeTaskWithApproval()` → detectar si es a tiempo
5. Agregar `responsabilidad` en `BADGES_CONFIG` de `insignia.service.ts`

### FASE B — Racha Global Kairos (1-2 semanas)
1. Crear `StreakService` nuevo con:
   - `registerActivity(userId, activityType, date)`
   - `getCurrentStreak(userId)`
   - `checkAndApplyFreeze(userId)`
2. Agregar `streak_data` al tipo `User`
3. Migrar script para usuarios existentes

### FASE C — UI Dashboard (1 semana)
1. Crear widget `StreakCard` para Dashboard.tsx
2. Mini heatmap semanal (7 días)
3. Animación de llama con Framer Motion o CSS puro
4. CTA dinámico hacia misión activa

### FASE D — Milestones y Recompensas (1 semana)
1. Función `checkMilestones(streak)` que evalúa y otorga badges al alcanzar 7, 30, 100 días
2. Celebración in-app al alcanzar milestone
3. Multiplicador de XP en misiones según nivel de racha

### FASE E — Features Avanzados (opcional)
1. Streak Freeze UI
2. Racha de Sindicato
3. Notificaciones push (FCM)
4. Heatmap 90 días en Perfil

---

## 8. ESQUEMA TÉCNICO FIRESTORE

### Nueva colección: `user_streaks`
```
user_streaks/{userId}
├── current_streak: 14
├── longest_streak: 23
├── last_active_date: "2026-05-14"
├── streak_freeze_available: 2
├── freeze_used_dates: ["2026-05-10"]
├── milestones_reached: [7]
├── activity_log: [  // últimos 30 días
│     { date: "2026-05-14", triggers: ["qr_attendance", "mission_delivery"] }
│     { date: "2026-05-13", triggers: ["daily_login"] }
│   ]
├── updated_at: Timestamp
```

### Campo en `soft_skills_xp` para Responsabilidad
```
soft_skills_xp/{docId}
├── student_id: "uid123"
├── course_id: "course456"
├── world_id: "world789"
├── skill_type: "responsabilidad"
├── total_xp: 45
├── metadata:
│   ├── total_missions_attempted: 9
│   ├── on_time_count: 7
│   ├── late_count: 2
│   ├── responsibility_rate: 78
│   ├── current_streak: 5
│   ├── longest_streak: 8
│   ├── last_activity_date: "2026-05-14"
│   ├── streak_freeze_available: 1
│   └── streak_freeze_used: 0
```

---

## 9. MÉTRICAS DE ÉXITO

Una vez implementado, medir:

| Métrica | Baseline actual | Meta 30 días |
|---|---|---|
| DAU (usuarios activos diarios) | Bajo (estimado <20%) | +50% |
| Retención 7 días | - | 60% |
| Retención 30 días | - | 35% |
| Promedio de misiones completadas a tiempo | - | +25% |
| Racha promedio del curso | 0 | 5+ días |
| % usuarios con racha >7 días | 0% | 30% |

---

## 10. RIESGOS Y MITIGACIONES

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Alumnos en exámenes/vacaciones pierden racha involuntariamente | Alto | Modo Pausa activado por docente |
| Alumnos "hacen login vacío" solo para no perder racha | Medio | Login solo cuenta si navegan al menos 30 segundos |
| Racha se siente punitiva y desmotiva a quienes la perdieron | Alto | Mensajes empáticos + "recuperación de racha" tras 3 días seguidos |
| Complejidad técnica de la racha global | Medio | Implementar por fases, comenzar solo con `responsabilidad` |
| Docentes que no publican misiones seguidas → no hay triggers | Alto | Login diario siempre es trigger de respaldo |

---

## RESUMEN EJECUTIVO

**El sistema de racha de Kairos debe:**
1. Tener **umbral bajo** para mantener (un solo trigger diario basta)
2. Ser **visualmente prominente** en el dashboard (widget con llama, número grande)
3. **No punir sino motivar** (mensajes empáticos, freeze, milestone celebration)
4. Conectar las tres dimensiones de uso: asistencia (QR) + entregas (misiones) + presencia (login)
5. La **Insignia de Responsabilidad** es el corazón de la racha de misiones, paralela a Puntualidad

**Prioridad de implementación:** 
`Responsabilidad XP` → `Racha Kairos UI widget` → `Milestones` → `Freeze` → `Features avanzados`

El objetivo final: que abrir Kairos se convierta en parte del ritual diario del estudiante, como revisar WhatsApp o Instagram — no por obligación, sino porque hay algo que cuidar (la racha) y algo que ganar (los bonos).

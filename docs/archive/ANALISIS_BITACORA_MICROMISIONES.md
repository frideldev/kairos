# ANÁLISIS COMPLETO: Bitácora del Héroe — Sistema de Micro-Misiones Diarias
**Fecha:** Mayo 2026  
**Propuesta:** Alumnos y equipo Kairos  
**Estado:** Análisis y planificación — pre-implementación  
**Relacionado con:** ANALISIS_SISTEMA_RACHA_RESPONSABILIDAD.md

---

## 0. PROPUESTA DE NOMBRE

El nombre es lo primero porque define la identidad del feature. Estas son las opciones candidatas:

| Nombre | Razonamiento | Tono |
|---|---|---|
| **🏆 Bitácora del Héroe** | *Bitácora* = cuaderno de navegación, diario de viaje. Los capitanes registran su progreso cada día. *Héroe* ya es parte del lenguaje de Kairos (misiones, mundos, sindicatos). | Épico, aventura |
| **El Pulso Diario** | Moderno, minimalista. El "pulso" = señal de vida, de que el estudiante sigue activo. | Moderno, salud |
| **Diario Kairos** | Simple, directo, on-brand. | Neutro |
| **Crónica del Líder** | Enfoca liderazgo, conecta con los valores del curso. | Liderazgo |
| **Mi Legado Diario** | Poético, orientado a largo plazo. | Motivacional |

### Recomendación: **"Bitácora del Héroe"**

**Por qué es la mejor opción:**
1. **Narrativa coherente**: Kairos ya usa "Mundos", "Misiones", "Sindicatos" — *Bitácora del Héroe* encaja perfectamente en ese universo gamificado.
2. **Metáfora poderosa**: el estudiante escribe su propia historia de crecimiento, día a día.
3. **Único y memorable**: no hay otra plataforma LMS que use este nombre.
4. **Accionable**: "escribe tu bitácora hoy" es una CTA natural.
5. **Cultura latina**: la palabra "bitácora" resuena, no es un anglicismo.

**Alternativa secundaria:** "El Pulso" — para versiones más minimalistas del diseño.

---

## 1. CONCEPTO CENTRAL

### ¿Qué es la Bitácora del Héroe?

> Una colección de **micro-misiones diarias** vinculadas a los **valores del curso**, creadas por el docente por etapas, que el estudiante debe completar cada día para mantener su **racha activa** y ganar XP de **Responsabilidad**.

**Analogía directa:** Duolingo tiene lecciones de idioma de 5 minutos. La Bitácora tiene ejercicios de valores de 5-10 minutos, definidos por el docente según el contexto pedagógico de cada etapa.

### Qué NO es:
- NO es una misión grande (esas ya existen).
- NO es solo un checkbox de "marcar hecho" (tiene contenido real).
- NO reemplaza las misiones regulares (son complementarias).
- NO depende del login como trigger (la micro-misión es el trigger).

---

## 2. ANÁLISIS DE LÓGICA DEL SISTEMA

### 2.1 Los Triggers de la Racha (revisado)

Eliminando el "login diario" como trigger (como indica el usuario), el sistema queda así:

| Trigger | Cuándo aplica | Resultado |
|---|---|---|
| ✅ Micro-misión completada | Todos los días | Base de la racha |
| ✅ QR puntual | Solo días con clase programada | Bonus XP + contribuye a racha |
| ✅ Entrega de misión a tiempo | Cuando hay misión activa con deadline | Bonus XP |

### 2.2 La Regla Fundamental de la Racha

**Interpretación del escenario Día 4 del usuario:**

```
Regla: La racha se mantiene si:
  a) Completaste la micro-misión del día
     Y
  b) Si había clase programada ese día → también debes haber escaneado el QR
```

**Tablas de verdad por tipo de día:**

| Tipo de día | Micro-misión | QR puntual | ¿Racha? |
|---|---|---|---|
| Día sin clase | ✅ Hecha | N/A (no hay clase) | ✅ SÍ |
| Día sin clase | ❌ No hecha | N/A | ❌ NO |
| Día CON clase | ✅ Hecha | ✅ Puntual | ✅ SÍ (bonus XP QR también) |
| Día CON clase | ✅ Hecha | ❌ No asistió | ❌ NO (racha rota) |
| Día CON clase | ❌ No hecha | ✅ Puntual | ❌ NO (micro-misión es obligatoria) |
| Día CON clase | ❌ No hecha | ❌ No asistió | ❌ NO |

**Esto reproduce exactamente el escenario del usuario:**
- Día 1 (sin clase): micro-misión ✅ → racha ✅
- Día 2 (CON clase): micro-misión ✅ + QR ✅ → racha ✅
- Día 3 (sin clase): misión a tiempo + micro-misión ✅ → racha ✅
- Día 4 (CON clase): NO QR ❌ + micro-misión ✅ → **racha ❌** ← aquí entra el escudo

### 2.3 El Escudo de Racha (Streak Shield)

> **Mecánica:** 100 XP de ranking → 48 horas de protección de racha

**Especificaciones:**

| Propiedad | Valor |
|---|---|
| Costo | 100 XP (del pool de ranking, `xp_total`) |
| Duración | 48 horas desde activación |
| Protege de | Día sin micro-misión, día con clase perdida |
| Uso máximo | 1 activo a la vez |
| Acumulación | Hasta 3 escudos comprados por adelantado |
| Activación | Manual (antes de perder racha) o automático opcional |

**Flujo del escudo:**
```
[Estudiante compra escudo] → se descuentan 100 XP de xp_total
    ↓
[Día siguiente: pierde el trigger de racha]
    ↓
[Si tiene escudo activo] → racha protegida, escudo consumido
[Si NO tiene escudo] → racha se rompe
```

**Restricciones importantes:**
- NO se puede comprar escudo si la racha ya se rompió (debe activarse antes).
- NO funciona 2 días seguidos (máximo 1 día de gracia por escudo).
- El costo de 100 XP es una cantidad significativa pero no prohibitiva (incentiva mantener XP alto).

### 2.4 ¿Qué pasa si no hay micro-misión para ese día?

Escenario: el docente no ha creado micro-misiones para la fecha actual.

**Regla:** Si no hay micro-misión publicada para el día → el QR puntual por sí solo mantiene la racha.  
Si no hay ni micro-misión ni clase → el día se marca como "día neutral" (no suma ni resta racha).

> Esto protege contra el caso en que el docente tarde en configurar la Bitácora.

---

## 3. ANÁLISIS DE CONTENIDO: ¿Qué es una Micro-Misión?

### 3.1 Estructura de una micro-misión

Una micro-misión debe ser completable en **5-15 minutos** y estar ligada a un **valor del curso**. Ejemplos de tipos:

| Tipo | Descripción | Ejemplo |
|---|---|---|
| **Reflexión** | El estudiante escribe una respuesta corta sobre un valor | "Describe una situación donde aplicaste la responsabilidad esta semana" |
| **Observación** | Registrar algo del mundo real | "Fotografía o describe un ejemplo de innovación que viste hoy" |
| **Propósito** | Declaración de intención diaria | "¿Qué harás hoy para ser más puntual?" |
| **Autoevaluación** | Marcar nivel de cumplimiento | "¿Qué tan resiliente fuiste ayer? (1-5 ⭐)" |
| **Micro-reto** | Acción concreta y verificable | "Llega 10 minutos antes a tu próxima actividad" |
| **Lectura rápida** | Material de 3-5 minutos + pregunta | Párrafo + opción múltiple |

### 3.2 Valores del curso (a configurar por docente)

El sistema necesita un campo `course_values` que el docente define al crear/editar el curso:

```
Valores disponibles (predefinidos, el docente elige los relevantes):
- Responsabilidad      - Innovación          - Resiliencia
- Puntualidad          - Trabajo en equipo   - Liderazgo
- Proactividad         - Ética profesional   - Comunicación
- Pensamiento crítico  - Adaptabilidad       - Integridad
```

Cada micro-misión está **etiquetada con un valor** → esto permite:
1. Al docente: ver qué valores trabaja más/menos
2. Al estudiante: ver en qué valores está creciendo
3. Al sistema: conectar micro-misiones con insignias de soft skills

### 3.3 Sistema de creación por el docente

El docente crea **paquetes de micro-misiones por etapa** (no individualmente):

**Opción A — Creación en lote (bulk):**
- Docente define: etapa, rango de fechas, frecuencia (diaria/días hábiles)
- Sistema genera "slots" vacíos para cada día
- Docente llena el contenido de cada slot

**Opción B — Plantillas:**
- Kairos ofrece plantillas de micro-misiones por valor
- El docente importa una plantilla y la personaliza
- Reduce el trabajo del docente

**Opción C — Generador asistido (futuro):**
- Docente define el valor y el tema de la semana
- Sistema sugiere micro-misiones (con IA en el futuro)

**Recomendación: Opción A + B combinadas** para el MVP.

---

## 4. ANÁLISIS DE DATOS (FIRESTORE)

### 4.1 Nueva colección: `daily_missions`

```
daily_missions/{missionId}
├── course_id: "course123"
├── stage_id: "stage456"          // Etapa a la que pertenece
├── world_id: "world789"
├── created_by: "docente_uid"
├── title: "Reflexión del Día"
├── description: "Describe una situación donde..."
├── instructions: "Escribe 3-5 oraciones sobre..."
├── value_tag: "responsabilidad"   // Valor del curso relacionado
├── day_date: "2026-05-14"         // Fecha específica (YYYY-MM-DD)
│                                  // OR: day_number: 12 (día #12 de la etapa)
├── xp_reward: 5                   // XP de responsabilidad
├── type: "reflection"             // reflection|observation|purpose|self_eval|challenge|reading
├── options?: [...]                // Para tipo multiple-choice
├── is_active: true
├── created_at: Timestamp
├── updated_at: Timestamp
```

**Decisión de diseño — `day_date` vs `day_number`:**

| Enfoque | `day_date` fija | `day_number` relativo |
|---|---|---|
| **Ventaja** | Simple, no hay ambigüedad | Independiente de cuándo empieza la etapa |
| **Desventaja** | Debe actualizarse si cambia la fecha de la etapa | El sistema debe calcular la fecha real |
| **Mejor para** | Cursos con fechas fijas | Cursos reutilizables o que se inician en distintas fechas |

**Recomendación:** Usar `day_date` para el MVP (más simple), migrar a `day_number` si hay demanda de reutilización de plantillas.

### 4.2 Nueva colección: `daily_mission_completions`

```
daily_mission_completions/{completionId}
├── user_id: "student_uid"
├── daily_mission_id: "mission123"
├── course_id: "course123"
├── stage_id: "stage456"
├── world_id: "world789"
├── completed_at: Timestamp
├── response_text?: "Mi reflexión fue..."   // Para reflexiones
├── response_rating?: 4                     // Para autoevaluaciones
├── response_option?: "B"                   // Para multiple-choice
├── xp_earned: 5
├── contributed_to_streak: true             // ¿Este completion sumó a la racha?
├── created_at: Timestamp
```

**Índice Firestore necesario:**
```
daily_mission_completions: 
  [user_id ASC, course_id ASC, completed_at DESC]
  [user_id ASC, daily_mission_id ASC]
```

### 4.3 Campo nuevo en `users`: `streak_data`

```
users/{userId}
└── streak_data: {
      current_streak: 14,
      longest_streak: 23,
      last_streak_date: "2026-05-14",   // último día que sumó racha
      streak_shield_count: 2,           // escudos disponibles
      shield_active_until?: "2026-05-16T23:59:59", // si hay escudo activo
      shield_used_dates: ["2026-05-10"],
      milestones_reached: [7, 14],
      total_streak_days: 42,            // acumulado histórico
    }
```

> **Nota Firestore:** Guardar `streak_data` como subcampo del documento `users` (no una colección nueva) para evitar lecturas extra. Se actualiza con `updateDoc` usando notación de punto.

### 4.4 Extensión del tipo `Course`: valores

```
courses/{courseId}
└── course_values?: ["responsabilidad", "innovacion", "puntualidad", "liderazgo"]
    // Array de valores que el docente seleccionó para este curso
```

### 4.5 Impacto en `soft_skills_xp` — tipo `responsabilidad`

Cada completion de micro-misión que contribuye a la racha también suma XP al registro de `responsabilidad` del estudiante (en la colección `soft_skills_xp`):

```
Flujo:
completeDailyMission() 
  → daily_mission_completions (registro)
  → users/{userId}.streak_data (actualizar racha)
  → soft_skills_xp tipo 'responsabilidad' (sumar 5 XP)
  → users/{userId}.xp_total (NO se suma — Responsabilidad es soft skill)
```

### 4.6 Conteo de lecturas Firestore (eficiencia)

| Operación | Lecturas | Escrituras |
|---|---|---|
| Cargar dashboard (racha) | 0 (streak_data ya está en users doc) | 0 |
| Cargar micro-misión del día | 1 (query por course_id + day_date) | 0 |
| Verificar si ya completé hoy | 1 (query por user_id + daily_mission_id) | 0 |
| Completar micro-misión | 0 | 3 (completion + streak update + soft_skill XP) |
| Comprar escudo | 0 | 1 (users.streak_data.shield_count) |
| **Total por sesión típica** | **2** | **3** | 

---

## 5. ANÁLISIS UI/UX

### 5.1 Flujo completo del estudiante (Happy Path)

```
[Abre Kairos]
      ↓
[Dashboard — ve widget "Bitácora del Héroe"]
      ↓
      ┌─────────────────────────────────────────┐
      │  📖 Bitácora del Héroe        🔥 14 días│
      │  ─────────────────────────────────────  │
      │  Misión de hoy:                         │
      │  "Reflexión de Responsabilidad"          │
      │  Describe cómo priorizaste tus...       │
      │                                          │
      │  ⏱ Tiempo estimado: 5 min               │
      │  ⚡ Recompensa: +5 XP Responsabilidad   │
      │                                          │
      │  [  ✍ Abrir Misión de Hoy  →  ]         │
      └─────────────────────────────────────────┘
      ↓
[Abre la micro-misión]
      ↓
[Completa el ejercicio (texto/rating/opción)]
      ↓
[Presiona "Completar"]
      ↓
[Animación: llama crece + "¡Racha mantenida!" + "+5 XP"]
      ↓
[Vuelve al dashboard con racha actualizada]
```

### 5.2 Widget de Bitácora en Dashboard

**Dos estados:**

**Estado A — Pendiente (incompleta hoy):**
```
┌──────────────────────────────────────────────────────┐
│  📖 Bitácora del Héroe              🔥 Racha: 14 días │
│  ─────────────────────────────────────────────────── │
│                                                       │
│  📅 Hoy · Valor: Responsabilidad                     │
│  "¿Qué decisión tomaste hoy que refleja tu..."       │
│                                                       │
│  [  ✍ Completar Misión Diaria  →  ]   ← CTA naranja  │
│                                                       │
│  Lu  Ma  Mi  Ju  Vi  Sá  Do                          │
│  ✅  ✅  ✅  ✅  ✅  ⭕  ⬜                           │
└──────────────────────────────────────────────────────┘
```

**Estado B — Completada hoy:**
```
┌──────────────────────────────────────────────────────┐
│  📖 Bitácora del Héroe              🔥 Racha: 15 días │
│  ─────────────────────────────────────────────────── │
│                                                       │
│  ✅ Completado hoy · +5 XP ganados                   │
│  "¿Qué decisión tomaste hoy que refleja tu..."       │
│                                                       │
│  [  Ver mi Bitácora  →  ]   ← CTA verde/secundario   │
│                                                       │
│  Lu  Ma  Mi  Ju  Vi  Sá  Do                          │
│  ✅  ✅  ✅  ✅  ✅  ✅  ⬜                           │
└──────────────────────────────────────────────────────┘
```

**Especificaciones visuales:**
- Fondo: gradiente oscuro (azul marino → morado oscuro) — diferente al gradiente naranja de "Puntualidad" para distinguirlos
- Icono de racha: 🔥 llama (número en amarillo brillante)
- El número de racha cambia de color según magnitud: blanco 1-6, amarillo 7-13, naranja 14-29, rojo 30-99, morado 100+
- Mini heatmap de 7 días siempre visible (círculos pequeños: verde=completado, gris=perdido, blanco=futuro, azul=freeze activo)

### 5.3 Pantalla de la Micro-Misión (full screen)

```
┌──────────────────────────────────────────┐
│  ← Volver        📖 Bitácora del Héroe  │
│                                          │
│  🔥 Día 14 de racha                      │
│  ──────────────────────────────          │
│                                          │
│  Valor del día: RESPONSABILIDAD 🎯       │
│                                          │
│  "Reflexión del Día"                     │
│                                          │
│  Describe una situación de hoy donde     │
│  tomaste una decisión responsable,       │
│  aunque fuera difícil.                   │
│                                          │
│  ┌────────────────────────────────────┐  │
│  │                                    │  │
│  │  Escribe aquí tu reflexión...      │  │
│  │  (mínimo 50 palabras)              │  │
│  │                                    │  │
│  └────────────────────────────────────┘  │
│                                          │
│  Palabras: 0 / 50 mín.                  │
│                                          │
│  [      Completar y ganar +5 XP      ]  │
└──────────────────────────────────────────┘
```

**Para tipos específicos:**

*Tipo autoevaluación (rating):*
```
¿Qué tan resiliente fuiste hoy?
   ☆ ☆ ☆ ☆ ☆
   1  2  3  4  5
(Toca una estrella para calificar)
```

*Tipo opción múltiple:*
```
¿Qué demuestra mayor responsabilidad?
( ) A. Entregar tarde con calidad
( ) B. Entregar a tiempo aunque sea imperfecto  
( ) C. No entregar para no presentar algo malo
( ) D. Pedir extensión proactivamente
```

### 5.4 Compra del Escudo de Racha

**Integrado en el widget de Bitácora (sección inferior):**

```
┌──────────────────────────────────────┐
│  🛡 Escudo de Racha                  │
│                                      │
│  Protege tu racha por 48 horas       │
│  si fallas un día.                   │
│                                      │
│  Tienes: 0 escudos                   │
│  Tu XP disponible: 540               │
│                                      │
│  [ Comprar escudo  -100 XP  🛡 ]    │
│                                      │
│  ⚠ Solo se puede usar 1 escudo      │
│    por interrupción de racha         │
└──────────────────────────────────────┘
```

**Pantalla de confirmación (modal):**
```
¿Comprar Escudo de Racha?

Tu racha: 🔥 14 días
Costo: 100 XP (quedarás con 440 XP)

Un escudo protege tu racha por 48 horas
si no puedes completar la misión diaria
o si faltas a una clase programada.

[ Cancelar ]   [ ✅ Confirmar Compra ]
```

### 5.5 Historial de Bitácora (nueva página)

Agregar en el menú del estudiante: **"Mi Bitácora"** — una página completa que muestra:

1. **Heatmap de 90 días** (estilo GitHub contributions)
2. **Lista de entradas** (cronológica, como un diario real)
3. **Estadísticas:**
   - Racha actual y record personal
   - Valores más practicados (gráfica de donut)
   - Progreso por etapa
4. **Galería de milestones alcanzados**

### 5.6 Panel del Docente — Gestión de Micro-Misiones

Nueva sección en el panel docente, dentro de la gestión del curso:

```
┌─────────────────────────────────────────────────┐
│  📖 Bitácora del Héroe — Etapa 2: Proyectos     │
│                                                  │
│  [+ Crear micro-misión]  [📋 Usar plantilla]    │
│                                                  │
│  Mayo 2026                                       │
│  ┌────┬──────────────────┬──────────┬────────┐  │
│  │Día │ Título           │ Valor    │Estado  │  │
│  ├────┼──────────────────┼──────────┼────────┤  │
│  │ 14 │ Reflexión diaria │ Respons. │✅ Pub  │  │
│  │ 15 │ Micro-reto       │ Puntual. │✅ Pub  │  │
│  │ 16 │ Autoevaluación   │ Resiliec.│⏳ Bor  │  │
│  │ 17 │ (sin asignar)    │ —        │⬜ Vacío│  │
│  └────┴──────────────────┴──────────┴────────┘  │
│                                                  │
│  Cobertura de la etapa: 60% (18/30 días)        │
└─────────────────────────────────────────────────┘
```

**Formulario de creación:**
- Fecha / día
- Título de la micro-misión
- Descripción / pregunta / reto
- Tipo (reflexión, rating, opción múltiple, mini-reto)
- Valor del curso relacionado (dropdown de los valores del curso)
- XP recompensa (por defecto 5, ajustable 3-10)
- Instrucciones adicionales (opcional)

**Vista de completions (monitoreo):**
- Tabla: quién completó hoy, cuándo, respuesta resumida
- % de cumplimiento por día
- Alerta si < 50% del curso completó la misión

### 5.7 Notificaciones (in-app + push futuro)

| Notificación | Cuándo | Mensaje |
|---|---|---|
| Recordatorio diario | 18:00 si no completó | "📖 Tu bitácora de hoy espera. Mantén tu racha de 🔥8 días" |
| Racha en riesgo | 22:00 si sigue sin completar | "⚠ ¡Última hora! Tu racha de 8 días se rompe a medianoche" |
| Milestone alcanzado | Inmediato | "🏆 ¡7 días de racha! Desbloqueaste +3% bonus XP" |
| Racha rota | Al día siguiente | "Tu racha de 8 días terminó 💪 ¡Empieza una nueva hoy!" |
| Escudo activado | Automático | "🛡 Tu escudo de racha se activó. Racha protegida." |
| Nueva micro-misión publicada | Cuando el docente publica | "📖 El docente publicó las misiones de la semana" |

---

## 6. ANÁLISIS DE INTEGRACIÓN CON EL SISTEMA EXISTENTE

### 6.1 Mapa de integraciones

```
Bitácora del Héroe
     │
     ├─── stages (usa stage_id para agrupar micro-misiones)
     │
     ├─── courses (usa course_id, agrega course_values)
     │
     ├─── soft_skills_xp tipo 'responsabilidad'
     │         └── sumar XP por cada completion
     │
     ├─── users.streak_data
     │         └── actualizar racha en cada completion
     │
     ├─── attendance (QR puntual)
     │         └── también contribuye a la racha diaria
     │
     └─── missions / progress (entrega a tiempo)
               └── bonus XP, contribuye a racha
```

### 6.2 Flujo de cálculo de racha al final del día

```typescript
// Pseudocódigo — ejecutar al finalizar el día (00:01 del día siguiente)
// o al intentar actualizar la racha de un usuario

async function calculateDailyStreak(userId: string, date: string) {
  const today = date; // "2026-05-14"
  
  // 1. ¿Completó micro-misión?
  const dailyCompletion = await getDailyCompletion(userId, today);
  const didMicroMission = !!dailyCompletion;
  
  // 2. ¿Había clase hoy?
  const hasClassToday = await checkClassScheduled(userId, today);
  
  // 3. ¿Asistió puntual (QR)?
  const wasOnTime = hasClassToday 
    ? await checkPunctualAttendance(userId, today)
    : true; // No aplica si no hay clase
  
  // 4. ¿Tiene escudo activo?
  const hasShield = await checkActiveShield(userId, today);
  
  // 5. Calcular si la racha sigue
  const streakMaintained = (didMicroMission && wasOnTime) || hasShield;
  
  if (streakMaintained) {
    await incrementStreak(userId, today);
    if (hasShield && !wasOnTime) await consumeShield(userId);
  } else {
    await breakStreak(userId, today);
  }
}
```

### 6.3 Relación Micro-Misión ↔ Valores del Curso ↔ Insignias

```
course.course_values: ["responsabilidad", "innovacion", "puntualidad"]
        ↓
daily_mission.value_tag: "responsabilidad"
        ↓
completion → soft_skills_xp tipo 'responsabilidad' += 5 XP
        ↓
Si total_xp alcanza threshold → Insignia de Responsabilidad
```

Los valores del curso actúan como "puentes" entre el contenido pedagógico y el sistema de insignias.

---

## 7. ANÁLISIS DE EXPERIENCIA DEL DOCENTE

### 7.1 Carga de trabajo del docente

**Problema potencial:** Si el docente tiene que crear 30 micro-misiones por etapa manualmente, puede sentirlo como carga extra.

**Soluciones:**
1. **Banco de micro-misiones predefinidas** que el docente puede importar y personalizar (reduce tiempo de 30 min → 5 min por etapa).
2. **Creación masiva**: un formulario donde escribe 5 misiones a la vez.
3. **Repetición configurable**: "usar esta misión los lunes de toda la etapa".
4. **Misión genérica de respaldo**: si no hay micro-misión para una fecha, el sistema usa una genérica basada en el valor más reciente.

### 7.2 Visibilidad del docente

El docente puede ver:
- % de cumplimiento diario de la Bitácora (como semáforo)
- Quién no ha completado en los últimos 3 días (alerta)
- Respuestas de los estudiantes (opcional: para reflexiones)
- Distribución de rachas en el curso (histograma)

---

## 8. MI OPINIÓN TÉCNICA Y PEDAGÓGICA

### 8.1 ¿Es viable este sistema?

**Sí, definitivamente.** Y es la solución más elegante al problema de bajo uso que han identificado.

**Razones técnicas:**
- El sistema de `soft_skills_xp` ya existe y es exactamente el contenedor correcto para `responsabilidad`.
- La estructura de `stages` es perfecta para agrupar las micro-misiones por etapa.
- El modelo de datos propuesto (`daily_missions` + `daily_mission_completions`) es simple y eficiente.
- La lógica de racha con `users.streak_data` centralizado evita lecturas Firestore costosas.

**Razones pedagógicas:**
- Las micro-misiones conectan el sistema con el contenido real del curso (valores), no son solo gamificación vacía.
- El umbral de 5-15 minutos es alcanzable todos los días, a diferencia de las misiones regulares.
- El escudo de 100 XP crea una economía interesante: acumulas XP en misiones para "comprar seguridad" en tu racha.

### 8.2 Riesgos que hay que gestionar

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| Estudiantes responden reflexiones sin pensar ("lorem ipsum") | Alta | Mínimo de palabras + revisión opcional del docente |
| Docente no crea micro-misiones → feature muerto | Media | Banco de plantillas predefinidas, misión genérica de respaldo |
| Regla de racha (micro-misión + QR) muy estricta → desmotiva | Media | El escudo la suaviza; considerar que el QR solo sea BONUS XP (no requisito) — ver Opción B |
| Racha se vuelve obsesiva/tóxica | Baja | Mensajes empáticos al romperse, modo pausa de etapa |
| Costos Firestore al escalar | Baja | Estructura propuesta es eficiente (2 lecturas/sesión) |

### 8.3 Reflexión sobre la regla de racha (Día 4)

La regla propuesta (micro-misión + QR obligatorio en días de clase) es **la más coherente con la filosofía del sistema** porque:
- La Bitácora + la Asistencia son las DOS dimensiones del estudiante comprometido.
- Si solo basta con la micro-misión, el QR pierde relevancia para la racha.
- El escudo es el mecanismo de gracia para casos legítimos.

**Sin embargo**, recomiendo validar con los estudiantes si esto se siente justo. Una alternativa intermedia:
- El QR da **+BONUS XP** (no es requisito para la racha).
- Pero la racha tiene DOS niveles: "racha básica" (solo micro-misión) y "racha completa" (micro-misión + QR).
- El ranking muestra la "racha completa".

### 8.4 Potencial de impacto en el uso

Si se implementa correctamente, estimo:
- **+60% DAU** en las primeras 4 semanas (por efecto de novedad + hábito).
- **+40% retención a 30 días** (la racha crea el hábito de volver).
- **Reducción del fenómeno "entro solo para misiones"** — ahora tienen motivo diario.
- **Mejora en calidad de reflexión estudiantil** — las micro-misiones fuerzan procesar los valores del curso.

---

## 9. PLAN DE IMPLEMENTACIÓN REVISADO

### FASE 0 — Diseño y validación (1 semana)
- [ ] Definir nombre final: **"Bitácora del Héroe"** ← propuesta
- [ ] Validar regla de racha (¿QR obligatorio o bonus?) con alumnos
- [ ] Diseñar mockups finales en Figma/HTML
- [ ] Definir banco de plantillas de micro-misiones (15-20 ejemplos)

### FASE 1 — Tipos y datos (3-4 días)
- [ ] Agregar `responsabilidad` a `SoftSkillType` en `soft-skill.types.ts`
- [ ] Agregar `streak_data` a `User` type
- [ ] Agregar `course_values` a `Course` type
- [ ] Crear interfaces `DailyMission` y `DailyMissionCompletion` en nuevo `daily-mission.types.ts`
- [ ] Agregar índices Firestore en `firestore.indexes.json`

### FASE 2 — Servicios backend (4-5 días)
- [ ] `DailyMissionService`: CRUD de micro-misiones, query by date
- [ ] `StreakService`: registerActivity, checkStreak, buyShield, consumeShield
- [ ] Extender `SoftSkillService.getDefaultMetadata()` con `responsabilidad`
- [ ] Crear `updateResponsabilidadXP()` en `SoftSkillService`
- [ ] Actualizar `progress.service.completeTask()` para detectar entrega a tiempo

### FASE 3 — UI Estudiante (5-6 días)
- [ ] Componente `BitacoraWidget` para Dashboard
- [ ] Página `BitacoraDetail` (formulario de respuesta)
- [ ] Componente `StreakShieldPurchase`
- [ ] Página `MiBitacora` (historial)
- [ ] Animaciones: llama crece, milestone celebration, streak broke

### FASE 4 — Panel Docente (3-4 días)
- [ ] Sección "Bitácora del Héroe" en gestión de cursos
- [ ] Formulario de creación de micro-misión
- [ ] Vista de cumplimiento diario
- [ ] Vista de respuestas de estudiantes (opcional)

### FASE 5 — Milestones y refinamiento (2-3 días)
- [ ] Función `checkMilestones()` con badges y bonus XP
- [ ] Notificaciones in-app
- [ ] Modo pausa (docente puede pausar racha para exámenes)
- [ ] Banco de plantillas

---

## 10. RESUMEN EJECUTIVO

**El sistema "Bitácora del Héroe"** es el motor de engagement que necesita Kairos. Es la respuesta correcta al problema de bajo uso porque:

1. **Crea un motivo diario real** (no artificial como el login): la reflexión sobre valores es pedagógicamente válida.
2. **Se integra orgánicamente** con todo lo ya construido: etapas, asistencia QR, insignias, XP.
3. **Es sostenible para el docente** (con plantillas y banco de misiones).
4. **La economía del escudo** (100 XP = 48h protección) crea un circuito virtuoso: haces misiones para tener XP → usas XP para proteger tu racha → proteges tu racha para no perder el bonus XP de misiones.
5. **El nombre "Bitácora del Héroe"** encaja perfectamente con el universo gamificado de Kairos.

**El único riesgo real** es que el docente no genere micro-misiones. La solución es el banco de plantillas y la misión genérica de respaldo.

**Siguiente paso:** Definir la regla de racha final (¿QR obligatorio o bonus?) y arrancar con FASE 1.

# PLAN MAESTRO v2.1: Bitácora del Héroe + 6 Guardianes Kairos + Ausencias Justificadas
**Fecha:** Mayo 2026  
**Versión:** 2.1 — 6 mascotas elegibles (Ignis/Zara/Petra/Luna/Flora/Nox) con 7 etapas SVG cada una  
**Prerequisito:** ANALISIS_BITACORA_MICROMISIONES.md  
**Estado:** Análisis completo — pre-implementación

---

## RESUMEN DE NOVEDADES v2.0

| Nueva funcionalidad | Impacto | Complejidad |
|---|---|---|
| 🐾 Mascota evolutiva (Guardián Kairos) | Alto — identidad visual del estudiante | Media |
| ✅ Micro-misiones con aprobación del docente | Alto — enriquece la calidad | Baja |
| 🔗 Micro-misiones vinculadas a sesión de clase | Medio — presencia en aula | Baja |
| 🛡 Ausencia justificada — protección de racha | Alto — más justo y humano | Media |
| 📊 Ausencia justificada — % asistencia ajustado | Alto — más justo académicamente | Baja |

---

## 1. SISTEMA DE MASCOTA — "LOS GUARDIANES KAIROS"

### 1.1 Concepto

> Cada estudiante **elige su Guardián** al completar su perfil por primera vez. Hay **6 Guardianes** disponibles — 3 de arquetipo energético y 3 de arquetipo místico — todos son género-neutros y aptos para cualquier estudiante. El Guardián elegido acompañará al estudiante en toda la plataforma y **evolucionará a través de 7 etapas** a medida que acumula XP.

**Principios del diseño:**
- **6 mascotas distintas** → el estudiante elige una identidad, no le es asignada
- **7 etapas de evolución** por mascota → umbrales de XP iguales para todos
- **100% SVG en React** → sin imágenes externas, sin CDN, animaciones CSS puras
- **Escalable** → mismo componente renderiza a 24px, 48px, 96px
- **Género-neutro** → ninguna mascota está asociada a un género

**Referentes visuales:**
- Pokémon → evolución en etapas con identidad diferenciada visualmente
- Axie Infinity → criaturas con partes distintivas (cuerpo, ojos, aura)
- Duolingo → mascota simple, expresiva, con animación idle
- Tamagotchi → crece contigo, genera apego real

---

### 1.2 Los 6 Guardianes

#### GRUPO A — ARQUETIPO ENERGÍA / ACCIÓN

---

**🔥 IGNIS — El Dragón de Fuego**
> "Apasionado, intenso, siempre hacia adelante."  
> *Para quienes aprenden con fervor y entregan todo en cada misión.*

Paleta: rojo-naranja → naranja dorado → dorado legendario

| Etapa | Nombre | XP | Descripción visual SVG |
|---|---|---|---|
| 0 | Brasa Dormida | 0-49 | Huevo oval rojo oscuro, grietas con brillo naranja, sin movimiento |
| 1 | Ignicito | 50-199 | Lagartija bebé roja con colita, ojos grandes amarillos, llama pequeña en la punta de la cola |
| 2 | Dragonillo | 200-499 | Dragón pequeño con cuernitos, alas embrionarias pegadas, llamas en hombros |
| 3 | Ignis Novato | 500-999 | Dragón con alas semi-abiertas, cuernos bifurcados, llama en pecho |
| 4 | Ignis Guardián | 1000-1999 | Dragón adulto con alas extendidas, corona de fuego, aura naranja |
| 5 | Ignis Forjado | 2000-4999 | Dragón mayor envuelto en llamas, escamas doradas, ojos de brasa |
| 6 | Ignis Legendario | 5000+ | Dragón colosal, alas en llamas, corona dorada, aura de phoenix |

```
Etapa 0     Etapa 2     Etapa 4     Etapa 6
  [🥚]  →  [🐉baby] →  [🐉🔥]  →  [👑🔥🐉]
```

---

**⚡ ZARA — El Fénix de Tormenta**
> "Libre, veloz, renace de cada caída."  
> *Para quienes se levantan rápido y nunca dejan de volar.*

Paleta: gris tormenta → azul eléctrico → blanco dorado

| Etapa | Nombre | XP | Descripción visual SVG |
|---|---|---|---|
| 0 | Nube Cargada | 0-49 | Nube redonda gris con gotitas, destello tenue interior |
| 1 | Zarillo | 50-199 | Pájaro bebé azul-gris, plumaje electrizado, chispa en pico |
| 2 | Zara Aprendiz | 200-499 | Ave con alas cortas y rayitos, cola en forma de relámpago |
| 3 | Zara Veloz | 500-999 | Fénix joven con alas eléctricas, líneas de velocidad, rayo en frente |
| 4 | Zara Guardiana | 1000-1999 | Fénix completo azul eléctrico, aura de truenos, corona de rayos |
| 5 | Zara Tormenta | 2000-4999 | Fénix envuelto en tormenta, plumas de relámpago, ojos blancos |
| 6 | Zara Legendaria | 5000+ | Fénix supremo blanco-dorado, tormenta orbital, luz cegadora |

---

**🪨 PETRA — El Coloso de Cristal**
> "Constante, inamovible, se forja con el tiempo."  
> *Para quienes construyen con paciencia y nunca se rinden.*

Paleta: gris piedra → verde esmeralda → azul zafiro cristal

| Etapa | Nombre | XP | Descripción visual SVG |
|---|---|---|---|
| 0 | Gema Dormida | 0-49 | Piedra redondeada gris, brillo cristalino interior muy tenue |
| 1 | Petrita | 50-199 | Gárgola bebé de roca, ojos verdes, pequeñas espinas en espalda |
| 2 | Petra Aprendiz | 200-499 | Criatura de roca con cristales emergiendo del cuerpo |
| 3 | Petra Novata | 500-999 | Guardián de piedra con armadura de cristal verde, ojos esmeralda |
| 4 | Petra Guardiana | 1000-1999 | Coloso de cristal, grietas iluminadas, corona de gemas |
| 5 | Petra Forjada | 2000-4999 | Titán cristalino azul, aura de gemas, escudo de zafiro |
| 6 | Petra Legendaria | 5000+ | Coloso eterno azul-diamante, corona imperial, aura arcoíris |

---

#### GRUPO B — ARQUETIPO MÍSTICA / SABIDURÍA

---

**🌙 LUNA — El Espíritu Lunar**
> "Intuitiva, calmada, ilumina la oscuridad."  
> *Para quienes aprenden reflexionando y guían a otros con empatía.*

Paleta: azul medianoche → lavanda → blanco perla luminoso

| Etapa | Nombre | XP | Descripción visual SVG |
|---|---|---|---|
| 0 | Semilla Lunar | 0-49 | Semilla ovalada azul oscuro, media luna grabada, destellos tenues |
| 1 | Lunita | 50-199 | Hada bebé azul-violeta, alas de media luna, estrellas flotando alrededor |
| 2 | Luna Aprendiz | 200-499 | Hada con vestido de luna creciente, varita con estrella |
| 3 | Luna Novata | 500-999 | Espíritu lunar con alas de luna completa, corona de estrellas |
| 4 | Luna Guardiana | 1000-1999 | Sacerdotisa de la luna, aura plateada, bastón celestial |
| 5 | Luna Maestra | 2000-4999 | Diosa lunar con luna orbital, manto de galaxia, ojos estelares |
| 6 | Luna Legendaria | 5000+ | Leyenda celestial, corona solar-lunar, galaxia envolvente |

---

**🌿 FLORA — La Guardiana del Bosque**
> "Resiliente, nutrida, crece sin importar las tormentas."  
> *Para quienes construyen lento pero seguro, con raíces profundas.*

Paleta: verde brote → verde bosque → dorado otoño

| Etapa | Nombre | XP | Descripción visual SVG |
|---|---|---|---|
| 0 | Espora | 0-49 | Semilla esférica verde muy oscuro, brote diminuto saliendo |
| 1 | Florita | 50-199 | Criatura hoja-bebé, ojos verdes grandes, brotecito en la cabeza |
| 2 | Flora Aprendiz | 200-499 | Hada del bosque pequeña, hojas como alas, flor en el cabello |
| 3 | Flora Novata | 500-999 | Guardiana de plantas, enredaderas como brazos, corona floral |
| 4 | Flora Guardiana | 1000-1999 | Espíritu árbol, alas de hojas, bastón de rama, aura verde |
| 5 | Flora Maestra | 2000-4999 | Anciana del bosque, árbol creciendo de la espalda, hojas doradas |
| 6 | Flora Legendaria | 5000+ | Guardiana de Gaia, árbol colosal detrás, corona de flores eternas |

---

**✨ NOX — El Viajero Estelar**
> "Soñador, innovador, piensa más allá del horizonte."  
> *Para quienes ven el mundo diferente y encuentran soluciones creativas.*

Paleta: negro cosmos → índigo profundo → dorado estelar

| Etapa | Nombre | XP | Descripción visual SVG |
|---|---|---|---|
| 0 | Polvo Estelar | 0-49 | Pequeña nebulosa oscura, chispas de colores aleatorias flotando |
| 1 | Noxito | 50-199 | Criatura nebulosa bebé, cuerpo translúcido con estrellitas internas |
| 2 | Nox Aprendiz | 200-499 | Ser cósmico con cometa como cola, ojos de galaxia, partículas |
| 3 | Nox Viajero | 500-999 | Explorador estelar, capa de galaxia, corona de estrellas |
| 4 | Nox Guardián | 1000-1999 | Maestro del cosmos, nebulosa orbital, bastón estelar |
| 5 | Nox Arcano | 2000-4999 | Señor del universo, planeta orbitando, ojos de supernova |
| 6 | Nox Legendario | 5000+ | Leyenda del Cosmos, universo entero en miniatura, corona de galaxia |

---

### 1.3 Resumen comparativo de los 6 Guardianes

| Guardián | Arquetipo | Elemento | Colores base | "Para mí si..." |
|---|---|---|---|---|
| 🔥 **Ignis** | Energía | Fuego | Rojo → Dorado | "Aprendo con pasión y voy siempre al frente" |
| ⚡ **Zara** | Energía | Tormenta | Gris → Blanco | "Me caigo y me levanto más fuerte siempre" |
| 🪨 **Petra** | Energía | Tierra | Gris → Zafiro | "Soy constante, paciente y construyo sólido" |
| 🌙 **Luna** | Mística | Luz | Azul → Perla | "Aprendo reflexionando y guío con empatía" |
| 🌿 **Flora** | Mística | Naturaleza | Verde → Dorado | "Crezco lento pero mis raíces son profundas" |
| ✨ **Nox** | Mística | Cosmos | Negro → Dorado | "Soy curioso, creativo y pienso diferente" |

---

### 1.4 Flujo de selección del Guardián

**Primera vez que el estudiante entra al perfil** (o pantalla de bienvenida si es nuevo):

```
┌─────────────────────────────────────────────────────────┐
│  🌟 Elige tu Guardián Kairos                            │
│  Tu compañero de aventura en el aprendizaje             │
│                                                         │
│  ┌───────┐ ┌───────┐ ┌───────┐                          │
│  │[🔥SVG]│ │[⚡SVG]│ │[🪨SVG]│                          │
│  │ Ignis │ │ Zara  │ │ Petra │                          │
│  │Dragón │ │Fénix  │ │Coloso │                          │
│  └───────┘ └───────┘ └───────┘                          │
│  ┌───────┐ ┌───────┐ ┌───────┐                          │
│  │[🌙SVG]│ │[🌿SVG]│ │[✨SVG]│                          │
│  │  Luna │ │ Flora │ │  Nox  │                          │
│  │Espírit│ │Bosque │ │Cosmos │                          │
│  └───────┘ └───────┘ └───────┘                          │
│                                                         │
│  "Este será tu compañero eterno. ¡Elige con el corazón!"│
│                      [ Continuar → ]                    │
└─────────────────────────────────────────────────────────┘
```

> **Regla:** El Guardián se puede cambiar **una sola vez** tras la selección inicial (botón en perfil "Cambiar Guardián"). Esto mantiene el apego pero da flexibilidad si el estudiante se arrepiente.

---

### 1.5 Visualización en la plataforma

**Perfil del estudiante:**
```
        Matías García
  ┌──────────────────────┐
  │                      │
  │    [🔥 IGNIS SVG]    │  ← Guardián en etapa 2, animación idle bobbing
  │   Dragonillo         │
  │                      │
  └──────────────────────┘
   ⚡ 540 XP · Ignis · Etapa 2
   ░░░░░░░░░░▓▓▓▓▓▓▓▓▓░░   460 XP para Etapa 3
```

**Ranking:**
```
  # │ Guard. │ Estudiante         │    XP  │ Racha
  1 │ [🔥E6] │ Ana García         │ 5,200  │ 🔥 34
  2 │ [✨E4] │ Luis Pérez         │ 1,450  │ 🔥 12
  3 │ [🌙E3] │ Tú (Matías)        │   540  │ 🔥  7
```

**Dashboard (widget):**
```
  ┌────────────────────────────────────┐
  │  [🔥E2 small]  Matías · Ignis E2   │
  │  ████░░░░░░  540/1000 XP → E3      │
  └────────────────────────────────────┘
```

---

### 1.6 Diseño técnico — Componentes SVG

```typescript
// src/components/KairosGuardian/index.tsx
type GuardianType = 'ignis' | 'zara' | 'petra' | 'luna' | 'flora' | 'nox';
type GuardianPhase = 0 | 1 | 2 | 3 | 4 | 5 | 6;

interface KairosGuardianProps {
  guardianType: GuardianType;  // mascota elegida por el estudiante
  xp: number;                  // xp_total — calcula la fase internamente
  size?: number;               // px, default 48
  animated?: boolean;          // idle animation, default true
  showBadge?: boolean;         // badge de fase en esquina, default false
  celebrating?: boolean;       // trigger animación de celebración
}

// Constantes de umbrales (una sola fuente de verdad)
export const XP_THRESHOLDS: Record<GuardianPhase, number> = {
  0: 0,
  1: 50,
  2: 200,
  3: 500,
  4: 1000,
  5: 2000,
  6: 5000,
};

export function getGuardianPhase(xp: number): GuardianPhase {
  if (xp < 50)   return 0;
  if (xp < 200)  return 1;
  if (xp < 500)  return 2;
  if (xp < 1000) return 3;
  if (xp < 2000) return 4;
  if (xp < 5000) return 5;
  return 6;
}

export function getXpToNextPhase(xp: number): { needed: number; current: number; percent: number } {
  const phase = getGuardianPhase(xp);
  if (phase === 6) return { needed: 0, current: xp, percent: 100 };
  const next = XP_THRESHOLDS[(phase + 1) as GuardianPhase];
  const from = XP_THRESHOLDS[phase];
  return {
    needed: next - xp,
    current: xp - from,
    percent: Math.round(((xp - from) / (next - from)) * 100),
  };
}

// src/components/KairosGuardian/guardians/
//   ignis.tsx   ← SVG de Ignis fases 0-6
//   zara.tsx    ← SVG de Zara fases 0-6
//   petra.tsx   ← SVG de Petra fases 0-6
//   luna.tsx    ← SVG de Luna fases 0-6
//   flora.tsx   ← SVG de Flora fases 0-6
//   nox.tsx     ← SVG de Nox fases 0-6
```

**Estructura de cada archivo SVG de Guardián:**
```typescript
// Ejemplo: ignis.tsx
export const IgnisSVG: Record<GuardianPhase, (size: number) => JSX.Element> = {
  0: (size) => (
    // Huevo rojo oscuro con grietas brillantes
    <svg width={size} height={size} viewBox="0 0 100 100">
      <ellipse cx="50" cy="55" rx="30" ry="38" fill="#4a0e0e" />
      <ellipse cx="50" cy="55" rx="28" ry="36" fill="#7a1a1a" />
      {/* Grietas con brillo naranja */}
      <path d="M45,30 L50,50 L40,65" stroke="#ff6b00" strokeWidth="2" fill="none" opacity="0.8"/>
      <path d="M55,35 L52,55 L60,70" stroke="#ff8c00" strokeWidth="1.5" fill="none" opacity="0.6"/>
      {/* Brillo interior pulsante */}
      <ellipse cx="50" cy="55" rx="15" ry="18" fill="#ff4500" opacity="0.15"/>
    </svg>
  ),
  // ... fases 1-6
};
```

---

### 1.7 Animaciones CSS

```css
/* Idle: bobbing suave, siempre activo */
@keyframes guardian-idle {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-4px); }
}

/* Evolución: burst de escala + destello */
@keyframes guardian-evolve {
  0%   { transform: scale(1); filter: brightness(1); }
  20%  { transform: scale(0.8); filter: brightness(2); }
  50%  { transform: scale(1.4); filter: brightness(3) drop-shadow(0 0 20px gold); }
  80%  { transform: scale(1.1); filter: brightness(1.5); }
  100% { transform: scale(1); filter: brightness(1); }
}

/* Celebración: salto con rebote */
@keyframes guardian-celebrate {
  0%, 100% { transform: translateY(0) rotate(0deg); }
  25% { transform: translateY(-12px) rotate(-5deg); }
  50% { transform: translateY(-16px) rotate(5deg); }
  75% { transform: translateY(-8px) rotate(-3deg); }
}

/* Milestone de racha: giro 360 */
@keyframes guardian-milestone {
  0%   { transform: rotate(0deg) scale(1); }
  50%  { transform: rotate(180deg) scale(1.2); }
  100% { transform: rotate(360deg) scale(1); }
}
```

---

### 1.8 Datos en Firestore

```typescript
// Nuevos campos en users/
guardian_type: GuardianType;       // 'ignis' | 'zara' | 'petra' | 'luna' | 'flora' | 'nox'
guardian_nickname?: string;        // Nombre personalizado (ej: "Rex")
guardian_type_changed_at?: string; // ISO date del último cambio (solo 1 permitido)
```

> **Impacto Firestore:** 2-3 campos nuevos en el documento `users` existente. La fase se calcula en frontend desde `xp_total` — sin lecturas extras.

**Regla de cambio de Guardián:**
```typescript
// En el servicio:
static async changeGuardianType(userId: string, newType: GuardianType): Promise<void> {
  const user = await getUser(userId);
  if (user.guardian_type_changed_at) {
    throw new Error('Solo puedes cambiar tu Guardián una vez.');
  }
  await updateUser(userId, {
    guardian_type: newType,
    guardian_type_changed_at: new Date().toISOString(),
  });
}
```

**Impacto en Firestore:** prácticamente cero — 1 campo opcional nuevo. El componente calcula todo localmente.

---

## 2. MICRO-MISIONES CON APROBACIÓN Y VINCULACIÓN A CLASE

### 2.1 Tipos de completitud (igual que misiones regulares)

```typescript
type DailyMissionCompletionType = 
  | 'auto'          // El estudiante completa y XP se otorga inmediatamente
  | 'review'        // El docente debe aprobar antes de otorgar XP
  | 'session_linked'; // Debe completarse durante una sesión de clase activa
```

### 2.2 Atributo `requires_approval` en DailyMission

```typescript
interface DailyMission {
  // ...campos existentes del análisis anterior...
  requires_approval: boolean;        // false = auto, true = necesita revisión docente
  is_session_linked: boolean;        // true = solo disponible durante sesión de clase activa
  linked_session_id?: string;        // ID de la sesión a la que está vinculada (opcional)
  allow_late_submission?: boolean;   // ¿Se puede entregar tarde pero sin contar para racha?
}
```

### 2.3 Flujos por tipo

**Tipo AUTO (requires_approval: false):**
```
Estudiante completa → XP otorgado inmediato → Racha actualizada → Completado ✅
```

**Tipo REVISIÓN (requires_approval: true):**
```
Estudiante completa → completion guardada como 'pending_approval'
→ RACHA: ¿se mantiene en envío o en aprobación?
    → RECOMENDACIÓN: SE MANTIENE AL ENVIAR ← más justo y motivador
    → XP: solo se otorga al aprobar el docente
→ Docente aprueba → XP otorgado → completion marcada 'approved'
→ Docente rechaza → completion marcada 'rejected' → estudiante puede reintentar (1 vez)
```

**Tipo VINCULADA A SESIÓN (is_session_linked: true):**
```
Docente crea sesión de clase → Puede activar una micro-misión vinculada a esa sesión
→ Estudiante escanea QR (asiste a clase)
→ Después del QR, aparece en la app: "Misión de Clase Activa"
→ Estudiante la completa DURANTE la clase (dentro de la duración de la sesión)
→ Si requiere aprobación: docente aprueba desde la pantalla de la sesión activa
→ XP: +5 Responsabilidad + bonus +2 por completarla IN-SITU
→ Contribuye a racha del día
```

**El docente en sesión vinculada puede:**
- Ver en tiempo real quién ya completó la micro-misión in-situ
- Aprobar/rechazar directamente desde la pantalla de gestión de sesión

### 2.4 Cambios en el tipo DailyMissionCompletion

```typescript
interface DailyMissionCompletion {
  // ...campos anteriores...
  approval_status: 'auto_approved' | 'pending_approval' | 'approved' | 'rejected';
  approved_by?: string;           // docente_uid
  approved_at?: Timestamp;
  rejection_reason?: string;
  retry_count?: number;           // cuántas veces intentó (máximo 2)
  streak_credited_at_submission: boolean; // true = la racha se contó al enviar
}
```

### 2.5 Panel del docente — vista de aprobaciones pendientes

Nueva pestaña en la sección Bitácora del docente:

```
📖 Bitácora del Héroe — Pendientes de Revisión (3)
─────────────────────────────────────────────────
  Ana García    → "Reflexión del 14/05"
  "Hoy decidí entregarme a tiempo aunque..."   [Aprobar ✅] [Rechazar ❌]

  Luis Perez    → "Reflexión del 14/05"  
  "La responsabilidad para mí significa..."    [Aprobar ✅] [Rechazar ❌]

  Carlos Ruiz   → "Reflexión del 14/05"
  "Pienso que ser responsable implica..."      [Aprobar ✅] [Rechazar ❌]
```

---

## 3. SISTEMA DE AUSENCIA JUSTIFICADA

### 3.1 El problema actual

El sistema actual no tiene concepto de "ausencia justificada". Un alumno que faltó porque estaba enfermo tiene el mismo tratamiento que uno que simplemente no fue:
- Racha se rompe por igual
- Cuenta como ausente en el % de asistencia
- No tiene ningún registro diferenciado

Esto es pedagógicamente injusto y técnicamente solucionable.

### 3.2 Diseño del sistema de justificaciones

**Nueva colección Firestore: `absence_justifications`**

```typescript
interface AbsenceJustification {
  id: string;
  student_id: string;
  course_id: string;
  world_id: string;
  granted_by: string;           // docente_uid (solo el docente puede otorgar)
  
  // ¿A qué aplica?
  justification_type: 'session' | 'daily_mission' | 'both';
  session_id?: string;           // Para ausencia a clase
  absence_date: string;          // "YYYY-MM-DD" — para daily mission o cuando no hay session_id
  
  // Detalles
  reason: string;                // Texto libre del docente (ej: "Certificado médico presentado")
  category: 'medical' | 'family' | 'academic' | 'other';
  
  // Efectos
  protects_streak: boolean;      // true → el día no rompe racha
  adjust_attendance: boolean;    // true → no cuenta como ausente en % asistencia
  
  // Estado
  status: 'active' | 'revoked'; // El docente puede revocar si fue error
  
  // Timestamps
  created_at: Timestamp;
  updated_at: Timestamp;
}
```

### 3.3 Flujos por escenario

**Escenario A — Alumno falta a clase (sesión QR):**
```
1. Clase termina → alumno no escaneó QR → `absent_count` +1 en ClassSession
2. Alumno presenta justificación al docente (documento, email, etc.)
3. Docente registra en Kairos: [Gestión de Sesión] → [Lista de ausentes] → [Justificar ausencia]
4. Sistema crea `absence_justification` con session_id, protects_streak: true, adjust_attendance: true
5. EFECTOS:
   - Racha: si el alumno completó la micro-misión ese día → racha protegida
   - Racha: si no completó la micro-misión → el escudo de racha aplica normalmente
   - % Asistencia: la sesión se excluye del denominador (o cuenta como asistida)
```

**Escenario B — Alumno no puede hacer micro-misión (enfermedad sin clase):**
```
1. Alumno falla el día → racha en riesgo
2. Alumno notifica al docente
3. Docente registra: [Bitácora] → [Ausencias] → [Nueva justificación]
4. Sistema crea `absence_justification` con absence_date, protects_streak: true
5. EFECTOS:
   - Racha: el día es marcado como "día neutral" → no rompe racha
   - % Asistencia: no afecta (no había clase)
```

**Escenario C — Alumno tiene ambos en el mismo día (clase + micro-misión):**
```
Docente registra justificación con justification_type: 'both'
→ Ambos efectos aplican simultáneamente
```

### 3.4 Cálculo del % de Asistencia ajustado

**Fórmula actual:**
```
% Asistencia = sesiones_asistidas / total_sesiones_etapa × 100
```

**Nueva fórmula:**
```
sesiones_justificadas = count(justifications donde session_id IN sessions_de_etapa
                              AND adjust_attendance = true)
denominador_ajustado = total_sesiones_etapa - sesiones_justificadas
% Asistencia Ajustada = sesiones_asistidas / denominador_ajustado × 100
```

**Ejemplo:**
- Etapa con 10 sesiones
- Alumno asistió a 7, faltó a 3
- De las 3 ausencias, 1 está justificada
- % sin ajuste: 7/10 = 70%
- % con ajuste: 7/9 = 77.8%

**En la UI del docente (Monitoreo), mostrar AMBAS:**
```
% Asistencia: 78%  (ajustada)
             (70% sin ajuste · 1 ausencia justificada)
```

### 3.5 UI para docente — registrar justificación

**Punto de entrada 1: Desde gestión de sesión (lista de ausentes)**
```
Lista de Asistencia — Clase 5
─────────────────────────────
AUSENTES (3)
  ● Ana García    [No asistió]  [+ Justificar ausencia]
  ● Luis Pérez    [No asistió]  [+ Justificar ausencia]
  ● Carlos Ruiz   ✅ Justificado (Médico · 14/05)
```

**Punto de entrada 2: Panel Bitácora del docente**
```
📖 Bitácora — Ausencias (pestaña)
  
  [+ Nueva justificación]
  
  Nombre          Fecha    Tipo      Categoría     Racha  Asistencia
  Ana García      14/05    Sesión    Médica        ✅      ✅
  Luis Pérez      12/05    Ambos     Familiar      ✅      ✅
```

**Modal de registro de justificación:**
```
┌─────────────────────────────────────────────┐
│  Registrar Ausencia Justificada              │
│                                              │
│  Estudiante: [dropdown: Ana García        ▼] │
│  Tipo:       (●) Sesión de clase             │
│              ( ) Misión diaria               │
│              ( ) Ambos                       │
│  Sesión:     [dropdown: Clase 5 - 14/05   ▼] │
│  Categoría:  [dropdown: Médica            ▼] │
│  Razón:      [Certificado médico presentado ] │
│                                              │
│  Efectos:    [x] Proteger racha del alumno   │
│              [x] No contar en % asistencia   │
│                                              │
│  [Cancelar]        [Registrar Justificación] │
└─────────────────────────────────────────────┘
```

### 3.6 UI para estudiante — ver sus justificaciones

En el perfil del estudiante o en la Bitácora:
```
🛡 Justificaciones de Ausencia
  14/05 · Clase 5 · Médica → Racha protegida · Asistencia no afectada
```

### 3.7 Impacto en la racha — tabla actualizada completa

| Situación | Micro-misión | QR | Justificación | Escudo | ¿Racha? |
|---|---|---|---|---|---|
| Día sin clase | ✅ | N/A | - | - | ✅ SÍ |
| Día sin clase | ❌ | N/A | - | - | ❌ NO |
| Día sin clase | ❌ | N/A | ✅ Justif. | - | ✅ SÍ (neutral) |
| Día CON clase | ✅ | ✅ | - | - | ✅ SÍ |
| Día CON clase | ✅ | ❌ | - | - | ❌ NO |
| Día CON clase | ✅ | ❌ | ✅ Justif. | - | ✅ SÍ (neutralizado) |
| Día CON clase | ❌ | ❌ | - | ✅ Escudo | ✅ SÍ (escudo usado) |
| Día CON clase | ❌ | ❌ | ✅ Justif. | - | ✅ SÍ (neutral) |
| Día CON clase | ✅ | ❌ | - | ✅ Escudo | ✅ SÍ (escudo usado) |

---

## 4. ANÁLISIS DE DATOS ACTUALIZADO

### 4.1 Colecciones nuevas / modificadas

```
NUEVAS:
├── daily_missions/            (micro-misiones — ya analizado v1)
├── daily_mission_completions/ (completions — extendida con approval_status)
└── absence_justifications/    (nuevo — justificaciones de ausencia)

MODIFICADAS:
├── users/
│   ├── + streak_data (object)
│   ├── + guardian_type: 'ignis'|'zara'|'petra'|'luna'|'flora'|'nox'
│   ├── + guardian_nickname? (string — nombre personalizado del guardián)
│   └── + guardian_type_changed_at? (string ISO — solo 1 cambio permitido)
└── courses/
    └── + course_values? (array de strings)
```

### 4.2 Esquema completo `users.streak_data`

```typescript
streak_data: {
  // Estado actual
  current_streak: number;          // 14
  longest_streak: number;          // 23
  last_streak_date: string;        // "2026-05-14" — último día que sumó
  
  // Escudos
  streak_shield_count: number;     // escudos disponibles (0-3)
  shield_active_until?: string;    // ISO date si hay uno activo
  shield_used_dates: string[];     // historial de uso
  
  // Milestones alcanzados
  milestones_reached: number[];    // [7, 14, 30]
  
  // Estadísticas
  total_streak_days: number;       // acumulado histórico de días de racha
  
  // Heatmap (últimos 60 días para UI eficiente)
  activity_log: {
    date: string;                  // "2026-05-14"
    triggers: ('qr' | 'daily_mission' | 'mission_delivery')[];
    justified: boolean;            // día con justificación aplicada
    shield_used: boolean;          // escudo usado ese día
  }[];
}
```

> **Consideración de rendimiento:** `activity_log` de 60 entradas pesa ~3KB en Firestore. Dentro del documento `users` (que ya se carga al iniciar sesión). Sin lecturas extra.

### 4.3 Esquema completo `daily_missions`

```typescript
interface DailyMission {
  id: string;
  
  // Contexto
  course_id: string;
  stage_id: string;
  world_id: string;
  created_by: string;             // docente_uid
  
  // Contenido
  title: string;
  description: string;            // La pregunta/reto/instrucción
  instructions?: string;          // Instrucciones adicionales
  value_tag: string;              // "responsabilidad" | "innovacion" | etc.
  type: 'reflection' | 'rating' | 'multiple_choice' | 'challenge' | 'reading';
  options?: string[];             // Para multiple_choice
  min_words?: number;             // Para reflection (ej: 50)
  
  // Programación
  day_date: string;               // "YYYY-MM-DD" — fecha de publicación
  
  // Modo de completion
  requires_approval: boolean;     // false = auto, true = docente revisa
  is_session_linked: boolean;     // true = solo durante sesión activa
  linked_session_id?: string;     // ID de sesión vinculada (si aplica)
  
  // XP
  xp_reward: number;              // Por defecto 5
  xp_bonus_session?: number;      // Bonus si se completa in-situ en sesión
  
  // Control
  is_active: boolean;
  allow_late_submission: boolean; // ¿Pueden entregar tarde? (sin contar para racha)
  
  // Timestamps
  created_at: Timestamp;
  updated_at: Timestamp;
}
```

### 4.4 Esquema completo `daily_mission_completions`

```typescript
interface DailyMissionCompletion {
  id: string;
  
  // Contexto
  user_id: string;
  daily_mission_id: string;
  course_id: string;
  stage_id: string;
  world_id: string;
  
  // Respuesta del estudiante
  response_text?: string;
  response_rating?: number;       // 1-5
  response_option?: string;       // "A" | "B" | "C" | "D"
  
  // Estado de aprobación
  approval_status: 'auto_approved' | 'pending_approval' | 'approved' | 'rejected';
  approved_by?: string;
  approved_at?: Timestamp;
  rejection_reason?: string;
  retry_count: number;            // 0, 1, 2 (máximo 2 intentos)
  
  // XP y racha
  xp_earned: number;              // 0 hasta aprobado (si requiere aprobación)
  xp_pending?: number;            // XP que se otorgará al aprobar
  streak_credited_at_submission: boolean;
  contributed_to_streak: boolean; // true si sumó a racha
  is_session_linked: boolean;     // completada durante sesión
  
  // Timestamps
  completed_at: Timestamp;        // cuándo envió
  created_at: Timestamp;
  updated_at: Timestamp;
}
```

### 4.5 Índices Firestore necesarios

```json
// firestore.indexes.json — nuevos índices
{
  "indexes": [
    {
      "collectionGroup": "daily_missions",
      "fields": [
        { "fieldPath": "course_id", "order": "ASCENDING" },
        { "fieldPath": "day_date", "order": "ASCENDING" }
      ]
    },
    {
      "collectionGroup": "daily_missions",
      "fields": [
        { "fieldPath": "stage_id", "order": "ASCENDING" },
        { "fieldPath": "day_date", "order": "ASCENDING" }
      ]
    },
    {
      "collectionGroup": "daily_mission_completions",
      "fields": [
        { "fieldPath": "user_id", "order": "ASCENDING" },
        { "fieldPath": "course_id", "order": "ASCENDING" },
        { "fieldPath": "completed_at", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "daily_mission_completions",
      "fields": [
        { "fieldPath": "course_id", "order": "ASCENDING" },
        { "fieldPath": "approval_status", "order": "ASCENDING" },
        { "fieldPath": "completed_at", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "absence_justifications",
      "fields": [
        { "fieldPath": "student_id", "order": "ASCENDING" },
        { "fieldPath": "course_id", "order": "ASCENDING" }
      ]
    },
    {
      "collectionGroup": "absence_justifications",
      "fields": [
        { "fieldPath": "course_id", "order": "ASCENDING" },
        { "fieldPath": "session_id", "order": "ASCENDING" }
      ]
    }
  ]
}
```

---

## 5. ANÁLISIS UI/UX ACTUALIZADO

### 5.1 Dashboard del Estudiante — Vista final

```
┌──────────────────────────────────────────────────────────────┐
│  Dashboard          [Registrar Asistencia] [Mi Perfil]       │
│  Bienvenido de vuelta, Matías                                │
│                                                              │
│  ┌────────────────────────────────┐                          │
│  │  📚 Etapas en curso            │                          │
│  │  ● Ingeniería de Sistemas...   │                          │
│  └────────────────────────────────┘                          │
│                                                              │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │  📖 Bitácora del Héroe                    🔥 Racha: 14  │ │
│  │  ──────────────────────────────────────────────────     │ │
│  │  Hoy · Valor: Responsabilidad                           │ │
│  │  "Describe una decisión difícil que tomaste hoy..."     │ │
│  │                                                         │ │
│  │  Lu  Ma  Mi  Ju  Vi  Sá  Do                            │ │
│  │  ✅  ✅  ✅  ✅  ✅  🛡  ✅                            │ │
│  │                                                         │ │
│  │  [  ✍ Completar Misión Diaria  →  ]                    │ │
│  └─────────────────────────────────────────────────────────┘ │
│                                                              │
│  ┌──────────────────────┐  ┌──────────────────────┐          │
│  │  🌟 Soft Skills       │  │  ⚡ +540 XP          │          │
│  │  Puntual./Innov./     │  │  Total XP            │          │
│  │  Resiliencia          │  │  Nivel 1             │          │
│  │  [Ver Dashboard →]   │  └──────────────────────┘          │
│  └──────────────────────┘                                    │
```

### 5.2 Perfil del Estudiante — con Guardián

```
┌───────────────────────────────────────────────────────────┐
│  Mi Perfil                                    [Editar]    │
│                                                           │
│  ┌──────────────────────────────────────────────────┐     │
│  │                                                  │     │
│  │              Matías García                       │     │
│  │    ┌─────────────────────────┐                  │     │
│  │    │                         │                  │     │
│  │    │  [🔥 IGNIS SVG E2]      │ ← animación idle │     │
│  │    │   Dragonillo            │                  │     │
│  │    └─────────────────────────┘                  │     │
│  │                                                  │     │
│  │    🔥 Ignis · Etapa 2 — Dragonillo               │     │
│  │    ⚡ 540 XP · 460 XP para Ignis Novato          │     │
│  │    ▓▓▓▓▓▓▓░░░░░░░ 54% → Etapa 3                 │     │
│  │                                                  │     │
│  │    📧 matias@email.com                           │     │
│  │    📅 Desde Enero 2026                           │     │
│  │    [Cambiar Guardián →] (disponible 1 vez)       │     │
│  │                                                  │     │
│  └──────────────────────────────────────────────────┘     │
│                                                           │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐         │
│  │ 🔥 Racha    │ │ 🏆 Ranking  │ │ ✅ Misiones │         │
│  │ 14 días     │ │ #4 de 42    │ │ 5 completas │         │
│  └─────────────┘ └─────────────┘ └─────────────┘         │
│                                                           │
│  🛡 Ausencias Justificadas: 1                             │
│    14/05 · Clase 5 · Médica → Racha/Asistencia OK         │
└───────────────────────────────────────────────────────────┘
```

### 5.3 Ranking con Guardianes

```
  #  │  Guardián    │ Estudiante          │    XP  │ Racha │
 ────┼──────────────┼─────────────────────┼────────┼───────┤
  1  │ [🌙Luna E6]  │ Ana García          │ 5,200  │ 🔥 34 │
  2  │ [✨Nox  E4]  │ Luis Pérez          │ 1,450  │ 🔥 12 │
  3  │ [🔥Ignis E3] │ Tú (Matías)         │   540  │ 🔥  7 │
  4  │ [🌿Flora E1] │ Carlos Ruiz         │    80  │ 🔥  2 │
```

> Cada guardián muestra su tipo + etapa junto al nombre del estudiante — es su identidad visual única en el ranking.

### 5.4 Panel Docente — Monitoreo Soft Skills (actualizado)

Nueva columna en la tabla de Soft Skills:

```
│ Estudiante │ ... │ % Asistencia Etapa │ Justificaciones │
│────────────│─────│────────────────────│─────────────────│
│ Ana García │ ... │ 78% (1 justif.)    │ 1 activa 🛡    │
│ Luis Pérez │ ... │ 90%                │ -               │
```

### 5.5 Sesión Activa con Micro-misión vinculada

Nueva sección en la pantalla del docente de sesión activa:

```
┌──────────────────────────────────────────────────────┐
│  📖 Misión de Clase Activa                           │
│  "¿Qué conexión ves entre este tema y la vida real?" │
│                                                      │
│  Tipo: Reflexión · Requiere aprobación               │
│  Completadas: 12 / 30 estudiantes (40%)              │
│                                                      │
│  [Ver respuestas →]                                  │
└──────────────────────────────────────────────────────┘
```

---

## 6. NUEVOS SERVICIOS A CREAR

### 6.1 `DailyMissionService`
```typescript
class DailyMissionService {
  // CRUD
  static create(data: CreateDailyMission): Promise<DailyMission>
  static update(id: string, data: Partial<DailyMission>): Promise<void>
  static delete(id: string): Promise<void>
  
  // Queries
  static getByDate(courseId: string, date: string): Promise<DailyMission | null>
  static getByStage(stageId: string): Promise<DailyMission[]>
  static getByDateRange(courseId: string, from: string, to: string): Promise<DailyMission[]>
  
  // Completions
  static getCompletion(userId: string, missionId: string): Promise<DailyMissionCompletion | null>
  static complete(data: CompleteDailyMission): Promise<void>
  static approve(completionId: string, docenteId: string): Promise<void>
  static reject(completionId: string, reason: string): Promise<void>
  
  // Docente — vista de pendientes
  static getPendingApprovals(courseId: string, date?: string): Promise<PendingCompletion[]>
}
```

### 6.2 `StreakService`
```typescript
class StreakService {
  static registerActivity(userId: string, trigger: StreakTrigger, date: string): Promise<void>
  static getCurrentStreak(userId: string): Promise<StreakData>
  static calculateDailyStreak(userId: string, date: string): Promise<boolean>
  static buyShield(userId: string): Promise<void>    // descuenta 100 XP
  static applyShield(userId: string, date: string): Promise<void>
  static checkMilestones(userId: string, newStreak: number): Promise<void>
  static pauseStreak(userId: string, reason: 'exam_period' | 'justification'): Promise<void>
}
```

### 6.3 `AbsenceJustificationService`
```typescript
class AbsenceJustificationService {
  static create(data: CreateJustification): Promise<AbsenceJustification>
  static revoke(id: string): Promise<void>
  static getByStudent(studentId: string, courseId: string): Promise<AbsenceJustification[]>
  static getBySession(sessionId: string): Promise<AbsenceJustification[]>
  static applyToStreak(justification: AbsenceJustification): Promise<void>
  
  // Cálculo de asistencia ajustada
  static getAdjustedAttendance(
    studentId: string, 
    stageId: string, 
    totalSessions: number,
    attendedSessions: number
  ): Promise<{ raw: number; adjusted: number; justifiedCount: number }>
}
```

### 6.4 Componente `KairosGuardian` (nuevo)
```typescript
// src/components/KairosGuardian/index.tsx
function KairosGuardian({ guardianType, xp, size, animated, showBadge, celebrating }: KairosGuardianProps)

// Helpers
function getGuardianPhase(xp: number): 0 | 1 | 2 | 3 | 4 | 5 | 6
function getGuardianStageName(type: GuardianType, phase: number): string   // ej: 'Dragonillo'
function getGuardianDescription(type: GuardianType, phase: number): string
function getGuardianColors(type: GuardianType): { primary: string; secondary: string; glow: string }
function getXpToNextPhase(xp: number): { needed: number; percent: number }

// Archivos SVG por mascota:
// src/components/KairosGuardian/guardians/ignis.tsx   (7 etapas)
// src/components/KairosGuardian/guardians/zara.tsx    (7 etapas)
// src/components/KairosGuardian/guardians/petra.tsx   (7 etapas)
// src/components/KairosGuardian/guardians/luna.tsx    (7 etapas)
// src/components/KairosGuardian/guardians/flora.tsx   (7 etapas)
// src/components/KairosGuardian/guardians/nox.tsx     (7 etapas)

// Pantalla de selección inicial:
// src/components/KairosGuardian/GuardianSelector.tsx
```

---

## 7. REGLAS FIRESTORE ACTUALIZADAS

```
// Justificaciones — solo docentes del curso pueden crear/editar
match /absence_justifications/{justId} {
  allow read: if isAuthenticatedStudent() || isAuthenticatedDocente();
  allow create, update: if isDocenteOfCourse(resource.data.course_id);
  allow delete: if false; // No se borran, solo se revocan
}

// Daily missions — docentes crean, estudiantes leen
match /daily_missions/{missionId} {
  allow read: if isAuthenticated();
  allow create, update, delete: if isDocenteOfCourse(resource.data.course_id);
}

// Daily completions — estudiante solo ve las suyas, docente ve las de su curso
match /daily_mission_completions/{completionId} {
  allow read: if request.auth.uid == resource.data.user_id 
               || isDocenteOfCourse(resource.data.course_id);
  allow create: if request.auth.uid == resource.data.user_id;
  allow update: if isDocenteOfCourse(resource.data.course_id); // solo para aprobar
}
```

---

## 8. ANÁLISIS DE IMPACTO EN CÓDIGO EXISTENTE

| Archivo | Cambio requerido | Prioridad |
|---|---|---|
| `src/types/soft-skill.types.ts` | Agregar `'responsabilidad'` a `SoftSkillType` | P1 |
| `src/types/user.types.ts` | Agregar `streak_data`, `guardian_type`, `guardian_nickname`, `guardian_type_changed_at` | P1 |
| `src/types/course.types.ts` | Agregar `course_values` a `Course` | P2 |
| `src/services/soft-skill.service.ts` | Agregar `getDefaultMetadata('responsabilidad')` + `updateResponsabilidadXP()` | P1 |
| `src/services/progress.service.ts` | Al `completeTask()`: comparar `completed_at` vs `mission.end_time`, llamar `updateResponsabilidadXP` | P1 |
| `src/services/attendance.service.ts` | Al `recordAttendance()`: llamar `StreakService.registerActivity('qr', ...)` | P2 |
| `src/services/insignia.service.ts` | Agregar config de `'responsabilidad'` a `BADGES_CONFIG` | P1 |
| `src/pages/Estudiante/Dashboard.tsx` | Agregar widget `BitacoraWidget` | P1 |
| `src/pages/Estudiante/Profile.tsx` | Agregar sección `KairosGuardian` + `GuardianSelector` (primera vez) | P2 |
| `src/pages/Docente/SessionManagement.tsx` | Agregar lista de ausentes con botón justificar + misión vinculada | P2 |
| `src/pages/Docente/Monitoreo.tsx` | Actualizar cálculo % asistencia con justificaciones, mostrar guardián 24px | P2 |
| `firestore.indexes.json` | Agregar 6 nuevos índices | P1 |
| `firestore.rules` | Agregar reglas para daily_missions, completions, justificaciones | P1 |

---

## 9. PLAN DE IMPLEMENTACIÓN POR FASES (actualizado)

### FASE 0 — Fundamentos de datos (3-4 días)
- [ ] Agregar `'responsabilidad'` a `SoftSkillType` y `BadgeType`
- [ ] Agregar `streak_data` + `guardian_name` a `User` type
- [ ] Agregar `course_values` a `Course` type
- [ ] Crear `daily-mission.types.ts` con todos los interfaces
- [ ] Crear `absence-justification.types.ts`
- [ ] Actualizar `firestore.indexes.json` con 6 nuevos índices
- [ ] Actualizar `firestore.rules` con nuevas colecciones
- [ ] Desplegar reglas e índices a Firebase

### FASE 1 — Insignia de Responsabilidad (2-3 días)
- [ ] Agregar `getDefaultMetadata('responsabilidad')` en `soft-skill.service.ts`
- [ ] Crear `updateResponsabilidadXP()` en `soft-skill.service.ts`
- [ ] Agregar config `'responsabilidad'` en `BADGES_CONFIG` de `insignia.service.ts`
- [ ] Modificar `progress.service.completeTask()`: detectar on-time + llamar updateResponsabilidadXP
- [ ] Modificar `progress.service.completeTaskWithApproval()`: idem

### FASE 2 — Bitácora del Héroe — Backend (4-5 días)
- [ ] Crear `daily-mission.service.ts` completo
- [ ] Crear `streak.service.ts` completo
- [ ] Modificar `attendance.service.ts`: registrar trigger QR en streak
- [ ] Implementar lógica de escudo (compra, activación, consumo)
- [ ] Implementar `checkMilestones()` con badges y bonus XP

### FASE 3 — Bitácora del Héroe — UI Estudiante (5-6 días)
- [ ] Componente `BitacoraWidget` para Dashboard
- [ ] Página `BitacoraDetail` con formulario por tipo (reflection/rating/choice)
- [ ] Componente `StreakHeatmap` (7 días)
- [ ] Componente `ShieldPurchase`
- [ ] Animaciones: llama crece, milestone celebration
- [ ] Página `MiBitacora` (historial + heatmap 90 días)

### FASE 4 — Guardianes Kairos — Los 6 (5-6 días)
- [ ] Crear componente base `KairosGuardian/index.tsx` con props y helpers
- [ ] Crear `GuardianSelector.tsx` — pantalla de selección inicial (6 cartas)
- [ ] Crear SVG etapa 0 (dormido) para los 6 guardianes: ignis, zara, petra, luna, flora, nox
- [ ] Crear SVG etapas 1-3 (formas jóvenes) para los 6 guardianes
- [ ] Crear SVG etapas 4-6 (formas adultas y legendarias) para los 6 guardianes
- [ ] Integrar en `Profile.tsx`: guardián grande (96px), barra XP, botón cambiar (1 vez)
- [ ] Integrar en `Dashboard.tsx`: widget pequeño (48px) con XP a próxima etapa
- [ ] Integrar en ranking (32px junto al nombre)
- [ ] Integrar en Monitoreo del docente (24px junto al nombre)
- [ ] Animación idle CSS (bobbing 2s loop)
- [ ] Animación evolución (scale burst al cruzar umbral XP)
- [ ] Animación celebración (salto al completar micro-misión)
- [ ] Guardar `guardian_type` al elegir, manejar cambio único permitido

### FASE 5 — Ausencias Justificadas (3-4 días)
- [ ] Crear `absence-justification.service.ts`
- [ ] Modificar `SessionManagement.tsx`: botón "Justificar ausencia" en lista de ausentes
- [ ] Modal de registro de justificación
- [ ] Modificar `Monitoreo.tsx`: cálculo de % asistencia ajustada
- [ ] Integrar justificaciones con `StreakService` (proteger racha)
- [ ] Vista en perfil del estudiante

### FASE 6 — Panel Docente Bitácora (3-4 días)
- [ ] Sección "Bitácora del Héroe" en gestión de cursos
- [ ] CRUD de micro-misiones (formulario por tipo)
- [ ] Vista de cumplimiento diario (% del curso)
- [ ] Vista de aprobaciones pendientes
- [ ] Vinculación de micro-misión a sesión activa
- [ ] Banco de plantillas (10-15 misiones predefinidas por valor)

### FASE 7 — Notificaciones y pulido (2-3 días)
- [ ] Notificaciones in-app con `NotificationPanel` existente
- [ ] Página configuración de valores del curso
- [ ] Modo pausa de etapa (docente congela racha)
- [ ] Tests de regresión

---

## 10. ESTIMACIÓN TOTAL

| Fase | Días estimados | Prioridad |
|---|---|---|
| Fase 0 — Datos | 3-4 | Crítica |
| Fase 1 — Responsabilidad | 2-3 | Crítica |
| Fase 2 — Bitácora Backend | 4-5 | Alta |
| Fase 3 — Bitácora UI | 5-6 | Alta |
| Fase 4 — Guardianes Kairos (6 × 7 etapas SVG) | 5-6 | Media-Alta |
| Fase 5 — Ausencias Justificadas | 3-4 | Alta |
| Fase 6 — Panel Docente | 3-4 | Alta |
| Fase 7 — Pulido | 2-3 | Media |
| **TOTAL** | **27-36 días** | |

> Implementando en paralelo donde sea posible (ej: Fase 2 y Fase 4 pueden ir en paralelo una vez definidos los tipos), se puede reducir a 20-25 días de trabajo efectivo.

> **Nota sobre SVGs:** Los 6 guardianes × 7 etapas = 42 SVGs distintos. La estrategia es crear primero el scaffold completo de los 6 guardianes en etapa 0 (huevo/dormido), luego iterar por etapas. El sistema funciona desde el primer día aunque las etapas superiores sean temporalmente similares a las anteriores.

---

## 11. MI VALORACIÓN FINAL

### ¿El sistema completo es coherente?

**Sí, y hay una sinergia muy poderosa entre los tres nuevos elementos:**

1. **El Guardián** crea apego emocional. Ya no eres "Matías con 540 XP" — eres "Matías con su Guardián Aprendiz que está por evolucionar". Eso crea motivación intrínseca para ganar XP.

2. **La Bitácora** crea el hábito diario. El motivo para entrar todos los días ya no es artificial — es una reflexión de 5 minutos sobre algo pedagógicamente valioso.

3. **Las Ausencias Justificadas** hacen el sistema justo. Sin esto, el sistema podría percibirse como punitivo. Con esto, los alumnos confían en que el docente los apoya, no los castiga.

4. **Las micro-misiones con aprobación** añaden calidad sin fricción excesiva: la racha se acredita al ENVIAR (no al aprobar), pero el XP solo se otorga cuando el docente revisó. Esto es exactamente como funciona la entrega de misiones regulares.

### ¿Cuál es el riesgo más alto?

**Que el docente no cargue las micro-misiones a tiempo.** Solución: banco de plantillas predefinidas + misión genérica de respaldo activada automáticamente si no hay una para el día.

### Orden de implementación recomendado

Si hay limitaciones de tiempo, el orden de impacto descendente es:
1. **Bitácora (Fases 0-3)** → resuelve el problema central de bajo uso
2. **Guardián Kairos (Fase 4)** → máximo impacto emocional con costo técnico medio
3. **Ausencias Justificadas (Fase 5)** → hace el sistema justo
4. **Panel docente Bitácora (Fase 6)** → necesario para que el docente cree contenido
5. **Refinamientos (Fase 7)**

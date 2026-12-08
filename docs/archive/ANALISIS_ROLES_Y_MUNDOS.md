# Análisis UI/UX y Flujos: Verificación de Roles y Sistema de Mundos

## 🔍 ANÁLISIS DEL PROBLEMA ACTUAL

### Problema 1: ¿Un alumno puede registrarse como docente?

#### Estado Actual
```
Usuario → /register
↓
Selecciona libremente: [👤 Estudiante] o [👨‍🏫 Docente]
↓
Sistema crea cuenta sin verificación
```

**❌ PROBLEMA CRÍTICO:**
- **SÍ**, cualquier persona puede registrarse como docente
- No hay verificación de identidad
- No hay aprobación administrativa
- Riesgo de seguridad y suplantación
- Cualquiera podría crear misiones falsas

#### Escenarios de Abuso Potencial
1. **Estudiante malicioso:**
   - Se registra como docente
   - Crea misiones falsas con recompensas altas
   - Obtiene XP injustamente
   
2. **Persona externa:**
   - Se registra como docente
   - Accede a información de estudiantes
   - Modifica contenido académico

3. **Estudiante curioso:**
   - Quiere "ver cómo se ve el panel de docente"
   - Crea cuenta de docente por error
   - Confusión en el sistema

---

### Problema 2: ¿Qué es un "Mundo" y por qué se selecciona?

#### Concepto de Mundo (World)

**Definición según el sistema:**
Un "Mundo" es una **instancia aislada** del sistema de gamificación.

**Estructura en Base de Datos:**
```typescript
World {
  id: string
  name: string                    // Ej: "ULIMA 2025-1", "Colegio ABC"
  description?: string            // Descripción opcional
  is_active: boolean              // Si acepta nuevos usuarios
  created_at: Timestamp
  updated_at: Timestamp
}
```

#### ¿Qué contiene un Mundo?

```
Mundo: "ULIMA 2025-1"
├── Docentes (asignados a este mundo)
├── Estudiantes (asignados a este mundo)
├── Cursos (creados por docentes de este mundo)
├── Misiones (creadas en cursos de este mundo)
├── Sindicatos (formados por estudiantes de este mundo)
├── Rankings (solo estudiantes de este mundo)
└── Logros/Badges (dentro de este mundo)
```

#### Relación Docente-Mundo-Estudiante

```
MUNDO: "Universidad Lima - Ciclo 2025-1"
│
├─── DOCENTE: Juan Pérez
│    └─── Crea CURSO: "Programación Web"
│         └─── Crea MISIONES en su curso
│              └─── Estudiantes del MISMO MUNDO las ven
│
├─── ESTUDIANTE: María García (world_id: ULIMA-2025-1)
│    ├─── Ve cursos de docentes de SU mundo
│    └─── Compite en rankings con estudiantes de SU mundo
│
└─── ESTUDIANTE: Pedro López (world_id: ULIMA-2025-1)
     └─── Solo ve contenido de docentes de ULIMA-2025-1
```

#### ¿Por qué se elige al inicio?

**Razón de diseño:**
- **Aislamiento de datos:** Estudiantes de la ULIMA no ven cursos de la UPC
- **Rankings separados:** Cada institución tiene su propio leaderboard
- **Gestión independiente:** Cada institución administra su contenido
- **Escalabilidad:** Una instalación sirve a múltiples instituciones

#### ❌ PROBLEMA ACTUAL:

**En el registro actual:**
```
Usuario → Selecciona: "ULIMA 2025-1"
↓
Se registra como DOCENTE
↓
¿Es realmente docente de la ULIMA?  ❌ NO VERIFICADO
```

**Escenarios problemáticos:**

1. **Estudiante de la ULIMA se registra como docente de la ULIMA**
   - Accede al panel de docente
   - Puede crear cursos falsos
   - Contamina el sistema

2. **Persona externa se registra como docente de la ULIMA**
   - No pertenece a la institución
   - Crea contenido no autorizado

3. **Confusión en la selección de mundo**
   - Usuario ve lista de todos los mundos activos
   - No sabe cuál elegir
   - Elige uno equivocado por error

---

## 📊 ANÁLISIS DE FLUJOS ACTUALES

### Flujo 1: Registro de Estudiante (Actual)

```
┌─────────────────────────────────────────────────┐
│  Usuario va a /register                         │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│  Selecciona ROL: [Estudiante]                   │
│  Selecciona MUNDO: [ULIMA 2025-1]               │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│  Sistema crea:                                   │
│  - Usuario Auth                                  │
│  - Perfil Firestore (role: estudiante)          │
│  ✅ ESTADO: is_active = true                     │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│  Acceso INMEDIATO a /estudiante/dashboard       │
│  ✅ Puede ver cursos y misiones                  │
└─────────────────────────────────────────────────┘
```

**✅ FUNCIONA BIEN PARA ESTUDIANTES**

---

### Flujo 2: Registro de Docente (Actual - PROBLEMÁTICO)

```
┌─────────────────────────────────────────────────┐
│  Usuario va a /register                         │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│  Selecciona ROL: [Docente]  ⚠️                  │
│  Selecciona MUNDO: [ULIMA 2025-1] ⚠️            │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│  Sistema crea:                                   │
│  - Usuario Auth                                  │
│  - Perfil Firestore (role: docente) ⚠️          │
│  ✅ ESTADO: is_active = true ❌ PROBLEMA         │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│  Acceso INMEDIATO a /docente/dashboard ❌       │
│  ✅ Puede crear cursos sin verificación ❌       │
│  ✅ Puede asignar misiones ❌                    │
└─────────────────────────────────────────────────┘
```

**❌ PROBLEMA: No hay verificación de identidad**

---

### Flujo 3: Registro de Admin (Actual - CORRECTO)

```
┌─────────────────────────────────────────────────┐
│  Admin ejecuta: npx tsx scripts/createAdmin.ts │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│  Script crea:                                    │
│  - Usuario Auth                                  │
│  - Perfil Firestore (role: admin)               │
│  - world_id: null (no pertenece a mundo)        │
│  ✅ ESTADO: is_active = true                     │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│  Login manual con credenciales                  │
│  Acceso a /admin/dashboard                      │
│  ✅ Puede crear mundos                           │
│  ✅ Puede gestionar docentes                     │
└─────────────────────────────────────────────────┘
```

**✅ FUNCIONA CORRECTAMENTE**

---

## 💡 PROPUESTAS DE SOLUCIÓN

### Opción 1: Sistema de Aprobación de Docentes (RECOMENDADA)

#### Concepto
Los docentes se **registran como "pendientes"** y el admin los **aprueba manualmente**.

#### Nuevo Flujo Propuesto

```
┌─────────────────────────────────────────────────┐
│  Usuario va a /register                         │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│  Selecciona ROL: [Docente]                      │
│  Selecciona MUNDO: [ULIMA 2025-1]               │
│  ➕ NUEVO: Ingresa datos verificables:          │
│     - Código de empleado                        │
│     - Email institucional (@ulima.edu.pe)       │
│     - Documento de identidad                    │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│  Sistema crea:                                   │
│  - Usuario Auth                                  │
│  - Perfil Firestore (role: docente)             │
│  ❌ ESTADO: is_active = FALSE ✨ NUEVO           │
│  ➕ verification_status: "pending"              │
│  ➕ verification_data: { employee_id, ... }     │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│  Mensaje al usuario:                            │
│  "Tu cuenta ha sido creada. Un administrador    │
│   revisará tu solicitud en las próximas 24-48h" │
│  ❌ NO puede acceder a /docente/dashboard       │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│  Admin recibe notificación                      │
│  Va a /admin/docentes-pendientes                │
│  Ve lista de solicitudes pendientes             │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│  Admin revisa:                                   │
│  - Datos proporcionados                         │
│  - Email institucional                          │
│  - Código de empleado                           │
│                                                  │
│  Decide: [✅ Aprobar] o [❌ Rechazar]           │
└─────────────┬───────────────────────────────────┘
              │
              ▼
         ┌────┴────┐
         │         │
    APROBAR    RECHAZAR
         │         │
         ▼         ▼
┌─────────────┐ ┌──────────────────┐
│ is_active   │ │ verification:    │
│ = TRUE ✅   │ │ "rejected"       │
│             │ │ Usuario recibe   │
│ Notificación│ │ email explicando │
│ al docente  │ │ rechazo          │
│             │ │                  │
│ Acceso a    │ │ ❌ Sin acceso    │
│ dashboard   │ │                  │
└─────────────┘ └──────────────────┘
```

#### Cambios Técnicos Requeridos

##### 1. Actualizar User Types
```typescript
// src/types/user.types.ts

export type VerificationStatus = 'pending' | 'approved' | 'rejected';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  world_id: string | null;
  is_active: boolean;  // FALSE para docentes pendientes
  
  // ✨ NUEVO: Verificación de docentes
  verification_status?: VerificationStatus;
  verification_data?: {
    employee_id?: string;
    institutional_email?: string;
    document_id?: string;
    phone?: string;
  };
  verification_date?: Timestamp;
  verified_by?: string; // Admin user ID
  rejection_reason?: string;
  
  xp_total?: number;
  syndicate_id?: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}
```

##### 2. Modificar Register.tsx
```typescript
// Para docentes, agregar campos adicionales:
- Código de empleado
- Email institucional (validar dominio)
- Documento de identidad
- Teléfono de contacto
```

##### 3. Modificar AuthContext signup()
```typescript
if (role === 'docente') {
  // Crear con is_active = false
  await userService.create({
    email,
    name,
    role: 'docente',
    world_id,
    is_active: false,  // ✨ Pendiente de aprobación
    verification_status: 'pending',
    verification_data: {
      employee_id,
      institutional_email,
      document_id
    }
  });
  
  // Mostrar mensaje diferente
  return { 
    success: true, 
    needsApproval: true 
  };
}
```

##### 4. Nueva Página: Docentes Pendientes
```
/admin/docentes-pendientes
```

Muestra:
- Lista de docentes con `verification_status: 'pending'`
- Datos de verificación proporcionados
- Botones: [Aprobar] [Rechazar]
- Modal para rechazar con razón

##### 5. Actualizar PrivateRoute
```typescript
// Verificar is_active además de role
if (userProfile && !userProfile.is_active) {
  return <PendingApprovalPage />;
}
```

##### 6. Nueva Página: Pending Approval
```
/pending-approval
```

Mensaje:
```
🕐 Tu cuenta está en revisión

Hemos recibido tu solicitud para ser docente en [Mundo].
Un administrador revisará tu información en las próximas 24-48 horas.

Recibirás un correo cuando tu cuenta sea aprobada.

Datos enviados:
- Email: ...
- Código de empleado: ...
```

---

### Opción 2: Códigos de Invitación para Docentes

#### Concepto
Solo docentes con **código de invitación válido** pueden registrarse.

#### Flujo

```
┌─────────────────────────────────────────────────┐
│  Admin crea código de invitación                │
│  Código: ULIMA-DOC-2025-X7Y9                    │
│  Mundo: ULIMA 2025-1                            │
│  Usos: 1 vez                                    │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│  Admin envía código al docente por email        │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│  Usuario va a /register                         │
│  Selecciona ROL: [Docente]                      │
│  ➕ Ingresa CÓDIGO DE INVITACIÓN                │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│  Sistema valida código:                         │
│  - ¿Existe?                                     │
│  - ¿No usado?                                   │
│  - ¿Mundo correcto?                             │
└─────────────┬───────────────────────────────────┘
              │
         ┌────┴────┐
         │         │
    VÁLIDO    INVÁLIDO
         │         │
         ▼         ▼
┌─────────────┐ ┌──────────────────┐
│ Crea cuenta │ │ ❌ Error:        │
│ is_active   │ │ "Código inválido"│
│ = TRUE ✅   │ │                  │
│             │ │ No puede         │
│ Marca código│ │ registrarse      │
│ como usado  │ │                  │
└─────────────┘ └──────────────────┘
```

**Ventajas:**
- ✅ Control total del admin
- ✅ No hay solicitudes pendientes que revisar
- ✅ Docente tiene acceso inmediato si código válido

**Desventajas:**
- ❌ Admin debe crear códigos manualmente
- ❌ Proceso menos automatizado
- ❌ Docentes deben esperar el código

---

### Opción 3: Registro Solo de Estudiantes + Admin Crea Docentes

#### Concepto
Los **docentes NO se registran**, son **creados por el admin**.

#### Flujo

```
┌─────────────────────────────────────────────────┐
│  /register solo permite ROL: [Estudiante]      │
│  Opción [Docente] NO existe                     │
└─────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────┐
│  Admin va a /admin/docentes/nuevo              │
│  Ingresa datos del docente:                     │
│  - Nombre completo                              │
│  - Email institucional                          │
│  - Código de empleado                           │
│  - Mundo asignado                               │
│  - Password temporal                            │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│  Sistema:                                        │
│  - Crea usuario Auth                            │
│  - Crea perfil Firestore (role: docente)       │
│  - Envía email con credenciales                 │
│  - is_active = TRUE                             │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│  Docente recibe email:                          │
│  "Tu cuenta ha sido creada"                     │
│  Email: ...                                     │
│  Password: ... (debe cambiar en primer login)   │
└─────────────┬───────────────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────┐
│  Docente hace login                             │
│  Sistema fuerza cambio de password              │
│  Acceso a /docente/dashboard                    │
└─────────────────────────────────────────────────┘
```

**Ventajas:**
- ✅ Control absoluto
- ✅ No hay riesgo de suplantación
- ✅ Admin tiene registro de todos los docentes

**Desventajas:**
- ❌ Admin debe crear cada cuenta manualmente
- ❌ No escalable para muchos docentes
- ❌ Docentes no pueden auto-registrarse

---

## 🎯 RECOMENDACIÓN: SOLUCIÓN HÍBRIDA

Combinar **Opción 1** (Aprobación) con elementos de **Opción 2** (Códigos).

### Sistema Recomendado

#### Para Estudiantes:
```
✅ Registro libre
✅ Acceso inmediato
✅ Seleccionan su mundo
```

#### Para Docentes:
```
Opción A: Registro con código de invitación
  → Acceso inmediato si código válido
  → Admin controla quién recibe códigos

Opción B: Registro con aprobación manual
  → Ingresan datos verificables
  → is_active = false hasta aprobación
  → Admin revisa en 24-48h
```

#### Para Admin:
```
✅ Panel para:
  - Crear códigos de invitación docente
  - Revisar solicitudes pendientes
  - Aprobar/rechazar docentes
  - Crear docentes directamente
```

---

## 📋 IMPLEMENTACIÓN RECOMENDADA (PASO A PASO)

### FASE 1: Validación de Email Institucional

```typescript
// En Register.tsx, para docentes:

const validateInstitutionalEmail = (email: string, world: World) => {
  // Validar que el email sea del dominio de la institución
  const allowedDomains = world.allowed_email_domains || [];
  
  const emailDomain = email.split('@')[1];
  
  if (!allowedDomains.includes(emailDomain)) {
    return {
      valid: false,
      error: `Debes usar un email institucional (@${allowedDomains.join(', @')})`
    };
  }
  
  return { valid: true };
};
```

**Agregar a World:**
```typescript
interface World {
  ...
  allowed_email_domains?: string[];  // ['ulima.edu.pe', 'ulima.pe']
}
```

### FASE 2: Estado Pendiente para Docentes

```typescript
// Modificar signup() en AuthContext

if (role === 'docente') {
  // Validar email institucional
  const selectedWorld = await worldService.getById(world_id);
  const emailValidation = validateInstitutionalEmail(email, selectedWorld);
  
  if (!emailValidation.valid) {
    throw new Error(emailValidation.error);
  }
  
  // Crear con estado pendiente
  await userService.create({
    email,
    name,
    role: 'docente',
    world_id,
    is_active: false,  // ✨ Pendiente
    verification_status: 'pending',
    verification_data: {
      employee_id,
      institutional_email: email,
      phone
    }
  });
  
  return { 
    success: true,
    needsApproval: true,
    message: 'Tu cuenta será revisada por un administrador'
  };
}
```

### FASE 3: Página de Docentes Pendientes

```
/admin/docentes-pendientes
```

Componente: `src/pages/Admin/DocentesPendientes.tsx`

Funciones:
- Listar docentes con `verification_status: 'pending'`
- Mostrar datos de verificación
- Botón "Aprobar" → `is_active = true`
- Botón "Rechazar" → `verification_status = 'rejected'`
- Enviar notificación al docente

### FASE 4: Página de Estado Pendiente

```
/pending-approval
```

Componente: `src/pages/PendingApproval.tsx`

Mensaje:
- Tu cuenta está en revisión
- Datos enviados
- Tiempo estimado de respuesta
- Contacto de soporte

### FASE 5: Notificaciones

- Email al docente cuando es aprobado/rechazado
- Notificación en app si ya está logueado
- Badge de notificación para admin (solicitudes pendientes)

---

## 🌍 MEJORA DEL SISTEMA DE MUNDOS

### Problema Actual: Selección Confusa

**Usuario ve:**
```
🌍 Selecciona tu Mundo:
  [ ] ULIMA 2025-1
  [ ] UPC 2025-1
  [ ] Colegio San Agustín
  [ ] ...
```

**❌ Problemas:**
- No sabe cuál elegir
- Puede elegir el equivocado
- No hay descripción clara

### Solución 1: Búsqueda de Mundos

```tsx
// En Register.tsx

<div className="space-y-2">
  <label>Busca tu Institución</label>
  
  <input
    type="text"
    placeholder="Escribe el nombre de tu universidad o colegio..."
    value={searchQuery}
    onChange={(e) => setSearchQuery(e.target.value)}
  />
  
  {filteredWorlds.length > 0 ? (
    <div className="grid gap-3">
      {filteredWorlds.map(world => (
        <button
          onClick={() => setSelectedWorld(world)}
          className={`p-4 border-2 rounded-xl text-left ${
            selectedWorld?.id === world.id
              ? 'border-primary-500 bg-primary-50'
              : 'border-gray-200'
          }`}
        >
          <h3 className="font-bold">{world.name}</h3>
          <p className="text-sm text-gray-600">{world.description}</p>
          <p className="text-xs text-gray-500 mt-2">
            {world.students_count} estudiantes • {world.courses_count} cursos
          </p>
        </button>
      ))}
    </div>
  ) : (
    <p className="text-gray-500 text-sm">
      No encontramos tu institución. 
      <button className="text-primary-600">Solicitar creación</button>
    </p>
  )}
</div>
```

### Solución 2: Códigos de Mundo

```tsx
// Alternativa: Usuario ingresa código del mundo

<div className="space-y-2">
  <label>Código de tu Institución</label>
  <p className="text-sm text-gray-600">
    Este código te lo proporciona tu institución
  </p>
  
  <input
    type="text"
    placeholder="Ej: ULIMA-2025-1"
    value={worldCode}
    onChange={(e) => setWorldCode(e.target.value.toUpperCase())}
  />
  
  {worldCodeValid && (
    <div className="bg-green-50 p-3 rounded-lg">
      <p className="text-green-700 font-medium">
        ✓ {matchedWorld.name}
      </p>
      <p className="text-sm text-green-600">
        {matchedWorld.description}
      </p>
    </div>
  )}
</div>
```

**Ventajas:**
- Menos confusión
- Solo los que tienen el código pueden entrar
- Control de la institución

### Solución 3: Detección Automática por Email

```typescript
// En Register.tsx, cuando ingresa email

const detectWorldFromEmail = async (email: string) => {
  const domain = email.split('@')[1];
  
  // Buscar mundo por dominio
  const worlds = await worldService.getByEmailDomain(domain);
  
  if (worlds.length === 1) {
    // Auto-seleccionar
    setSelectedWorld(worlds[0]);
    setWorldAutoDetected(true);
  } else if (worlds.length > 1) {
    // Mostrar opciones filtradas
    setFilteredWorlds(worlds);
  }
};

// Usuario ingresa: juan.perez@ulima.edu.pe
// → Sistema auto-detecta: "ULIMA 2025-1"
// → Usuario confirma o cambia
```

---

## 📊 COMPARACIÓN DE SOLUCIONES

| Aspecto | Aprobación Manual | Códigos Invitación | Admin Crea Todo |
|---------|-------------------|-------------------|-----------------|
| **Seguridad** | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ |
| **UX Docente** | ⭐⭐⭐ (espera) | ⭐⭐⭐⭐ (si tiene código) | ⭐⭐ (no se registra) |
| **UX Admin** | ⭐⭐⭐ (revisar solicitudes) | ⭐⭐⭐⭐ (crear códigos) | ⭐⭐ (crear cada uno) |
| **Escalabilidad** | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐ |
| **Automatización** | ⭐⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐ |
| **Complejidad Técnica** | ⭐⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐ |

---

## ✅ RECOMENDACIÓN FINAL

### IMPLEMENTAR: Sistema de Aprobación + Email Institucional

```
1️⃣ ESTUDIANTES:
   ✅ Registro libre con cualquier email
   ✅ Selección de mundo con búsqueda
   ✅ Acceso inmediato

2️⃣ DOCENTES:
   ✅ Registro con email institucional (@institución.edu)
   ✅ Validación de dominio según mundo
   ✅ Estado: is_active = FALSE (pendiente)
   ✅ Campos adicionales: código empleado, teléfono
   ✅ Página "En revisión" después de registro

3️⃣ ADMIN:
   ✅ Panel "Docentes Pendientes"
   ✅ Revisión de datos
   ✅ Aprobar/Rechazar con un click
   ✅ Notificación automática al docente

4️⃣ MUNDOS:
   ✅ Búsqueda por nombre
   ✅ Auto-detección por dominio email (opcional)
   ✅ Descripción clara y visible
   ✅ Estadísticas (# estudiantes, # cursos)
```

### Flujo Final Propuesto

```
ESTUDIANTE:
Register → Selecciona "Estudiante" → Busca mundo → ✅ Acceso inmediato

DOCENTE:
Register → Selecciona "Docente" → Email institucional → Código empleado
  → ⏳ Página "En revisión" → Admin aprueba → ✅ Acceso a dashboard

ADMIN:
Script createAdmin → Login → Crea mundos → Revisa docentes pendientes
  → Aprueba/Rechaza → Gestiona sistema
```

---

## 🛠️ ¿Quieres que implemente alguna de estas soluciones?

**Opciones:**

**A) Sistema completo de aprobación** (~500 líneas)
- Modificar User types
- Actualizar Register.tsx
- Nueva página DocentesPendientes
- Nueva página PendingApproval
- Lógica de aprobación/rechazo

**B) Solo validación de email institucional** (~100 líneas)
- Agregar allowed_email_domains a World
- Validar en Register.tsx
- Mensaje de error claro

**C) Mejorar selección de mundos** (~150 líneas)
- Búsqueda/filtrado
- Auto-detección por email
- Mejores descripciones

**D) Todo lo anterior** (~750 líneas)
- Solución completa y robusta

**¿Cuál prefieres que implementemos?**

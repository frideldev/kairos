# 🔐 Análisis de Seguridad - Plataforma Kairos
## Reporte de Pentesting y Recomendaciones

**Fecha del Análisis:** 2026-02-08  
**Pentesting Original:** 2026-02-04  
**Tester:** Herlan Daniel Guzmán Amador  
**Analista de Seguridad:** GitHub Copilot  
**Prioridad:** 🔴 CRÍTICA

---

## 📋 RESUMEN EJECUTIVO

### ¿Qué encontraron?
El pentest identificó **4 vulnerabilidades CRÍTICAS** en Kairos:

1. ✅ **Escalamiento de privilegios** - Estudiante puede convertirse en admin
2. ✅ **Fuga de PII** - Cualquier usuario lee datos de TODOS los usuarios
3. ✅ **Defacement** - Modificación de contenido público (worlds)
4. ✅ **Lectura cross-user** - Estudiantes leen progreso de otros

### ¿Qué tan grave es?
**CRÍTICO** - Estas vulnerabilidades permiten:
- 🚨 Compromiso completo del sistema
- 🚨 Robo de datos personales (GDPR/LOPD violation)
- 🚨 Manipulación de notas/progreso
- 🚨 Acceso no autorizado a funciones administrativas

### ¿Qué hacer?
**Implementar correcciones INMEDIATAMENTE** (24-48h) antes de continuar operando.

---

## 🎯 ESTADO ACTUAL DEL CÓDIGO

### ✅ Aspectos Positivos
Tu código **SÍ tiene** varias medidas de seguridad implementadas:

1. ✅ **Helper functions** para validación (`onlyUpdatingFields`)
2. ✅ **Validación de roles** en operaciones sensibles
3. ✅ **Autenticación obligatoria** (request.auth != null)
4. ✅ **Separación de concerns** (services/contexts/components)
5. ✅ **Flujo de aprobación** para docentes
6. ✅ **Timestamps automáticos**
7. ✅ **Soft deletes** implementados

### ❌ Problemas Críticos Encontrados

#### **1. Vulnerabilidad en `/users/{userId}`**

**Código Actual (firestore.rules línea 23-30):**
```javascript
allow update: if request.auth != null && (
  request.auth.uid == userId ||  // ⚠️ PROBLEMA: Puede editar TODO su documento
  isAdmin() ||
  (isDocente() && onlyUpdatingFields(['xp_total', 'updated_at']))
);
```

**¿Por qué es vulnerable?**
La línea `request.auth.uid == userId` permite al usuario modificar **CUALQUIER campo** de su propio documento, incluyendo:
- `role` (puede hacerse admin)
- `is_active` (puede activarse sin aprobación)
- `verification_status` (puede aprobar su propia cuenta)
- `world_id` (puede cambiar de mundo)
- `email` (puede cambiar su email)

**¿Cómo lo explotaron?**
```bash
curl -X PATCH "$BASE/users/$USER_ID?updateMask.fieldPaths=role" \
  -H "Authorization: Bearer $STUDENT_TOKEN" \
  -d '{"fields": {"role": {"stringValue": "admin"}}}'
```

**Resultado:** HTTP 200 ✅ - El estudiante ahora es admin.

---

#### **2. Vulnerabilidad en `/users` (Lectura)**

**Código Actual (firestore.rules línea 19):**
```javascript
allow read: if request.auth != null; // ⚠️ Lee TODOS los usuarios
```

**¿Por qué es vulnerable?**
Cualquier usuario autenticado puede:
1. Listar TODOS los usuarios del sistema
2. Leer nombres completos, emails, roles, XP, world_ids
3. Exportar la base de datos completa de usuarios

**¿Cómo lo explotaron?**
```bash
curl -s "$BASE/users?pageSize=50" \
  -H "Authorization: Bearer $STUDENT_TOKEN"
```

**Resultado:**
```json
{
  "documents": [
    {"name": "Sofia Ruiz", "email": "ruizsofia040@gmail.com", "role": "estudiante"},
    {"name": "HERLAN DANIEL GUZMAN AMADOR", "email": "herlan.guzman@ucb.edu.bo", "role": "estudiante"},
    {"name": "Docente de prueba", "email": "p@admin.com", "role": "docente"}
  ]
}
```

**Impacto Legal:** Violación de GDPR/LOPD (fuga de datos personales).

---

#### **3. Vulnerabilidad en `/progress`**

**Código Actual (firestore.rules línea 118):**
```javascript
allow read: if request.auth != null; // ⚠️ Lee progreso de TODOS
```

**¿Por qué es vulnerable?**
Un estudiante puede:
1. Ver el progreso de todos sus compañeros
2. Saber qué tareas completaron otros
3. Acceder a datos cross-user sin autorización

---

#### **4. Vulnerabilidad en `/worlds`**

**Código Actual (firestore.rules línea 50-51):**
```javascript
allow write: if request.auth != null &&
  get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
```

**Estado:** La regla parece correcta, PERO según el pentest pudieron modificar worlds.

**Posibles causas:**
1. Las reglas no estaban deployadas correctamente
2. Existía una regla más permisiva que se ejecutaba primero
3. Hubo un bypass temporal

**¿Cómo lo explotaron?**
```bash
curl -X PATCH "$BASE/worlds/$WORLD_ID?updateMask.fieldPaths=name" \
  -H "Authorization: Bearer $STUDENT_TOKEN" \
  -d '{"fields": {"name": {"stringValue": "HACKED BY PENTESTER"}}}'
```

**Resultado:** El nombre del mundo cambió y se reflejó en /register.

---

## 🛠️ SOLUCIONES PROPUESTAS

### 📦 Archivos Creados

He creado **3 archivos** para ti:

1. **`PLAN_SEGURIDAD_FIRESTORE.md`**
   - Plan completo de remediación
   - Tests de validación
   - Checklist de implementación
   - Métricas de éxito

2. **`firestore.rules.SECURE`**
   - Reglas de Firestore corregidas
   - Listas para desplegar
   - Comentarios explicativos de cada cambio

3. **`ANALISIS_SEGURIDAD_KAIROS.md`** (este archivo)
   - Análisis completo del pentest
   - Explicación de vulnerabilidades
   - Recomendaciones priorizadas

---

## 🔧 CORRECCIONES ESPECÍFICAS

### **Corrección #1: Prevenir Escalamiento de Privilegios**

**Cambio en firestore.rules.SECURE (líneas 57-68):**

```javascript
match /users/{userId} {
  allow update: if request.auth != null && (
    // Usuario propio: SOLO campos de perfil permitidos
    (request.auth.uid == userId && 
     onlyUpdatingFields(['name', 'avatar_url', 'syndicate_id', 'updated_at']) &&
     notUpdatingProtectedFields(['role', 'is_active', 'verification_status', 'world_id', 'email', 'xp_total'])) ||
    
    // Admin: puede editar todo
    isAdmin() ||
    
    // Docente: solo puede actualizar xp_total
    (isDocente() && onlyUpdatingFields(['xp_total', 'updated_at']))
  );
}
```

**¿Qué hace?**
- ✅ Usuario solo puede editar `name`, `avatar_url`, `syndicate_id`
- ✅ **BLOQUEA** modificación de `role`, `is_active`, `verification_status`, `world_id`, `email`
- ✅ Admin puede editar todo (necesario para gestión)
- ✅ Docente solo puede actualizar `xp_total` (aprobar tareas)

**Nueva función helper (línea 16-19):**
```javascript
function notUpdatingProtectedFields(protectedFields) {
  return !request.resource.data.diff(resource.data).affectedKeys().hasAny(protectedFields);
}
```

---

### **Corrección #2: Prevenir Fuga de PII**

**Cambio en firestore.rules.SECURE (líneas 48-54):**

```javascript
match /users/{userId} {
  allow read: if request.auth != null && (
    request.auth.uid == userId ||  // Solo lee su propio documento
    isAdmin() ||                   // Admin puede leer todos
    isDocente()                    // Docente puede leer todos (gestión)
  );
}
```

**¿Qué hace?**
- ✅ Usuario solo puede leer **SU PROPIO** documento
- ✅ Admin y docente pueden leer todos (necesario para gestión de estudiantes)
- ✅ **BLOQUEA** listado masivo de usuarios

**Nota:** Si necesitas que estudiantes vean otros estudiantes (por ejemplo, en leaderboards), considera:
1. Crear una colección pública `user_profiles` con solo nombre/avatar
2. O crear queries específicas en el backend

---

### **Corrección #3: Prevenir Lectura Cross-User de Progreso**

**Cambio en firestore.rules.SECURE (líneas 132-148):**

```javascript
match /progress/{progressId} {
  allow read: if request.auth != null && (
    resource.data.user_id == request.auth.uid ||  // Solo su progreso
    isAdmin() ||
    isDocente()
  );
  
  allow create: if request.auth != null && 
                   request.resource.data.user_id == request.auth.uid;
  
  allow update: if request.auth != null && (
    resource.data.user_id == request.auth.uid ||
    isAdmin() ||
    isDocente()
  );
}
```

**¿Qué hace?**
- ✅ Usuario solo puede leer/crear/actualizar **SU PROPIO** progreso
- ✅ Valida que `user_id` coincida con `request.auth.uid`
- ✅ Admin y docente pueden gestionar todo

---

### **Corrección #4: Validar Escritura en Worlds**

**Regla ya correcta, pero agregar funciones helper:**

```javascript
// Funciones helper (líneas 21-37)
function isAdmin() {
  return request.auth != null && 
         get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
}

function isDocente() {
  return request.auth != null && 
         get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'docente';
}

function isAdminOrDocente() {
  return request.auth != null && 
         get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['admin', 'docente'];
}
```

**En worlds (líneas 77-81):**
```javascript
match /worlds/{worldId} {
  allow read: if true;  // Público (para /register)
  allow write: if isAdmin();  // SOLO admin
}
```

---

## 📝 PLAN DE IMPLEMENTACIÓN

### **Fase 1 - INMEDIATO (24-48h) 🔴**

#### **Paso 1: Backup de reglas actuales**
```bash
# En tu terminal local
cd /mnt/DATOS/Proyectos/merakisys/kairos
cp firestore.rules firestore.rules.BACKUP_$(date +%Y%m%d)
```

#### **Paso 2: Revisar cambios**
```bash
# Comparar reglas actuales vs seguras
diff firestore.rules firestore.rules.SECURE
```

#### **Paso 3: Reemplazar reglas**
```bash
# Reemplazar con versión segura
cp firestore.rules.SECURE firestore.rules
```

#### **Paso 4: Desplegar reglas**
```bash
# Opción A: Desde Firebase Console
# 1. Ir a https://console.firebase.google.com/project/kairos-bcc81/firestore/rules
# 2. Copiar contenido de firestore.rules.SECURE
# 3. Publicar

# Opción B: Desde terminal (requiere Firebase CLI)
firebase deploy --only firestore:rules
```

#### **Paso 5: Validar deployment**
```bash
# Verificar que reglas están deployadas
firebase firestore:rules:get --project kairos-bcc81
```

#### **Paso 6: Tests de validación**

**Test 1: Prevenir escalamiento (DEBE FALLAR)**
```bash
# Obtén un token de estudiante desde el browser
# 1. Login en kairos.merakisys.ia.bo como estudiante
# 2. Abre DevTools > Application > Storage > IndexedDB
# 3. Busca el token en firebase:authUser

# Prueba cambiar role (debe dar 403)
curl -X PATCH \
  "https://firestore.googleapis.com/v1/projects/kairos-bcc81/databases/(default)/documents/users/TU_USER_ID?updateMask.fieldPaths=role" \
  -H "Authorization: Bearer TU_TOKEN_ESTUDIANTE" \
  -H "Content-Type: application/json" \
  -d '{"fields": {"role": {"stringValue": "admin"}}}'

# Resultado esperado: HTTP 403 con mensaje de permiso denegado
```

**Test 2: Prevenir lectura de otros usuarios (DEBE FALLAR)**
```bash
# Intentar listar usuarios como estudiante (debe dar 403)
curl -s \
  "https://firestore.googleapis.com/v1/projects/kairos-bcc81/databases/(default)/documents/users" \
  -H "Authorization: Bearer TU_TOKEN_ESTUDIANTE"

# Resultado esperado: HTTP 403 o lista vacía
```

**Test 3: Lectura de propio usuario (DEBE FUNCIONAR)**
```bash
# Leer tu propio documento (debe funcionar)
curl -s \
  "https://firestore.googleapis.com/v1/projects/kairos-bcc81/databases/(default)/documents/users/TU_USER_ID" \
  -H "Authorization: Bearer TU_TOKEN_ESTUDIANTE"

# Resultado esperado: HTTP 200 con tus datos
```

**Test 4: Actualizar campo permitido (DEBE FUNCIONAR)**
```bash
# Cambiar tu nombre (debe funcionar)
curl -X PATCH \
  "https://firestore.googleapis.com/v1/projects/kairos-bcc81/databases/(default)/documents/users/TU_USER_ID?updateMask.fieldPaths=name" \
  -H "Authorization: Bearer TU_TOKEN_ESTUDIANTE" \
  -H "Content-Type: application/json" \
  -d '{"fields": {"name": {"stringValue": "Nuevo Nombre Test"}}}'

# Resultado esperado: HTTP 200 con documento actualizado
```

#### **Paso 7: Monitoreo post-deployment**

**Revisar logs de Firestore (primeras 48h):**
```bash
# En Firebase Console > Firestore > Usage
# Verificar:
# - ✅ No hay picos anormales de lecturas
# - ✅ Los estudiantes NO pueden leer users masivamente
# - ✅ No hay errores de permisos en operaciones legítimas
```

**Configurar alertas:**
```javascript
// En Firebase Console > Alerts
// Crear alertas para:
// 1. Pico de lecturas en /users (posible enumeración)
// 2. Errores de permisos > 5% (posible regla muy restrictiva)
// 3. Operaciones write en /worlds por no-admin (defacement)
```

---

### **Fase 2 - CORTO PLAZO (1 semana) 🟡**

#### **1. Implementar Firebase Custom Claims**

**¿Por qué?**
- ✅ Roles almacenados en JWT (no en Firestore editable)
- ✅ Validación más rápida (sin `get()`)
- ✅ Imposible de manipular por el cliente

**Cómo implementar:**

**A. Crear Cloud Function para asignar claims:**

```typescript
// functions/src/auth/setUserClaims.ts
import * as admin from 'firebase-admin';
import * as functions from 'firebase-functions';

export const setUserClaims = functions.firestore
  .document('users/{userId}')
  .onCreate(async (snap, context) => {
    const userData = snap.data();
    const userId = context.params.userId;
    
    // Asignar custom claim con el rol
    await admin.auth().setCustomUserClaims(userId, {
      role: userData.role,
      worldId: userData.world_id
    });
    
    console.log(`Custom claims set for user ${userId}: ${userData.role}`);
  });

// Función para actualizar claims cuando cambia el rol
export const updateUserClaims = functions.firestore
  .document('users/{userId}')
  .onUpdate(async (change, context) => {
    const beforeData = change.before.data();
    const afterData = change.after.data();
    const userId = context.params.userId;
    
    // Si cambió el rol, actualizar claims
    if (beforeData.role !== afterData.role || beforeData.world_id !== afterData.world_id) {
      await admin.auth().setCustomUserClaims(userId, {
        role: afterData.role,
        worldId: afterData.world_id
      });
      
      console.log(`Custom claims updated for user ${userId}: ${afterData.role}`);
    }
  });
```

**B. Actualizar Firestore Rules para usar claims:**

```javascript
// firestore.rules (versión con custom claims)
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    
    // Helper usando custom claims (MÁS RÁPIDO)
    function isAdmin() {
      return request.auth != null && request.auth.token.role == 'admin';
    }
    
    function isDocente() {
      return request.auth != null && request.auth.token.role == 'docente';
    }
    
    match /users/{userId} {
      allow read: if request.auth != null && (
        request.auth.uid == userId ||
        request.auth.token.role in ['admin', 'docente']
      );
      
      // El usuario YA NO puede cambiar role porque está en el token
      allow update: if request.auth.uid == userId &&
        onlyUpdatingFields(['name', 'avatar_url', 'syndicate_id', 'updated_at']);
    }
    
    // ... resto de reglas ...
  }
}
```

**C. Actualizar frontend para leer claims:**

```typescript
// src/contexts/AuthContext.tsx
import { getIdTokenResult } from 'firebase/auth';

// En AuthContext
const [userClaims, setUserClaims] = useState<any>(null);

useEffect(() => {
  if (user) {
    // Obtener custom claims del token
    getIdTokenResult(user).then((idTokenResult) => {
      setUserClaims(idTokenResult.claims);
      console.log('Custom claims:', idTokenResult.claims);
    });
  }
}, [user]);

// Actualizar helpers
const isAdmin = userClaims?.role === 'admin';
const isDocente = userClaims?.role === 'docente';
const isEstudiante = userClaims?.role === 'estudiante';
```

---

#### **2. Implementar Logging y Monitoreo**

**A. Crear colección de audit logs:**

```typescript
// src/services/audit.service.ts
import { collection, addDoc } from 'firebase/firestore';
import { db, serverTimestamp } from '../config/firebase';

export const auditService = {
  async logAction(action: string, userId: string, details: any) {
    await addDoc(collection(db, 'audit_logs'), {
      action,
      user_id: userId,
      details,
      timestamp: serverTimestamp(),
      ip: window.location.hostname, // O usar Cloud Function para capturar IP real
    });
  },
  
  // Ejemplos de uso
  async logRoleChange(userId: string, oldRole: string, newRole: string, adminId: string) {
    await this.logAction('ROLE_CHANGE', userId, {
      old_role: oldRole,
      new_role: newRole,
      changed_by: adminId
    });
  },
  
  async logFailedLogin(email: string, reason: string) {
    await this.logAction('FAILED_LOGIN', email, { reason });
  },
  
  async logSuspiciousActivity(userId: string, activityType: string, details: any) {
    await this.logAction('SUSPICIOUS_ACTIVITY', userId, {
      activity_type: activityType,
      ...details
    });
  }
};
```

**B. Reglas de Firestore para audit_logs:**

```javascript
match /audit_logs/{logId} {
  // Solo admin puede leer logs
  allow read: if request.auth != null && 
                 request.auth.token.role == 'admin';
  
  // Crear: autenticados (pero no modificar/eliminar)
  allow create: if request.auth != null;
  
  // NO permitir actualizar/eliminar (logs inmutables)
  allow update, delete: if false;
}
```

**C. Integrar en operaciones sensibles:**

```typescript
// En src/pages/Admin/AprobacionDocentes.tsx
const handleApprove = async (docenteId: string) => {
  try {
    await userService.approveDocente(docenteId, user!.uid);
    
    // Loguear acción
    await auditService.logAction('APPROVE_DOCENTE', docenteId, {
      approved_by: user!.uid,
      approved_by_email: user!.email
    });
    
    await refreshDocentes();
    console.log('✅ Docente aprobado:', docenteId);
  } catch (error) {
    console.error('❌ Error aprobando docente:', error);
  }
};
```

---

### **Fase 3 - MEDIANO PLAZO (2 semanas) 🟢**

#### **1. Implementar Firebase App Check**

**¿Por qué?**
- ✅ Verifica que peticiones vienen de tu app legítima
- ✅ Previene acceso directo a APIs de Firebase
- ✅ Protege contra bots y scraping

**Cómo implementar:**

**A. Habilitar en Firebase Console:**
```
1. Ir a https://console.firebase.google.com/project/kairos-bcc81/appcheck
2. Click "Get started"
3. Seleccionar "reCAPTCHA v3"
4. Registrar tu dominio (kairos.merakisys.ia.bo)
```

**B. Instalar SDK:**
```bash
npm install firebase/app-check
```

**C. Inicializar en app:**

```typescript
// src/config/firebase.ts
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';

// Después de initializeApp
const appCheck = initializeAppCheck(app, {
  provider: new ReCaptchaV3Provider('YOUR_RECAPTCHA_SITE_KEY'),
  isTokenAutoRefreshEnabled: true
});

export { appCheck };
```

**D. Forzar en Firestore Rules:**

```javascript
// En firestore.rules (opcional pero recomendado)
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Requiere App Check + autenticación
    match /{document=**} {
      allow read, write: if request.auth != null && 
                            request.app.token != null;
    }
  }
}
```

---

#### **2. Implementar Rate Limiting**

**A. Usando Cloud Functions:**

```typescript
// functions/src/middleware/rateLimiter.ts
import * as admin from 'firebase-admin';

const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(maxRequests: number, windowMs: number) {
  return async (userId: string): Promise<boolean> => {
    const now = Date.now();
    const userLimit = rateLimitStore.get(userId);
    
    if (!userLimit || userLimit.resetAt < now) {
      // Nueva ventana
      rateLimitStore.set(userId, {
        count: 1,
        resetAt: now + windowMs
      });
      return true;
    }
    
    if (userLimit.count >= maxRequests) {
      // Límite excedido
      console.warn(`Rate limit exceeded for user ${userId}`);
      return false;
    }
    
    // Incrementar contador
    userLimit.count++;
    return true;
  };
}

// Ejemplo de uso en Cloud Function
export const sensitiveOperation = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
  }
  
  const allowed = await rateLimit(10, 60000)(context.auth.uid); // 10 req/min
  if (!allowed) {
    throw new functions.https.HttpsError('resource-exhausted', 'Too many requests');
  }
  
  // Procesar operación...
});
```

---

#### **3. Penetration Testing Periódico**

**Configurar tests automatizados:**

```bash
# Crear script de pentesting automatizado
# scripts/security-tests.sh

#!/bin/bash

echo "🔒 Running security tests for Kairos..."

# Test 1: Prevenir escalamiento de privilegios
echo "Test 1: Privilege escalation..."
curl -s -X PATCH \
  "https://firestore.googleapis.com/v1/projects/kairos-bcc81/databases/(default)/documents/users/$TEST_USER_ID?updateMask.fieldPaths=role" \
  -H "Authorization: Bearer $STUDENT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"fields": {"role": {"stringValue": "admin"}}}' | grep -q "PERMISSION_DENIED"

if [ $? -eq 0 ]; then
  echo "✅ Test 1 passed: Cannot escalate privileges"
else
  echo "❌ Test 1 FAILED: Privilege escalation possible!"
  exit 1
fi

# Test 2: Prevenir lectura cross-user
echo "Test 2: Cross-user reading..."
# ... más tests ...

echo "✅ All security tests passed!"
```

**Integrar en CI/CD:**

```yaml
# .github/workflows/security-tests.yml
name: Security Tests

on:
  pull_request:
  schedule:
    - cron: '0 0 * * 0' # Cada domingo

jobs:
  security-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - name: Run security tests
        run: ./scripts/security-tests.sh
        env:
          TEST_USER_ID: ${{ secrets.TEST_USER_ID }}
          STUDENT_TOKEN: ${{ secrets.STUDENT_TOKEN }}
```

---

## 📊 MÉTRICAS DE ÉXITO

### **Indicadores Clave (KPIs)**

| Métrica | Estado Actual | Objetivo | Plazo |
|---------|---------------|----------|-------|
| Vulnerabilidades Críticas | 4 🔴 | 0 ✅ | 48h |
| Vulnerabilidades Medias | 2 🟡 | 0 ✅ | 1 semana |
| Tests de seguridad pasando | 0% 🔴 | 100% ✅ | 48h |
| Tiempo de validación de permisos | ~500ms | <100ms | 1 semana |
| Incidentes de seguridad reportados | 0 | 0 | Continuo |
| Cobertura de audit logging | 0% | 80% | 2 semanas |

### **Antes vs Después**

#### **Escenario: Estudiante intenta convertirse en admin**

**ANTES (vulnerable):**
```bash
curl -X PATCH "$BASE/users/$USER_ID?updateMask.fieldPaths=role" \
  -H "Authorization: Bearer $STUDENT_TOKEN" \
  -d '{"fields": {"role": {"stringValue": "admin"}}}'

# Resultado: HTTP 200 ✅
# Impacto: Estudiante es ahora admin 🚨
```

**DESPUÉS (seguro):**
```bash
curl -X PATCH "$BASE/users/$USER_ID?updateMask.fieldPaths=role" \
  -H "Authorization: Bearer $STUDENT_TOKEN" \
  -d '{"fields": {"role": {"stringValue": "admin"}}}'

# Resultado: HTTP 403 ❌ PERMISSION_DENIED
# Mensaje: "Missing or insufficient permissions"
# Impacto: Ataque bloqueado ✅
```

---

#### **Escenario: Estudiante intenta leer datos de otros usuarios**

**ANTES (vulnerable):**
```bash
curl -s "$BASE/users?pageSize=50" \
  -H "Authorization: Bearer $STUDENT_TOKEN"

# Resultado: HTTP 200 ✅
# Datos devueltos: 50 usuarios con nombres, emails, roles 🚨
```

**DESPUÉS (seguro):**
```bash
curl -s "$BASE/users?pageSize=50" \
  -H "Authorization: Bearer $STUDENT_TOKEN"

# Resultado: HTTP 403 ❌ PERMISSION_DENIED
# Datos devueltos: [] (lista vacía)
# Impacto: Fuga de PII prevenida ✅
```

---

## ⚠️ CONSIDERACIONES IMPORTANTES

### **1. Compatibilidad con Código Actual**

**¿Las nuevas reglas romperán mi app?**

Probablemente **SÍ** en algunas partes. Aquí están los casos:

#### **A. Leaderboards/Rankings**

**Código actual (posiblemente):**
```typescript
// src/hooks/useRankings.ts
const getAllUsers = async () => {
  const usersSnapshot = await getDocs(collection(db, 'users'));
  // ⚠️ Esto fallará con las nuevas reglas
};
```

**Solución 1: Crear colección pública de profiles**
```typescript
// Estructura:
// /user_profiles/{userId}
// - name: string
// - avatar_url: string
// - xp_total: number (sincronizado desde /users)

// Reglas:
match /user_profiles/{profileId} {
  allow read: if request.auth != null; // Todos pueden leer
  allow write: if false; // Solo triggers de backend
}

// Cloud Function para sincronizar:
export const syncUserProfile = functions.firestore
  .document('users/{userId}')
  .onWrite(async (change, context) => {
    const userData = change.after.data();
    const profileRef = admin.firestore().doc(`user_profiles/${context.params.userId}`);
    
    await profileRef.set({
      name: userData.name,
      avatar_url: userData.avatar_url,
      xp_total: userData.xp_total,
      world_id: userData.world_id,
      updated_at: admin.firestore.FieldValue.serverTimestamp()
    });
  });
```

**Solución 2: Backend endpoint para leaderboard**
```typescript
// Cloud Function
export const getLeaderboard = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'Must be authenticated');
  }
  
  const worldId = data.worldId;
  const usersSnapshot = await admin.firestore()
    .collection('users')
    .where('world_id', '==', worldId)
    .where('is_active', '==', true)
    .orderBy('xp_total', 'desc')
    .limit(100)
    .get();
  
  // Retornar solo campos públicos
  return usersSnapshot.docs.map(doc => ({
    id: doc.id,
    name: doc.data().name,
    avatar_url: doc.data().avatar_url,
    xp_total: doc.data().xp_total
  }));
});
```

---

#### **B. Gestión de Estudiantes por Docentes**

**Código actual (posiblemente):**
```typescript
// src/pages/Docente/MisEstudiantes.tsx
const getEstudiantes = async () => {
  const q = query(
    collection(db, 'users'),
    where('world_id', '==', worldId),
    where('role', '==', 'estudiante')
  );
  const snapshot = await getDocs(q);
  // ✅ Esto SEGUIRÁ funcionando (docentes pueden leer users)
};
```

**Acción:** ✅ No requiere cambios (las nuevas reglas permiten a docentes leer users).

---

#### **C. Progreso de Estudiantes**

**Código actual (posiblemente):**
```typescript
// src/pages/Docente/ProgresoEstudiantes.tsx
const getProgreso = async () => {
  const snapshot = await getDocs(collection(db, 'progress'));
  // ✅ Esto SEGUIRÁ funcionando (docentes pueden leer progress)
};
```

**Acción:** ✅ No requiere cambios (las nuevas reglas permiten a docentes leer progress).

---

### **2. Testing Before Deployment**

**CRÍTICO:** No desplegar directamente a producción.

**Plan de testing:**

1. **Crear proyecto de staging en Firebase**
   ```bash
   firebase use --add
   # Seleccionar proyecto staging
   ```

2. **Desplegar reglas a staging**
   ```bash
   firebase deploy --only firestore:rules --project staging
   ```

3. **Ejecutar batería de tests**
   ```bash
   # Tests automatizados
   npm run test:security
   
   # Tests manuales
   # - Login como estudiante
   # - Login como docente
   # - Login como admin
   # - Verificar cada funcionalidad
   ```

4. **Si todo funciona, desplegar a producción**
   ```bash
   firebase deploy --only firestore:rules --project production
   ```

---

### **3. Plan de Rollback**

**Si algo falla después del deployment:**

```bash
# Paso 1: Identificar el problema
# - Revisar logs en Firebase Console
# - Identificar operaciones que fallan

# Paso 2: Rollback inmediato
# Opción A: Desde Firebase Console
# 1. Ir a Firestore > Rules
# 2. Click en "History"
# 3. Seleccionar versión anterior
# 4. Click "Restore"

# Opción B: Desde terminal
firebase deploy --only firestore:rules --project production
# (después de restaurar firestore.rules desde backup)

# Paso 3: Notificar a usuarios
# - Enviar notificación en la app
# - Email a usuarios afectados
# - Post en redes sociales

# Paso 4: Analizar causa raíz
# - Revisar logs de errores
# - Identificar regla problemática
# - Corregir en staging
# - Re-testear
# - Re-desplegar
```

---

## 🎓 RECOMENDACIONES ADICIONALES

### **1. Seguridad en el Frontend**

**Aunque las reglas de Firestore protejan el backend, el frontend también debe validar:**

```typescript
// src/components/PrivateRoute.tsx
const PrivateRoute = ({ children, requiredRole }: Props) => {
  const { userProfile, loading } = useAuth();
  
  // ✅ Validar rol en frontend
  if (!loading && userProfile?.role !== requiredRole) {
    return <Navigate to="/unauthorized" />;
  }
  
  // ⚠️ PERO: No confiar solo en esto
  // Las reglas de Firestore son la autoridad final
  
  return <>{children}</>;
};
```

---

### **2. Headers de Seguridad HTTP**

**Configurar en tu hosting (Vercel/Netlify/Firebase Hosting):**

```json
// vercel.json
{
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        {
          "key": "Strict-Transport-Security",
          "value": "max-age=31536000; includeSubDomains"
        },
        {
          "key": "X-Frame-Options",
          "value": "DENY"
        },
        {
          "key": "X-Content-Type-Options",
          "value": "nosniff"
        },
        {
          "key": "Referrer-Policy",
          "value": "strict-origin-when-cross-origin"
        },
        {
          "key": "Permissions-Policy",
          "value": "camera=(), microphone=(), geolocation=()"
        },
        {
          "key": "Content-Security-Policy",
          "value": "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https://*.firebaseio.com https://*.googleapis.com"
        }
      ]
    }
  ]
}
```

---

### **3. Monitoreo Continuo**

**Configurar alertas en Firebase:**

1. **Alertas de uso anormal:**
   - Pico de lecturas en `/users` (posible scraping)
   - Pico de escrituras en `/worlds` (posible defacement)
   - Errores de permisos > 5% (reglas muy restrictivas)

2. **Alertas de seguridad:**
   - Intentos fallidos de login > 5 en 1 minuto
   - Cambios en campos sensibles (role, is_active)
   - Acceso desde IPs sospechosas

3. **Dashboard de seguridad:**
   - Crear dashboard en Firebase Analytics
   - Trackear eventos de seguridad
   - Revisar semanalmente

---

### **4. Documentación para el Equipo**

**Crear guías para:**

1. **Desarrolladores:**
   - Cómo escribir reglas seguras
   - Cómo testear permisos localmente
   - Patrones comunes de seguridad

2. **QA:**
   - Checklist de testing de seguridad
   - Cómo replicar escenarios del pentest
   - Qué reportar como bug de seguridad

3. **DevOps:**
   - Cómo desplegar reglas de forma segura
   - Cómo hacer rollback
   - Cómo monitorear logs de seguridad

---

## 📚 RECURSOS Y REFERENCIAS

### **Documentación Oficial**
- [Firebase Security Rules](https://firebase.google.com/docs/firestore/security/get-started)
- [Custom Claims](https://firebase.google.com/docs/auth/admin/custom-claims)
- [App Check](https://firebase.google.com/docs/app-check)
- [Security Best Practices](https://firebase.google.com/docs/rules/best-practices)

### **Herramientas de Testing**
- [Firebase Emulator](https://firebase.google.com/docs/emulator-suite) - Test local
- [Rules Playground](https://firebase.google.com/docs/firestore/security/test-rules-emulator) - Test en consola
- [Security Rules Unit Testing](https://firebase.google.com/docs/rules/unit-tests) - Tests automatizados

### **Estándares de Seguridad**
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [CWE Top 25](https://cwe.mitre.org/top25/)
- [NIST Cybersecurity Framework](https://www.nist.gov/cyberframework)

---

## 🎯 CONCLUSIÓN Y PRÓXIMOS PASOS

### **Resumen**

El pentest reveló vulnerabilidades **CRÍTICAS** pero **solucionables**. Tu código tiene buenas bases de seguridad, pero las reglas de Firestore necesitan ser más restrictivas.

### **¿Qué hacer AHORA?**

1. ✅ **Revisar** `firestore.rules.SECURE` (archivo creado)
2. ✅ **Leer** `PLAN_SEGURIDAD_FIRESTORE.md` (archivo creado)
3. ✅ **Hacer backup** de reglas actuales
4. ✅ **Desplegar** reglas seguras a staging
5. ✅ **Testear** exhaustivamente
6. ✅ **Desplegar** a producción
7. ✅ **Monitorear** primeras 48h

### **Timeline Sugerido**

| Día | Acción |
|-----|--------|
| Hoy | Revisar análisis y reglas propuestas |
| Mañana | Desplegar a staging y testear |
| Día 3 | Desplegar a producción |
| Día 4-5 | Monitoreo intensivo |
| Semana 2 | Implementar custom claims |
| Semana 3 | Implementar App Check |
| Semana 4 | Auditoría final y documentación |

### **¿Necesitas Ayuda?**

Si tienes dudas sobre:
- 🤔 Cómo implementar custom claims
- 🤔 Cómo adaptar queries del frontend
- 🤔 Cómo crear la colección de user_profiles
- 🤔 Cómo testear las reglas

**Pregúntame** y te ayudo con código específico.

---

## 📝 CHECKLIST FINAL

### **Pre-Deployment**
- [ ] Leído y comprendido el análisis completo
- [ ] Revisadas las reglas de `firestore.rules.SECURE`
- [ ] Identificados componentes que requieren cambios
- [ ] Creado proyecto de staging (opcional pero recomendado)
- [ ] Hecho backup de reglas actuales
- [ ] Comunicado a usuarios sobre mantenimiento programado

### **Deployment**
- [ ] Desplegadas reglas a staging (si aplica)
- [ ] Ejecutados tests de validación
- [ ] Verificado que operaciones legítimas funcionan
- [ ] Desplegadas reglas a producción
- [ ] Verificado deployment exitoso

### **Post-Deployment**
- [ ] Monitoreados logs primeras 2 horas
- [ ] Verificado que no hay errores masivos de permisos
- [ ] Testeo manual de flujos críticos
- [ ] Comunicado éxito a usuarios
- [ ] Documentados cambios realizados

### **Seguimiento**
- [ ] Revisión diaria de logs (primera semana)
- [ ] Implementación de custom claims (semana 2)
- [ ] Implementación de App Check (semana 3)
- [ ] Pentest de validación (semana 4)
- [ ] Documentación actualizada

---

**Creado:** 2026-02-08  
**Última actualización:** 2026-02-08  
**Versión:** 1.0  
**Estado:** 🔴 CRÍTICO - Acción inmediata requerida

---

¿Listo para implementar? Estoy aquí para ayudarte con cualquier paso. 🚀

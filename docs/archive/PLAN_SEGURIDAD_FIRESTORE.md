# 🔒 Plan de Seguridad - Firestore Rules

## Fecha: 2026-02-08
## Prioridad: CRÍTICA
## Responsable: Equipo Kairos

---

## 📋 RESUMEN EJECUTIVO

Se identificaron **vulnerabilidades críticas** en las reglas de Firestore que permiten:
1. ✅ **Escalamiento de privilegios** (estudiante → admin)
2. ✅ **Fuga de PII** (datos personales de todos los usuarios)
3. ✅ **Lectura cross-user** de progreso
4. ✅ **Modificación de contenido público** por usuarios no autorizados

Este documento detalla las correcciones necesarias con **prioridad CRÍTICA**.

---

## 🎯 OBJETIVOS

- [ ] Impedir que usuarios modifiquen campos sensibles (`role`, `is_active`, `verification_status`)
- [ ] Restringir lectura de usuarios solo a datos propios (excepto admin/docente)
- [ ] Implementar lectura filtrada de progreso
- [ ] Validar integridad de roles en todas las operaciones
- [ ] Desplegar reglas actualizadas

---

## 🔧 CORRECCIONES DETALLADAS

### **1. CRÍTICO: Colección `users` - Prevenir Escalamiento de Privilegios**

#### **Problema Actual:**
```javascript
match /users/{userId} {
  allow read: if request.auth != null; // ⚠️ Lee TODOS los usuarios
  allow update: if request.auth.uid == userId; // ⚠️ Puede cambiar role
}
```

#### **Solución Implementar:**

```javascript
match /users/{userId} {
  // Lectura: Solo el propio usuario puede leer su documento completo
  // Admin y docentes pueden leer todos (necesario para gestión)
  allow read: if request.auth != null && (
    request.auth.uid == userId ||
    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin' ||
    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'docente'
  );
  
  // Crear: Solo durante registro o por admin
  allow create: if request.auth == null || 
                   request.auth.uid == userId ||
                   get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
  
  // Actualizar: Solo campos permitidos (WHITELIST)
  allow update: if request.auth != null && (
    // Usuario propio: solo puede editar campos de perfil
    (request.auth.uid == userId && 
     onlyUpdatingFields(['name', 'avatar_url', 'syndicate_id', 'updated_at'])) ||
    
    // Admin: puede editar todo
    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin' ||
    
    // Docente: solo puede actualizar xp_total
    (get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'docente' &&
     onlyUpdatingFields(['xp_total', 'updated_at']))
  );
  
  // BLOQUEAR EXPLÍCITAMENTE cambios en campos sensibles
  allow update: if request.auth.uid == userId && 
    !request.resource.data.diff(resource.data).affectedKeys()
      .hasAny(['role', 'is_active', 'verification_status', 'world_id', 'email']);
  
  // Eliminar: Solo admin
  allow delete: if request.auth != null &&
    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
}
```

**Validaciones Adicionales:**
- ✅ `role` no puede ser modificado por el usuario
- ✅ `is_active` solo lo modifica admin
- ✅ `verification_status` solo lo modifica admin
- ✅ `world_id` inmutable después de registro
- ✅ `email` inmutable

---

### **2. CRÍTICO: Colección `progress` - Prevenir Lectura Cross-User**

#### **Problema Actual:**
```javascript
match /progress/{progressId} {
  allow read: if request.auth != null; // ⚠️ Lee progreso de TODOS
}
```

#### **Solución Implementar:**

```javascript
match /progress/{progressId} {
  // Lectura: Solo propio progreso o admin/docente
  allow read: if request.auth != null && (
    resource.data.user_id == request.auth.uid ||
    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin' ||
    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'docente'
  );
  
  // Crear: Solo propio progreso
  allow create: if request.auth != null && 
                   request.resource.data.user_id == request.auth.uid;
  
  // Actualizar: Solo propio progreso o admin/docente
  allow update: if request.auth != null && (
    resource.data.user_id == request.auth.uid ||
    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin' ||
    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'docente'
  );
  
  // Eliminar: Solo admin o docente
  allow delete: if request.auth != null && (
    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin' ||
    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'docente'
  );
}
```

---

### **3. CRÍTICO: Colección `worlds` - Validar Escritura**

#### **Problema Actual:**
Según el pentest, usuarios autenticados pudieron modificar `worlds`.

#### **Solución Verificar:**

```javascript
match /worlds/{worldId} {
  // Lectura: Público (necesario para /register)
  allow read: if true;
  
  // Escribir: SOLO admin (verificación estricta)
  allow write: if request.auth != null &&
    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
}
```

**Validación:** Confirmar que esta regla está deployada correctamente.

---

### **4. MEDIO: Colecciones Adicionales**

#### **Colecciones a Revisar:**

**A. `enrollments`**
```javascript
match /enrollments/{enrollmentId} {
  // Lectura: Solo propias inscripciones o admin/docente
  allow read: if request.auth != null && (
    resource.data.student_id == request.auth.uid ||
    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['admin', 'docente']
  );
  
  // Crear: Solo propia inscripción
  allow create: if request.auth != null && 
                   request.resource.data.student_id == request.auth.uid;
  
  // Actualizar/Eliminar: Admin o docente
  allow update, delete: if request.auth != null &&
    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['admin', 'docente'];
}
```

**B. `user_badges`**
```javascript
match /user_badges/{userBadgeId} {
  // Lectura: Solo propias badges o admin/docente
  allow read: if request.auth != null && (
    resource.data.user_id == request.auth.uid ||
    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['admin', 'docente']
  );
  
  // Crear: Solo admin/docente (otorgar badges)
  allow create: if request.auth != null &&
    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['admin', 'docente'];
  
  // Actualizar/Eliminar: Solo admin
  allow update, delete: if request.auth != null &&
    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
}
```

---

## 🔐 MEJORAS ADICIONALES

### **5. Implementar Firebase Custom Claims (Largo Plazo)**

**Ventaja:** Los roles no se almacenan en Firestore sino en el token JWT del usuario.

**Implementación:**
```typescript
// Backend (Cloud Functions)
import * as admin from 'firebase-admin';

export const setCustomClaims = async (uid: string, role: string) => {
  await admin.auth().setCustomUserClaims(uid, { role });
};
```

**En Firestore Rules:**
```javascript
match /users/{userId} {
  allow read: if request.auth.token.role in ['admin', 'docente'] || 
                 request.auth.uid == userId;
}
```

**Ventajas:**
- ✅ Roles no editables por el usuario
- ✅ Validación más rápida (sin get())
- ✅ Token firmado por Firebase

---

### **6. Implementar Firebase App Check**

**Objetivo:** Verificar que las peticiones vienen de la app legítima.

**Pasos:**
1. Habilitar App Check en Firebase Console
2. Registrar tu dominio/app
3. Agregar SDK en frontend:

```typescript
// src/config/firebase.ts
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';

const appCheck = initializeAppCheck(app, {
  provider: new ReCaptchaV3Provider('YOUR_RECAPTCHA_SITE_KEY'),
  isTokenAutoRefreshEnabled: true
});
```

4. Forzar App Check en Rules:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null && 
                            request.app.token != null; // Requiere App Check
    }
  }
}
```

---

## 📝 CHECKLIST DE IMPLEMENTACIÓN

### **Fase 1 - Inmediato (24-48h)**
- [ ] Corregir regla de `users` (prevenir escalamiento)
- [ ] Corregir regla de `progress` (prevenir lectura cross-user)
- [ ] Validar regla de `worlds` (verificar deployment)
- [ ] Corregir regla de `enrollments`
- [ ] Corregir regla de `user_badges`
- [ ] Desplegar reglas actualizadas
- [ ] Verificar deployment con tests

### **Fase 2 - Corto Plazo (1 semana)**
- [ ] Implementar Firebase Custom Claims
- [ ] Migrar lógica de roles de Firestore a Custom Claims
- [ ] Actualizar frontend para leer roles del token
- [ ] Implementar logging de accesos anómalos

### **Fase 3 - Mediano Plazo (2 semanas)**
- [ ] Implementar Firebase App Check
- [ ] Configurar reCAPTCHA v3
- [ ] Implementar rate limiting
- [ ] Auditoría de seguridad completa

### **Fase 4 - Continuo**
- [ ] Monitoreo de logs de Firestore
- [ ] Alertas de accesos anómalos
- [ ] Revisión trimestral de reglas
- [ ] Pentesting periódico

---

## 🧪 TESTS DE VALIDACIÓN

### **Test 1: Prevenir Escalamiento de Privilegios**
```bash
# Como estudiante, intentar cambiar role a admin (debe fallar)
curl -X PATCH "$BASE/users/$USER_ID?updateMask.fieldPaths=role" \
  -H "Authorization: Bearer $STUDENT_TOKEN" \
  -d '{"fields": {"role": {"stringValue": "admin"}}}'

# Resultado esperado: 403 Forbidden
```

### **Test 2: Prevenir Lectura Cross-User**
```bash
# Como estudiante, intentar leer otro usuario (debe fallar)
curl -s "$BASE/users/$OTHER_USER_ID" \
  -H "Authorization: Bearer $STUDENT_TOKEN"

# Resultado esperado: 403 Forbidden
```

### **Test 3: Prevenir Lectura de Progreso Ajeno**
```bash
# Como estudiante, intentar listar todo el progreso (debe retornar solo propio)
curl -s "$BASE/progress?pageSize=50" \
  -H "Authorization: Bearer $STUDENT_TOKEN"

# Resultado esperado: Solo documentos donde user_id == student_uid
```

---

## 📊 MÉTRICAS DE ÉXITO

- ✅ **0 vulnerabilidades críticas** en siguiente pentest
- ✅ **100% de tests de seguridad** pasando
- ✅ **< 1s de latencia** en validaciones de reglas
- ✅ **0 incidentes de seguridad** reportados

---

## 📚 REFERENCIAS

1. [Firebase Security Rules Documentation](https://firebase.google.com/docs/firestore/security/get-started)
2. [Custom Claims Documentation](https://firebase.google.com/docs/auth/admin/custom-claims)
3. [Firebase App Check](https://firebase.google.com/docs/app-check)
4. [OWASP Top 10](https://owasp.org/www-project-top-ten/)

---

## 🔄 CONTROL DE VERSIONES

| Versión | Fecha | Cambios | Responsable |
|---------|-------|---------|-------------|
| 1.0 | 2026-02-08 | Documento inicial | Copilot |

---

## ⚠️ NOTAS IMPORTANTES

1. **NO desplegar en producción** hasta validar reglas en staging
2. **Hacer backup** de reglas actuales antes de modificar
3. **Comunicar mantenimiento** a usuarios (downtime ~15min)
4. **Validar con tests automatizados** antes de deploy
5. **Monitorear logs** 48h después del deploy

---

**Estado:** 🔴 CRÍTICO - Requiere acción inmediata  
**Prioridad:** P0  
**Estimación:** 8-16 horas de trabajo

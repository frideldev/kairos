# Reglas de Seguridad de Firestore - Kairos

## 📋 Resumen

Las reglas de seguridad de Firestore controlan quién puede leer y escribir datos en tu base de datos. Este archivo contiene reglas de producción seguras basadas en roles (Admin, Docente, Estudiante).

## 🔐 Modelo de Seguridad

### Roles y Permisos

#### **Admin** (`role: 'admin'`)
- ✅ Acceso completo a todas las colecciones
- ✅ Puede crear, leer, actualizar y eliminar cualquier documento
- ✅ Puede aprobar/rechazar docentes
- ✅ Gestiona mundos, cursos y usuarios

#### **Docente** (`role: 'docente'`)
- ✅ Puede ver usuarios de su mismo mundo
- ✅ Puede crear y gestionar cursos en su mundo
- ✅ Puede crear misiones, tareas y sindicatos
- ✅ Puede ver y actualizar progreso de estudiantes
- ✅ Debe estar activo (`is_active: true`) y aprobado
- ❌ No puede modificar su rol ni XP total

#### **Estudiante** (`role: 'estudiante'`)
- ✅ Puede ver cursos y misiones de su mundo
- ✅ Puede inscribirse a cursos
- ✅ Puede actualizar su propio progreso
- ✅ Puede unirse/salir de sindicatos
- ✅ Puede ver su propio perfil y badges
- ❌ No puede ver datos de otros mundos
- ❌ No puede modificar XP manualmente

### Principios de Seguridad

1. **Aislamiento por Mundo**: Los usuarios solo pueden ver datos de su `world_id`
2. **Verificación de Rol**: Cada operación verifica el rol del usuario
3. **Usuario Activo**: Docentes y estudiantes deben estar activos
4. **Propiedad de Datos**: Los usuarios solo modifican sus propios datos
5. **Integridad de Datos**: Campos críticos (XP, rol) protegidos

## 🚀 Desplegar Reglas de Seguridad

### Opción 1: Desde la Consola de Firebase (Recomendado)

1. Ve a la [Consola de Firebase](https://console.firebase.google.com/)
2. Selecciona tu proyecto **Kairos**
3. En el menú lateral, ve a **Firestore Database**
4. Haz clic en la pestaña **Reglas** (Rules)
5. Copia el contenido completo del archivo `firestore.rules`
6. Pega en el editor de reglas
7. Haz clic en **Publicar** (Publish)

### Opción 2: Usando Firebase CLI

```bash
# 1. Asegúrate de tener Firebase CLI instalado
npm install -g firebase-tools

# 2. Inicia sesión en Firebase
firebase login

# 3. Inicializa Firebase en tu proyecto (si no lo has hecho)
firebase init firestore

# 4. Despliega las reglas
firebase deploy --only firestore:rules
```

### Opción 3: Configuración Automática

Si ya tienes Firebase CLI configurado:

```bash
# Despliega solo las reglas de Firestore
firebase deploy --only firestore:rules

# O despliega todo (reglas + índices)
firebase deploy --only firestore
```

## ✅ Verificar Reglas Desplegadas

1. Ve a **Firestore Database → Reglas** en la consola
2. Verifica que la fecha de última actualización sea reciente
3. Prueba las reglas con el **Simulador de Reglas**:
   - Haz clic en "Rules Playground"
   - Selecciona una colección (ej: `users`)
   - Prueba operaciones con diferentes usuarios

## 🧪 Pruebas de Seguridad

### Probar Acceso de Estudiante

```javascript
// En la consola del simulador
// Tipo: get
// Ubicación: /databases/(default)/documents/users/STUDENT_ID
// Auth: Autenticado con UID de estudiante
// Resultado esperado: ✅ Permitido (puede ver su propio perfil)
```

### Probar Restricción de Mundo

```javascript
// Tipo: get
// Ubicación: /databases/(default)/documents/courses/COURSE_ID
// Auth: Estudiante de otro mundo
// Resultado esperado: ❌ Denegado
```

### Probar Modificación de XP

```javascript
// Tipo: update
// Ubicación: /databases/(default)/documents/users/STUDENT_ID
// Auth: El mismo estudiante
// Datos: { xp_total: 9999 }
// Resultado esperado: ❌ Denegado (no puede modificar XP)
```

## 📊 Colecciones Protegidas

| Colección | Admin | Docente | Estudiante |
|-----------|-------|---------|------------|
| `users` | ✅ CRUD | 👁️ Read (mismo mundo) | 👁️ Read propio |
| `worlds` | ✅ CRUD | 👁️ Read | 👁️ Read |
| `courses` | ✅ CRUD | ✅ CRU (su mundo) | 👁️ Read (su mundo) |
| `missions` | ✅ CRUD | ✅ CRUD (su mundo) | 👁️ Read (su mundo) |
| `tasks` | ✅ CRUD | ✅ CRUD (su mundo) | 👁️ Read (su mundo) |
| `progress` | ✅ CRUD | 👁️ RU (su mundo) | ✅ CRU propio |
| `enrollments` | ✅ CRUD | ✅ RUD (su mundo) | ✅ CR propio |
| `syndicates` | ✅ CRUD | ✅ CRUD (su mundo) | 👁️ Read (su mundo) |
| `badges` | ✅ CRUD | ✅ CRUD (su mundo) | 👁️ Read |
| `notifications` | ✅ CRUD | ✅ Create | 👁️ RU propio |

**Leyenda**: C=Create, R=Read, U=Update, D=Delete, 👁️=Solo lectura

## ⚠️ Consideraciones Importantes

### Durante el Registro

Las reglas permiten crear usuarios **sin autenticación** para permitir el registro:

```javascript
allow create: if !isSignedIn() || isAdmin();
```

**Importante**: Después del registro, el usuario debe autenticarse para cualquier otra operación.

### Verificación de Docentes

Los docentes nuevos se crean con:
- `is_active: false`
- `verification_status: 'pending'`

Deben ser aprobados por un admin antes de poder usar el sistema.

### XP y Progreso

- El XP **no puede ser modificado directamente** por estudiantes
- Solo se actualiza a través del sistema de progreso
- Los docentes pueden ver pero no modificar XP directamente
- Solo el admin puede hacer ajustes manuales

## 🔧 Mantenimiento

### Agregar Nueva Colección

Si agregas una nueva colección:

1. Agrega reglas en `firestore.rules`
2. Sigue el patrón existente (verificar rol y mundo)
3. Prueba con el simulador
4. Despliega las reglas actualizadas

### Modificar Permisos

Para cambiar permisos existentes:

1. Edita `firestore.rules`
2. Comenta el cambio con `// Razón del cambio`
3. Prueba localmente con el emulador si es posible
4. Despliega y verifica en producción

## 🆘 Solución de Problemas

### Error: "Missing or insufficient permissions"

**Causa**: El usuario no tiene permisos para la operación
**Solución**: 
1. Verifica el rol del usuario en Firestore
2. Verifica que `is_active: true` para docentes/estudiantes
3. Verifica que el `world_id` coincida
4. Revisa los logs en Console → Firestore → Uso

### Error: "Rules can't be empty"

**Causa**: Las reglas no se desplegaron correctamente
**Solución**:
```bash
firebase deploy --only firestore:rules --force
```

### Error de Autenticación

**Causa**: El token de autenticación expiró o es inválido
**Solución**:
1. Verifica que Firebase Auth esté configurado
2. Re-autentica al usuario
3. Verifica que el `uid` coincida con el documento en `/users/{uid}`

## 📚 Referencias

- [Documentación de Reglas de Seguridad](https://firebase.google.com/docs/firestore/security/get-started)
- [Guía de Reglas de Seguridad](https://firebase.google.com/docs/firestore/security/rules-structure)
- [Funciones de Reglas](https://firebase.google.com/docs/firestore/security/rules-conditions)
- [Testing de Reglas](https://firebase.google.com/docs/firestore/security/test-rules-emulator)

## 📞 Contacto

Si tienes problemas con las reglas de seguridad, revisa:
1. Los logs de Firestore en la consola
2. El simulador de reglas
3. Los permisos del usuario en `/users/{uid}`

---

**Última actualización**: Diciembre 2025
**Versión de Reglas**: 1.0 (Producción)

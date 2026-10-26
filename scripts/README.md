# � Scripts de Kairos

Este directorio contiene scripts de utilidad para la administración y mantenimiento del sistema Kairos.

## 📋 Requisitos

- Node.js instalado
- Firebase configurado
- `tsx` o `ts-node` instalado globalmente

## 🚀 Instalación

```bash
# Instalar tsx globalmente (recomendado)
npm install -g tsx

# O usar npx (no requiere instalación)
```

---

## 🔐 Script: Crear Administrador

Crea el primer usuario administrador del sistema Kairos.

### ⚙️ Configuración

1. Abre `scripts/createAdmin.ts`
2. Modifica las constantes:

```typescript
const ADMIN_EMAIL = 'admin@kairos.com';        // Tu email de admin
const ADMIN_PASSWORD = 'Admin123!';             // Password (cambiar después)
const ADMIN_NAME = 'Administrador Principal';   // Nombre del admin
```

3. Actualiza `firebaseConfig` con tus credenciales de Firebase
   (Copiar desde `src/config/firebase.ts`)

### 🎯 Uso

```bash
npx tsx scripts/createAdmin.ts
```

---

## 🔄 Script: Migrar Progreso Huérfano

Rescata el progreso de estudiantes que se perdió cuando se actualizó una misión ANTES del fix de preservación de tareas.

### 📖 ¿Cuándo usarlo?

- Actualizaste una misión (extender fecha límite, editar tareas, etc.)
- Los estudiantes reportan que sus tareas aprobadas desaparecieron
- En la BD ves registros de progreso con `task_id` que ya no existen

### 🎯 Uso

```bash
npx tsx scripts/migrateOrphanProgress.ts <mission_id>
```

**Ejemplo:**
```bash
npx tsx scripts/migrateOrphanProgress.ts abc123xyz
```

### 🔍 Cómo obtener el Mission ID

1. Ve a Firebase Console → Firestore
2. Abre la colección `missions`
3. Busca la misión afectada
4. Copia el Document ID

### 📊 ¿Qué hace el script?

1. ✅ Encuentra todas las tareas actuales de la misión
2. ✅ Busca registros de progreso con `task_id` huérfanos
3. ✅ Migra el progreso a las tareas nuevas basándose en el orden
4. ✅ Muestra un reporte detallado de la migración

### ⚠️ Importante

- El progreso se migra a tareas del mismo orden (task.order)
- Si un estudiante ya tiene progreso en una tarea nueva, no se sobrescribe
- El script es seguro: solo actualiza el campo `task_id` en los registros huérfanos

---

## 📝 Otros Scripts

## 📝 Output Esperado

```
🚀 Iniciando creación de administrador...

📧 Email: admin@kairos.com
🔐 Password: Admin123!
👤 Nombre: Administrador Principal

⏳ Creando usuario en Firebase Auth...
✅ Usuario creado en Auth con UID: abc123...

⏳ Creando perfil en Firestore...
✅ Perfil creado en Firestore

🎉 ¡Administrador creado exitosamente!

📋 Credenciales de acceso:
──────────────────────────────────────────────────
Email:    admin@kairos.com
Password: Admin123!
──────────────────────────────────────────────────

⚠️  IMPORTANTE: Cambia la contraseña después del primer login

✨ Ahora puedes iniciar sesión en: http://localhost:5173/login
```

## ❌ Errores Comunes

### "Email already in use"
El administrador ya existe. Usa otro email o elimina el usuario existente.

### "Weak password"
La contraseña debe tener al menos 6 caracteres.

### "Invalid email"
Verifica que el formato del email sea válido.

### "Cannot find module"
Instala las dependencias:
```bash
npm install
```

## 🔒 Seguridad

1. **Cambia la contraseña** inmediatamente después del primer login
2. **No compartas** las credenciales de administrador
3. **No subas** este script a repositorios públicos con credenciales reales
4. **Usa variables de entorno** en producción

## 🎯 Próximos Pasos

1. Ejecuta el script
2. Inicia sesión con las credenciales creadas
3. Cambia la contraseña desde el perfil
4. Crea Worlds
5. Crea Docentes
6. ¡Comienza a usar Kairos!

## 📞 Soporte

Si encuentras problemas:
1. Verifica que Firebase esté correctamente configurado
2. Revisa la consola de Firebase para errores
3. Verifica que las credenciales sean correctas

---

**Nota:** Este script solo debe ejecutarse UNA VEZ para crear el primer administrador.

# 🚀 Pasos para Pasar a Producción - Reglas de Firestore

## ⚡ Opción Rápida (Consola Web)

1. **Abre la Consola de Firebase**
   ```
   https://console.firebase.google.com/
   ```

2. **Navega a Firestore**
   - Selecciona tu proyecto "Kairos"
   - Click en "Firestore Database" en el menú lateral
   - Click en la pestaña "Reglas" (Rules)

3. **Copia y Pega las Reglas**
   - Abre el archivo `firestore.rules` de este proyecto
   - Copia TODO el contenido
   - Pega en el editor de la consola
   - Click en "Publicar" (Publish)

4. **¡Listo!** ✅
   Las reglas estarán activas inmediatamente.

---

## 🔧 Opción Avanzada (Firebase CLI)

### Instalación Inicial (Solo una vez)

```bash
# 1. Instalar Firebase CLI
npm install -g firebase-tools

# 2. Iniciar sesión
firebase login

# 3. Seleccionar proyecto (en el directorio del proyecto)
firebase use --add
# Selecciona tu proyecto y dale un alias (ej: "production")
```

### Despliegue

```bash
# Opción 1: Usando el script
./scripts/deploy-firestore-rules.sh

# Opción 2: Comando directo
firebase deploy --only firestore:rules

# Opción 3: Desplegar todo (reglas + índices)
firebase deploy --only firestore
```

---

## ✅ Verificación Post-Despliegue

### 1. Verifica en la Consola
- Ve a Firestore Database → Reglas
- Confirma que la fecha de actualización es reciente
- Las reglas deben comenzar con: `rules_version = '2';`

### 2. Prueba con el Simulador
En la consola de Firebase:
1. Click en "Rules Playground"
2. Prueba estos casos:

**Caso 1: Estudiante accede a su perfil**
```
Tipo: get
Ubicación: /users/{su_uid}
Auth: Autenticado (estudiante)
✅ Debe permitir
```

**Caso 2: Estudiante intenta modificar XP**
```
Tipo: update
Ubicación: /users/{su_uid}
Datos: { xp_total: 9999 }
Auth: Autenticado (estudiante)
❌ Debe denegar
```

**Caso 3: Estudiante ve cursos de otro mundo**
```
Tipo: get
Ubicación: /courses/{curso_otro_mundo}
Auth: Autenticado (estudiante)
❌ Debe denegar
```

### 3. Prueba en la Aplicación
1. Cierra sesión en tu app
2. Inicia sesión con diferentes roles:
   - ✅ Admin debe poder todo
   - ✅ Docente debe ver su mundo
   - ✅ Estudiante debe ver su mundo
3. Verifica que no hay errores de permisos

---

## 🆘 Solución de Problemas Comunes

### Error: "Permission denied"
**Causa**: El usuario no cumple las condiciones de las reglas
**Solución**:
1. Verifica que el usuario tiene `is_active: true`
2. Verifica que el `world_id` está asignado correctamente
3. Para docentes, verifica que `verification_status: 'approved'`

### Error: "Rules can't be empty"
**Causa**: Las reglas no se copiaron correctamente
**Solución**:
1. Asegúrate de copiar TODO el contenido de `firestore.rules`
2. Verifica que empieza con `rules_version = '2';`
3. No debe haber errores de sintaxis

### Los usuarios reportan errores después del despliegue
**Causa**: Las reglas son más estrictas que antes
**Solución**:
1. Revisa los logs en Console → Firestore → Uso
2. Identifica qué regla está bloqueando
3. Verifica los datos del usuario en Firestore:
   ```
   - ¿Tiene role correcto?
   - ¿Tiene world_id asignado?
   - ¿Está is_active: true?
   ```

---

## 📋 Checklist de Producción

Antes de desplegar, verifica:

- [ ] Las reglas de prueba expiraron (date < 2025-12-25)
- [ ] Tienes backup de las reglas actuales (por si acaso)
- [ ] Has probado las reglas en el simulador
- [ ] Todos los usuarios tienen `world_id` asignado
- [ ] Todos los docentes aprobados tienen `is_active: true`
- [ ] Has informado al equipo sobre el cambio
- [ ] Tienes acceso a la consola de Firebase para revertir si es necesario

---

## 🔄 Rollback (Revertir Cambios)

Si algo sale mal, puedes revertir:

### Desde la Consola
1. Ve a Firestore → Reglas
2. Click en "View History"
3. Selecciona la versión anterior
4. Click en "Restore"

### Desde CLI
```bash
# Ver historial
firebase firestore:rules:list

# Restaurar versión específica
firebase firestore:rules:restore [RULE_ID]
```

---

## 📊 Monitoreo Post-Despliegue

Monitorea durante las primeras 24 horas:

1. **Logs de Firestore**
   - Console → Firestore → Uso
   - Busca errores de "Permission denied"

2. **Reportes de Usuarios**
   - Pregunta si hay problemas de acceso
   - Documenta cualquier error

3. **Métricas de Uso**
   - Verifica que las operaciones normales funcionan
   - Compara con métricas anteriores

---

## 📞 Contacto y Soporte

Si necesitas ayuda:
1. Revisa `FIRESTORE_SECURITY_RULES.md` para documentación completa
2. Consulta los logs en Firebase Console
3. Usa el simulador de reglas para debug

---

**Fecha de creación**: Diciembre 26, 2025
**Estado**: Listo para producción ✅

## Generación de firestore.rules

`firestore.rules` es un archivo generado desde `firestore.rules.src`, sin comentarios ni indentación. Esta compactación solo reduce el tamaño del texto enviado; **no reduce el tamaño del ejecutable compilado por Firebase** ni demuestra que las reglas sean desplegables. `npm run build:rules` genera el archivo, y `npm run test:rules` valida su comportamiento en el emulador.

### Estado del límite compilado

El límite de Firebase es de menos de `256000` bytes compilados. Se refactorizaron validaciones repetidas manteniendo sus condiciones y se publicó el ruleset `projects/kairos-bcc81/rulesets/916f8f34-0a81-4f1b-b58e-cdacb9e3ebd6` en la release de Firestore. La API aceptó la publicación y luego se verificó que el contenido activo coincide con `firestore.rules`; esa aceptación confirma que el ruleset actual cumple el límite.

Antes de publicar, `npm run test:rules` pasó las 54 pruebas y el dry-run remoto compiló las reglas. Durante los intentos hubo `503 UNAVAILABLE` en solicitudes a la API de Rules; es un error de disponibilidad distinto del límite de compilación. Cuando la compilación excedía el límite, Firebase respondió primero `400 INVALID_ARGUMENT` con el tamaño real y la CLI luego mostraba `409` al intentar crear una release existente. Si aparece un `503`, reintenta; no lo uses como indicador del tamaño.

Mantén las validaciones de autorización al modificar las reglas; cambios futuros deben pasar `npm run test:rules` y el dry-run antes de publicar.

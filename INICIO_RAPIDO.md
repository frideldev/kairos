# 🚀 INICIO RÁPIDO - Deployment de Reglas de Seguridad

**Estado:** 🔴 Sistema en mantenimiento  
**Tiempo estimado:** 2-3 horas  
**Última actualización:** 2026-02-08

---

## ⚡ GUÍA RÁPIDA (Para ejecutar AHORA)

### Prerequisitos ✅

Tienes anunciado el mantenimiento, así que podemos proceder.

### Paso 1: Preparación Inicial (5 min)

```bash
cd /mnt/DATOS/Proyectos/merakisys/kairos

# Verificar Firebase CLI
firebase --version
# Si no está instalado: npm install -g firebase-tools

# Login a Firebase
firebase login

# Verificar proyecto
firebase use kairos-bcc81

# Dar permisos a scripts
chmod +x scripts/test-firestore-rules.sh
chmod +x scripts/rollback-firestore-rules.sh
```

---

### Paso 2: Backup de Seguridad (2 min)

```bash
# Crear directorio de backups
mkdir -p backups/firestore-rules

# Hacer backup con timestamp
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
cp firestore.rules "backups/firestore-rules/firestore.rules.BACKUP_${TIMESTAMP}"

# Descargar reglas de producción
firebase firestore:rules:get --project kairos-bcc81 > "backups/firestore-rules/firestore.rules.PRODUCTION_${TIMESTAMP}"

echo "✅ Backups creados"
ls -lh backups/firestore-rules/
```

---

### Paso 3: Obtener Tokens para Testing (10 min)

**Opción A: Desde el navegador (RECOMENDADO)**

1. Abre: https://kairos.merakisys.ia.bo
2. Inicia sesión como **ESTUDIANTE**
3. Abre DevTools (F12) > Console
4. Ejecuta:

```javascript
// Copiar y pegar en la consola del navegador
(async () => {
  const auth = window.firebase?.auth?.();
  if (!auth) {
    console.error('Firebase no disponible');
    return;
  }
  
  const user = auth.currentUser;
  if (!user) {
    console.error('No hay usuario autenticado');
    return;
  }
  
  const token = await user.getIdToken();
  const uid = user.uid;
  
  console.log('\n📋 Copia estas líneas en tu terminal:\n');
  console.log(`export TEST_USER_ID="${uid}"`);
  console.log(`export STUDENT_TOKEN="${token}"`);
})();
```

5. **Copia las líneas `export...` y pégalas en tu terminal**

**Opción B: Extracción manual (alternativa)**

1. Abre: https://kairos.merakisys.ia.bo
2. Login como estudiante
3. F12 > Application > IndexedDB > firebaseLocalStorageDb
4. Busca: `firebase:authUser:...`
5. Copia:
   - `uid` → TEST_USER_ID
   - `stsTokenManager.accessToken` → STUDENT_TOKEN

```bash
# Pegar en terminal:
export TEST_USER_ID="tu_uid_aqui"
export STUDENT_TOKEN="tu_token_aqui"

# Verificar
echo "USER ID: $TEST_USER_ID"
echo "TOKEN LENGTH: ${#STUDENT_TOKEN}"
```

---

### Paso 4: Obtener IDs Adicionales (2 min)

```bash
# Obtener World ID
export TEST_WORLD_ID=$(curl -s "https://firestore.googleapis.com/v1/projects/kairos-bcc81/databases/(default)/documents/worlds?pageSize=1" \
  -H "Authorization: Bearer $STUDENT_TOKEN" | \
  grep -o '"name":"[^"]*"' | head -1 | cut -d'/' -f6 | tr -d '"')

echo "✅ TEST_WORLD_ID: $TEST_WORLD_ID"

# Si necesitas Progress ID (opcional)
export TEST_PROGRESS_ID=$(curl -s "https://firestore.googleapis.com/v1/projects/kairos-bcc81/databases/(default)/documents/progress?pageSize=1" \
  -H "Authorization: Bearer $STUDENT_TOKEN" | \
  grep -o '"name":"[^"]*"' | head -1 | cut -d'/' -f6 | tr -d '"')

echo "Progress ID: $TEST_PROGRESS_ID (opcional)"
```

---

### Paso 5: Test Baseline - Confirmar Vulnerabilidades (3 min)

```bash
# Ejecutar tests con reglas ACTUALES (deben fallar)
echo "🧪 Testing reglas ACTUALES (deben mostrar vulnerabilidades)..."
./scripts/test-firestore-rules.sh

# Resultado esperado: Varios tests FALLAN (confirmando vulnerabilidades)
```

**⚠️ Esperado:** Los tests de seguridad DEBEN FALLAR, confirmando que las vulnerabilidades existen.

---

### Paso 6: Reemplazar Reglas (1 min)

```bash
# Backup adicional
cp firestore.rules firestore.rules.OLD

# Reemplazar con reglas seguras
cp firestore.rules.SECURE firestore.rules

# Validar sintaxis
firebase firestore:rules:validate --project kairos-bcc81

# Debe decir: ✅ Rules are valid
```

---

### Paso 7: Deployment (2 min)

```bash
echo "🚀 Desplegando reglas de seguridad..."

# Última confirmación
echo "⚠️  Última confirmación antes de desplegar"
read -p "¿Continuar con deployment? (SI en mayúsculas): " CONFIRM

if [ "$CONFIRM" == "SI" ]; then
    firebase deploy --only firestore:rules --project kairos-bcc81
    echo "✅ Deployment completado"
else
    echo "❌ Deployment cancelado"
    exit 1
fi
```

---

### Paso 8: Validación Post-Deployment (5 min)

```bash
# Esperar 10 segundos para que las reglas se propaguen
echo "⏳ Esperando propagación de reglas..."
sleep 10

# Re-ejecutar tests (ahora DEBEN PASAR)
echo "🧪 Testing reglas NUEVAS (deben pasar todos)..."
./scripts/test-firestore-rules.sh

# Resultado esperado: ✅ TODOS LOS TESTS PASAN
```

**✅ Esperado:** Todos los tests de seguridad DEBEN PASAR.

---

### Paso 9: Testing Manual (10 min)

Abre https://kairos.merakisys.ia.bo y verifica:

**Como Estudiante:**
- [ ] Login funciona
- [ ] Puedo ver mi dashboard
- [ ] Puedo ver mis cursos
- [ ] Puedo ver mi progreso
- [ ] Puedo actualizar mi perfil (nombre)
- [ ] Puedo inscribirme a cursos

**Como Docente (si tienes cuenta):**
- [ ] Login funciona
- [ ] Puedo ver mis estudiantes
- [ ] Puedo aprobar tareas

**Como Admin (si tienes cuenta):**
- [ ] Login funciona
- [ ] Puedo gestionar usuarios
- [ ] Puedo gestionar mundos

---

### Paso 10: Monitoreo (15 min)

```bash
# En otra terminal, monitorear logs
firebase firestore:logs --project kairos-bcc81

# Busca errores tipo:
# - PERMISSION_DENIED (normales para ataques bloqueados)
# - Errores en operaciones legítimas (⚠️ problema)
```

**Abre Firebase Console:**
https://console.firebase.google.com/project/kairos-bcc81/firestore/usage

Verifica:
- Tráfico normal (lecturas/escrituras)
- Errores de permisos < 5%
- Sin caídas drásticas

---

## 🔄 SI ALGO SALE MAL - Rollback Inmediato

```bash
# Opción 1: Rollback automático
./scripts/rollback-firestore-rules.sh

# Opción 2: Rollback manual
cp backups/firestore-rules/firestore.rules.BACKUP_XXXXXXXX_XXXXXX firestore.rules
firebase deploy --only firestore:rules --project kairos-bcc81
```

---

## ✅ DEPLOYMENT EXITOSO - Checklist Final

- [ ] Tests de seguridad PASARON
- [ ] Funcionalidades principales funcionan
- [ ] Sin errores críticos en logs
- [ ] Métricas normales en Firebase Console
- [ ] Usuarios reales probaron sin problemas

---

## 📊 Resultados Esperados

### ANTES del Deployment:
```
Tests de Seguridad:
❌ Usuario NO puede cambiar role → FAIL (puede hacerlo)
❌ Usuario NO puede leer otros usuarios → FAIL (puede hacerlo)
❌ Usuario NO puede listar progreso → FAIL (puede hacerlo)

Vulnerabilidades: 4 CRÍTICAS activas
```

### DESPUÉS del Deployment:
```
Tests de Seguridad:
✅ Usuario NO puede cambiar role → PASS (bloqueado)
✅ Usuario NO puede leer otros usuarios → PASS (bloqueado)
✅ Usuario NO puede listar progreso → PASS (bloqueado)

Vulnerabilidades: 0 CRÍTICAS
```

---

## 🆘 Soporte

**Si tienes problemas:**

1. **No entres en pánico** - Hay backup y rollback
2. **Revisa los logs** - Firebase Console
3. **Consulta:** GUIA_DEPLOYMENT_SEGURO.md (guía detallada)
4. **Rollback si es necesario** - Mejor prevenir

**Contacto:**
- Revisa los mensajes de error
- Consulta ANALISIS_SEGURIDAD_KAIROS.md
- Ejecuta rollback si es crítico

---

## 📚 Documentación Completa

- [GUIA_DEPLOYMENT_SEGURO.md](GUIA_DEPLOYMENT_SEGURO.md) - Guía paso a paso detallada
- [ANALISIS_SEGURIDAD_KAIROS.md](ANALISIS_SEGURIDAD_KAIROS.md) - Análisis completo de vulnerabilidades
- [PLAN_SEGURIDAD_FIRESTORE.md](PLAN_SEGURIDAD_FIRESTORE.md) - Plan de remediación
- [firestore.rules.SECURE](firestore.rules.SECURE) - Reglas corregidas

---

## ⏱️ Timeline Sugerido

| Tiempo | Fase | Actividad |
|--------|------|-----------|
| 0:00 | Prep | Backup y verificación |
| 0:10 | Test | Obtener tokens y testear baseline |
| 0:20 | Deploy | Reemplazar y desplegar reglas |
| 0:25 | Validación | Tests post-deployment |
| 0:35 | Testing | Testing manual de funcionalidades |
| 0:50 | Monitoreo | Monitoreo de logs y métricas |
| 1:05 | ✅ | Deployment completado si todo OK |

**Total: ~1 hora** (o 2-3h si incluyes testing extensivo)

---

## 🎯 Próximos Pasos (Después del Deployment)

1. **Hoy:** Monitorear durante 4-6 horas
2. **Mañana:** Revisar métricas de 24h
3. **Esta semana:** Anunciar que sistema está estable
4. **Próxima semana:** Planificar Fase 2 (Custom Claims)
5. **En 2 semanas:** Implementar App Check

---

**¿Listo para comenzar?**

```bash
# Empieza aquí:
cd /mnt/DATOS/Proyectos/merakisys/kairos
chmod +x scripts/*.sh
echo "✅ Listo para comenzar deployment"
```

¡Éxito con el deployment! 🚀

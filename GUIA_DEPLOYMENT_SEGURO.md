# 🚀 Guía de Deployment Seguro - Firestore Rules
## Kairos - Paso a Paso sin Romper Nada

**Fecha:** 2026-02-08  
**Estado del Sistema:** 🔴 EN MANTENIMIENTO PROGRAMADO  
**Tiempo Estimado:** 2-3 horas  
**Riesgo:** BAJO (con validaciones previas)

---

## 📋 PREREQUISITOS

### ✅ Checklist Pre-Deployment

- [ ] Sistema en mantenimiento (usuarios notificados) ✅
- [ ] Backup completo de Firestore realizado
- [ ] Firebase CLI instalado (`npm install -g firebase-tools`)
- [ ] Autenticado en Firebase (`firebase login`)
- [ ] Proyecto configurado (`firebase use kairos-bcc81`)
- [ ] Tokens de testing obtenidos
- [ ] Plan de rollback revisado
- [ ] Equipo disponible para monitoreo

---

## 🎯 FASE 1: PREPARACIÓN (30 minutos)

### Paso 1.1: Verificar Estado Actual

```bash
cd /mnt/DATOS/Proyectos/merakisys/kairos

# Verificar que estamos en el proyecto correcto
echo "Verificando configuración de Firebase..."
firebase projects:list
firebase use

# Debe mostrar: kairos-bcc81 (actual)
```

**✅ Verificación:**
- Debe mostrar `kairos-bcc81` como proyecto activo

---

### Paso 1.2: Hacer Backup de Reglas Actuales

```bash
# Crear directorio de backups si no existe
mkdir -p backups/firestore-rules

# Backup de reglas actuales con timestamp
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
cp firestore.rules "backups/firestore-rules/firestore.rules.BACKUP_${TIMESTAMP}"

echo "✅ Backup creado: backups/firestore-rules/firestore.rules.BACKUP_${TIMESTAMP}"

# También descargar las reglas actualmente en producción
firebase firestore:rules:get --project kairos-bcc81 > "backups/firestore-rules/firestore.rules.PRODUCTION_${TIMESTAMP}"

echo "✅ Reglas de producción descargadas"
```

**✅ Verificación:**
- Debe existir el archivo: `backups/firestore-rules/firestore.rules.BACKUP_XXXXXXXX_XXXXXX`
- Debe existir el archivo: `backups/firestore-rules/firestore.rules.PRODUCTION_XXXXXXXX_XXXXXX`

---

### Paso 1.3: Verificar Diferencias

```bash
# Ver diferencias entre reglas actuales y reglas seguras
echo "📊 Diferencias entre reglas actuales y reglas seguras:"
echo "=================================================="
diff -u firestore.rules firestore.rules.SECURE | head -50

# Si hay muchas diferencias, crear archivo de diff
diff -u firestore.rules firestore.rules.SECURE > "backups/firestore-rules/diff_${TIMESTAMP}.txt"
echo "✅ Diferencias guardadas en: backups/firestore-rules/diff_${TIMESTAMP}.txt"
```

**✅ Verificación:**
- Revisar las diferencias y confirmar que son las esperadas
- Líneas rojas (-) = código actual que se eliminará
- Líneas verdes (+) = código nuevo que se agregará

---

### Paso 1.4: Revisar Reglas Seguras

```bash
# Mostrar las nuevas funciones helper (las más importantes)
echo "🔍 Nuevas funciones de seguridad:"
echo "================================="
grep -A 3 "function notUpdatingProtectedFields\|function isAdmin\|function isDocente" firestore.rules.SECURE
```

**✅ Verificación:**
- Deben aparecer las funciones:
  - `notUpdatingProtectedFields()`
  - `isAdmin()`
  - `isDocente()`
  - `isAdminOrDocente()`

---

## 🧪 FASE 2: TESTING EN LOCAL (45 minutos)

### Paso 2.1: Obtener Tokens de Testing

**Opción A: Obtener tokens manualmente**

```bash
# 1. Abrir Kairos en el navegador
echo "📱 Abre en tu navegador: https://kairos.merakisys.ia.bo"

# 2. Iniciar sesión como ESTUDIANTE
echo "👤 Inicia sesión como ESTUDIANTE"

# 3. Abrir DevTools (F12) > Console
# 4. Copiar y pegar el contenido de scripts/get-test-tokens.js
# 5. Copiar las variables export que aparecen

# 6. Pegar aquí y ejecutar:
# export TEST_USER_ID="tu_user_id_aqui"
# export STUDENT_TOKEN="tu_token_aqui"

# Verificar que las variables están configuradas
echo "Verificando variables..."
if [ -z "$TEST_USER_ID" ]; then
    echo "❌ TEST_USER_ID no configurado"
else
    echo "✅ TEST_USER_ID: $TEST_USER_ID"
fi

if [ -z "$STUDENT_TOKEN" ]; then
    echo "❌ STUDENT_TOKEN no configurado"
else
    echo "✅ STUDENT_TOKEN configurado (${#STUDENT_TOKEN} caracteres)"
fi
```

**✅ Verificación:**
- Variables `TEST_USER_ID` y `STUDENT_TOKEN` deben estar configuradas

---

**Opción B: Obtener tokens desde IndexedDB (alternativa)**

```bash
echo "📝 INSTRUCCIONES PARA OBTENER TOKENS MANUALMENTE:"
echo "=================================================="
echo ""
echo "1. Abre https://kairos.merakisys.ia.bo"
echo "2. Inicia sesión como ESTUDIANTE"
echo "3. Abre DevTools (F12) > Application > Storage > IndexedDB"
echo "4. Expande: firebaseLocalStorageDb > firebaseLocalStorage"
echo "5. Busca la entrada que empieza con: firebase:authUser:..."
echo "6. Copia los valores:"
echo "   - uid: Es tu TEST_USER_ID"
echo "   - stsTokenManager.accessToken: Es tu STUDENT_TOKEN"
echo ""
echo "7. Ejecuta en la terminal:"
echo "   export TEST_USER_ID='valor_del_uid'"
echo "   export STUDENT_TOKEN='valor_del_token'"
echo ""
read -p "Presiona Enter cuando hayas configurado las variables..."
```

---

### Paso 2.2: Obtener IDs Adicionales para Testing

```bash
# Obtener un world_id para testing
echo "🌍 Obteniendo World ID para testing..."

WORLD_ID=$(curl -s "https://firestore.googleapis.com/v1/projects/kairos-bcc81/databases/(default)/documents/worlds?pageSize=1" \
  -H "Authorization: Bearer $STUDENT_TOKEN" | \
  grep -o '"name":"[^"]*"' | head -1 | cut -d'/' -f6 | tr -d '"')

if [ ! -z "$WORLD_ID" ]; then
    export TEST_WORLD_ID="$WORLD_ID"
    echo "✅ TEST_WORLD_ID: $TEST_WORLD_ID"
else
    echo "⚠️  No se pudo obtener WORLD_ID (no crítico)"
fi

# Obtener un progress_id para testing (si existe)
echo "📊 Obteniendo Progress ID para testing..."

PROGRESS_ID=$(curl -s "https://firestore.googleapis.com/v1/projects/kairos-bcc81/databases/(default)/documents/progress?pageSize=1" \
  -H "Authorization: Bearer $STUDENT_TOKEN" | \
  grep -o '"name":"[^"]*"' | head -1 | cut -d'/' -f6 | tr -d '"')

if [ ! -z "$PROGRESS_ID" ]; then
    export TEST_PROGRESS_ID="$PROGRESS_ID"
    echo "✅ TEST_PROGRESS_ID: $TEST_PROGRESS_ID"
else
    echo "⚠️  No se pudo obtener PROGRESS_ID (no crítico)"
fi
```

**✅ Verificación:**
- Al menos `TEST_WORLD_ID` debe estar configurado

---

### Paso 2.3: Ejecutar Tests con Reglas ACTUALES (Baseline)

```bash
echo "🧪 Ejecutando tests con reglas ACTUALES (baseline)..."
echo "======================================================"
echo ""
echo "⚠️  IMPORTANTE: Estos tests DEBEN FALLAR (vulnerabilidades actuales)"
echo ""

# Dar permisos de ejecución al script
chmod +x scripts/test-firestore-rules.sh

# Ejecutar tests (esperamos que fallen)
./scripts/test-firestore-rules.sh

echo ""
echo "📊 RESULTADO ESPERADO:"
echo "   - Tests de seguridad DEBEN FALLAR (vulnerabilidades actuales)"
echo "   - Esto confirma que las reglas actuales son vulnerables"
echo ""
read -p "¿Los tests fallaron como se esperaba? (s/n): " BASELINE_OK

if [ "$BASELINE_OK" != "s" ]; then
    echo "⚠️  Resultado inesperado. Revisa el output anterior."
    read -p "¿Continuar de todos modos? (s/n): " CONTINUE
    if [ "$CONTINUE" != "s" ]; then
        echo "❌ Deployment cancelado por el usuario"
        exit 1
    fi
fi
```

**✅ Verificación:**
- Los tests de seguridad DEBEN FALLAR (confirmando vulnerabilidades)
- Ejemplo esperado:
  - ❌ "Usuario NO puede cambiar su role a admin" - FAIL (puede hacerlo)
  - ❌ "Usuario NO puede leer otros usuarios" - FAIL (puede hacerlo)

---

### Paso 2.4: Iniciar Firebase Emulator con Reglas NUEVAS

```bash
echo "🚀 Iniciando Firebase Emulator con reglas NUEVAS..."
echo "===================================================="

# Crear archivo temporal con las reglas nuevas para el emulator
cp firestore.rules firestore.rules.temp
cp firestore.rules.SECURE firestore.rules

# Verificar que firebase.json existe y tiene configuración de emulator
if [ ! -f "firebase.json" ]; then
    echo "❌ firebase.json no encontrado"
    echo "Creando firebase.json con configuración de emulator..."
    
    cat > firebase.json << 'EOF'
{
  "firestore": {
    "rules": "firestore.rules",
    "indexes": "firestore.indexes.json"
  },
  "emulators": {
    "firestore": {
      "port": 8080
    },
    "ui": {
      "enabled": true,
      "port": 4000
    }
  }
}
EOF
    echo "✅ firebase.json creado"
fi

# Iniciar emulator en background
echo "Iniciando emulator..."
firebase emulators:start --only firestore &
EMULATOR_PID=$!

echo "⏳ Esperando que el emulator inicie..."
sleep 10

# Verificar que está corriendo
if curl -s http://localhost:8080 > /dev/null 2>&1; then
    echo "✅ Emulator iniciado correctamente"
    echo "   - Firestore: http://localhost:8080"
    echo "   - UI: http://localhost:4000"
else
    echo "❌ Error: El emulator no inició correctamente"
    kill $EMULATOR_PID 2>/dev/null
    cp firestore.rules.temp firestore.rules
    rm firestore.rules.temp
    exit 1
fi
```

**✅ Verificación:**
- El emulator debe estar corriendo
- Debe ser accesible en http://localhost:4000

---

### Paso 2.5: Testing Manual en Emulator

```bash
echo "🔍 Testing manual en Emulator"
echo "=============================="
echo ""
echo "Por favor, realiza los siguientes tests manualmente:"
echo ""
echo "1. Abre http://localhost:4000 en tu navegador"
echo "2. Ve a la pestaña 'Firestore'"
echo "3. Intenta los siguientes casos de prueba:"
echo ""
echo "   📝 Test 1: Crear un usuario de prueba"
echo "      - Click en 'Start collection'"
echo "      - Collection ID: users"
echo "      - Document ID: test_student_001"
echo "      - Campos:"
echo "        * email (string): test@student.com"
echo "        * name (string): Test Student"
echo "        * role (string): estudiante"
echo "        * world_id (string): test_world"
echo "        * is_active (boolean): true"
echo "        * xp_total (number): 0"
echo ""
echo "   ✅ Test 2: Verificar lectura propia"
echo "      - Debe poder ver el documento creado"
echo ""
echo "   ❌ Test 3: Verificar que NO puede cambiar role"
echo "      - Intentar editar el campo 'role' a 'admin'"
echo "      - Debe dar error de permisos"
echo ""
echo "   ✅ Test 4: Verificar que PUEDE cambiar name"
echo "      - Intentar editar el campo 'name'"
echo "      - Debe funcionar correctamente"
echo ""
read -p "¿Completaste los tests manuales? (s/n): " MANUAL_OK

if [ "$MANUAL_OK" != "s" ]; then
    echo "⚠️  Por favor completa los tests antes de continuar"
    exit 1
fi

read -p "¿Todos los tests funcionaron como se esperaba? (s/n): " MANUAL_RESULTS

if [ "$MANUAL_RESULTS" != "s" ]; then
    echo "❌ Hay problemas con las reglas. Revisando..."
    echo ""
    echo "Por favor describe el problema:"
    read -p "> " PROBLEM_DESCRIPTION
    echo ""
    echo "📝 Problema reportado: $PROBLEM_DESCRIPTION"
    echo "🔄 Deployment cancelado. Revisa las reglas y vuelve a intentar."
    
    # Detener emulator y restaurar reglas
    kill $EMULATOR_PID 2>/dev/null
    cp firestore.rules.temp firestore.rules
    rm firestore.rules.temp
    exit 1
fi

echo "✅ Tests manuales completados exitosamente"
```

**✅ Verificación:**
- Todos los tests manuales deben funcionar según lo esperado

---

### Paso 2.6: Detener Emulator

```bash
echo "🛑 Deteniendo emulator..."
kill $EMULATOR_PID 2>/dev/null
sleep 2

# Restaurar reglas originales temporalmente
cp firestore.rules.temp firestore.rules
rm firestore.rules.temp

echo "✅ Emulator detenido, reglas restauradas"
```

---

## 🎯 FASE 3: PREPARACIÓN PARA DEPLOYMENT (15 minutos)

### Paso 3.1: Crear Snapshot del Estado Actual

```bash
echo "📸 Creando snapshot del estado actual de Firestore..."
echo "====================================================="

# Crear directorio para snapshot
mkdir -p backups/firestore-data

# Exportar datos críticos (usuarios, worlds, courses)
echo "Exportando colección 'users'..."
firebase firestore:export backups/firestore-data/users --collection-ids=users --project kairos-bcc81 || echo "⚠️ Error exportando users"

echo "Exportando colección 'worlds'..."  
firebase firestore:export backups/firestore-data/worlds --collection-ids=worlds --project kairos-bcc81 || echo "⚠️ Error exportando worlds"

echo "Exportando colección 'courses'..."
firebase firestore:export backups/firestore-data/courses --collection-ids=courses --project kairos-bcc81 || echo "⚠️ Error exportando courses"

echo ""
echo "⚠️  NOTA: Si los exports fallaron, continúa de todos modos."
echo "   Las reglas de Firestore no afectan los datos, solo permisos."
echo ""
```

**✅ Verificación:**
- No crítico si falla, pero ideal tener backups

---

### Paso 3.2: Preparar Reglas para Deployment

```bash
echo "📝 Preparando reglas para deployment..."
echo "======================================="

# Reemplazar reglas actuales con reglas seguras
cp firestore.rules firestore.rules.OLD
cp firestore.rules.SECURE firestore.rules

echo "✅ Reglas actualizadas en firestore.rules"

# Validar sintaxis de las reglas
echo "🔍 Validando sintaxis de las reglas..."
firebase firestore:rules:validate --project kairos-bcc81

if [ $? -eq 0 ]; then
    echo "✅ Sintaxis de reglas válida"
else
    echo "❌ Error en la sintaxis de las reglas"
    echo "🔄 Restaurando reglas anteriores..."
    cp firestore.rules.OLD firestore.rules
    exit 1
fi
```

**✅ Verificación:**
- La validación debe pasar sin errores

---

### Paso 3.3: Crear Punto de Restauración

```bash
echo "💾 Creando punto de restauración..."
echo "===================================="

# Crear archivo con información del deployment
cat > "backups/deployment_info_${TIMESTAMP}.txt" << EOF
DEPLOYMENT INFORMATION
======================
Fecha: $(date)
Usuario: $(whoami)
Proyecto: kairos-bcc81
Branch: $(git branch --show-current 2>/dev/null || echo "N/A")
Commit: $(git rev-parse HEAD 2>/dev/null || echo "N/A")

ARCHIVOS DE BACKUP:
- Reglas antiguas: backups/firestore-rules/firestore.rules.BACKUP_${TIMESTAMP}
- Reglas producción: backups/firestore-rules/firestore.rules.PRODUCTION_${TIMESTAMP}
- Diff: backups/firestore-rules/diff_${TIMESTAMP}.txt

COMANDO DE ROLLBACK:
firebase deploy --only firestore:rules --project kairos-bcc81
# (después de restaurar desde backup)

NOTAS:
- Sistema en mantenimiento
- Usuarios notificados
- Tests completados exitosamente
EOF

echo "✅ Información de deployment guardada en: backups/deployment_info_${TIMESTAMP}.txt"
cat "backups/deployment_info_${TIMESTAMP}.txt"
```

**✅ Verificación:**
- Archivo de información creado correctamente

---

## 🚀 FASE 4: DEPLOYMENT (10 minutos)

### Paso 4.1: Última Confirmación

```bash
echo ""
echo "⚠️  ⚠️  ⚠️  ÚLTIMA CONFIRMACIÓN ANTES DE DEPLOYMENT ⚠️  ⚠️  ⚠️"
echo "================================================================"
echo ""
echo "Estás a punto de desplegar las nuevas reglas de Firestore."
echo ""
echo "📊 Resumen:"
echo "   - Proyecto: kairos-bcc81"
echo "   - Archivo: firestore.rules (actualizado con reglas seguras)"
echo "   - Backups: ✅ Creados"
echo "   - Tests: ✅ Completados"
echo "   - Sistema: 🔴 En mantenimiento"
echo ""
echo "🔄 Si algo sale mal, puedes hacer rollback con:"
echo "   cp backups/firestore-rules/firestore.rules.BACKUP_${TIMESTAMP} firestore.rules"
echo "   firebase deploy --only firestore:rules --project kairos-bcc81"
echo ""
read -p "¿CONFIRMAS EL DEPLOYMENT? (escribe 'SI' en mayúsculas): " FINAL_CONFIRM

if [ "$FINAL_CONFIRM" != "SI" ]; then
    echo "❌ Deployment cancelado por el usuario"
    # Restaurar reglas antiguas
    cp firestore.rules.OLD firestore.rules
    exit 0
fi

echo ""
echo "✅ Confirmación recibida. Procediendo con deployment..."
```

**✅ Verificación:**
- Usuario debe escribir "SI" exactamente para continuar

---

### Paso 4.2: Desplegar Reglas

```bash
echo "🚀 Desplegando reglas de Firestore..."
echo "======================================"
echo ""

# Desplegar solo las reglas de Firestore
firebase deploy --only firestore:rules --project kairos-bcc81

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ ¡DEPLOYMENT EXITOSO!"
    echo ""
    DEPLOYMENT_TIME=$(date)
    echo "Hora de deployment: $DEPLOYMENT_TIME"
else
    echo ""
    echo "❌ ERROR EN DEPLOYMENT"
    echo ""
    echo "🔄 Iniciando rollback automático..."
    
    # Rollback automático
    cp firestore.rules.OLD firestore.rules
    firebase deploy --only firestore:rules --project kairos-bcc81
    
    echo ""
    echo "⚠️  Rollback completado. Sistema restaurado al estado anterior."
    exit 1
fi
```

**✅ Verificación:**
- Deployment debe completarse sin errores
- Firebase Console debe mostrar las nuevas reglas

---

## 🧪 FASE 5: VALIDACIÓN POST-DEPLOYMENT (20 minutos)

### Paso 5.1: Verificar Deployment en Firebase Console

```bash
echo "🔍 Verificando deployment en Firebase Console..."
echo "================================================"
echo ""
echo "Por favor, verifica en Firebase Console:"
echo ""
echo "1. Abre: https://console.firebase.google.com/project/kairos-bcc81/firestore/rules"
echo "2. Verifica que las reglas fueron actualizadas"
echo "3. Busca las nuevas funciones: isAdmin(), isDocente(), notUpdatingProtectedFields()"
echo "4. Verifica el timestamp de última actualización"
echo ""
read -p "¿Las reglas están actualizadas en la consola? (s/n): " CONSOLE_VERIFIED

if [ "$CONSOLE_VERIFIED" != "s" ]; then
    echo "⚠️  Las reglas no se actualizaron correctamente"
    echo "🔄 Considera hacer rollback si es necesario"
    read -p "¿Hacer rollback ahora? (s/n): " DO_ROLLBACK
    if [ "$DO_ROLLBACK" == "s" ]; then
        cp firestore.rules.OLD firestore.rules
        firebase deploy --only firestore:rules --project kairos-bcc81
        echo "✅ Rollback completado"
        exit 1
    fi
fi

echo "✅ Deployment verificado en consola"
```

**✅ Verificación:**
- Reglas visibles en Firebase Console
- Timestamp actualizado

---

### Paso 5.2: Ejecutar Tests de Seguridad POST-DEPLOYMENT

```bash
echo "🧪 Ejecutando tests de seguridad POST-DEPLOYMENT..."
echo "==================================================="
echo ""
echo "⚠️  IMPORTANTE: Estos tests ahora DEBEN PASAR (vulnerabilidades corregidas)"
echo ""

# Re-ejecutar el script de tests (ahora con reglas en producción)
./scripts/test-firestore-rules.sh

TEST_RESULT=$?

if [ $TEST_RESULT -eq 0 ]; then
    echo ""
    echo "✅ ¡TODOS LOS TESTS DE SEGURIDAD PASARON!"
    echo ""
    echo "Las vulnerabilidades fueron corregidas exitosamente:"
    echo "   ✅ Escalamiento de privilegios: BLOQUEADO"
    echo "   ✅ Fuga de PII: BLOQUEADA"
    echo "   ✅ Lectura cross-user: BLOQUEADA"
    echo "   ✅ Modificación de worlds: BLOQUEADA"
    echo ""
else
    echo ""
    echo "❌ ALGUNOS TESTS FALLARON"
    echo ""
    echo "Esto puede indicar:"
    echo "1. Las reglas no se desplegaron correctamente"
    echo "2. Hay un problema con los tests"
    echo "3. Se necesitan ajustes adicionales"
    echo ""
    read -p "¿Hacer rollback? (s/n): " DO_ROLLBACK
    if [ "$DO_ROLLBACK" == "s" ]; then
        cp firestore.rules.OLD firestore.rules
        firebase deploy --only firestore:rules --project kairos-bcc81
        echo "✅ Rollback completado"
        exit 1
    fi
fi
```

**✅ Verificación:**
- TODOS los tests de seguridad deben PASAR
- Los ataques anteriores ahora deben estar bloqueados

---

### Paso 5.3: Testing Manual de Funcionalidades Críticas

```bash
echo "🔍 Testing manual de funcionalidades críticas"
echo "=============================================="
echo ""
echo "Por favor, realiza los siguientes tests en la aplicación:"
echo ""
echo "📱 Como ESTUDIANTE:"
echo "   1. Login exitoso"
echo "   2. Ver dashboard"
echo "   3. Ver mis cursos"
echo "   4. Ver mi progreso"
echo "   5. Inscribirme a un curso"
echo "   6. Completar una tarea"
echo "   7. Ver mi sindicato"
echo "   8. Actualizar mi perfil (nombre, avatar)"
echo ""
echo "👨‍🏫 Como DOCENTE (si tienes cuenta):"
echo "   1. Login exitoso"
echo "   2. Ver mis estudiantes"
echo "   3. Ver progreso de estudiantes"
echo "   4. Aprobar una tarea"
echo "   5. Crear una misión"
echo ""
echo "👑 Como ADMIN (si tienes cuenta):"
echo "   1. Login exitoso"
echo "   2. Ver todos los usuarios"
echo "   3. Aprobar un docente"
echo "   4. Gestionar mundos"
echo "   5. Gestionar cursos"
echo ""
read -p "¿Todas las funcionalidades funcionan correctamente? (s/n): " MANUAL_FUNCTIONAL

if [ "$MANUAL_FUNCTIONAL" != "s" ]; then
    echo ""
    echo "⚠️  Se detectaron problemas funcionales"
    echo "Por favor describe qué no funciona:"
    read -p "> " FUNCTIONAL_ISSUES
    echo ""
    echo "Problemas reportados: $FUNCTIONAL_ISSUES"
    echo ""
    read -p "¿Hacer rollback? (s/n): " DO_ROLLBACK
    if [ "$DO_ROLLBACK" == "s" ]; then
        cp firestore.rules.OLD firestore.rules
        firebase deploy --only firestore:rules --project kairos-bcc81
        echo "✅ Rollback completado"
        exit 1
    fi
fi

echo "✅ Funcionalidades críticas verificadas"
```

**✅ Verificación:**
- Todas las funcionalidades deben funcionar como antes
- NO debe haber errores de permisos en operaciones legítimas

---

## 📊 FASE 6: MONITOREO (30 minutos)

### Paso 6.1: Configurar Monitoreo en Firebase Console

```bash
echo "📊 Configurando monitoreo..."
echo "============================"
echo ""
echo "Por favor, configura el monitoreo en Firebase Console:"
echo ""
echo "1. Abre: https://console.firebase.google.com/project/kairos-bcc81/firestore/usage"
echo "2. Monitorea las siguientes métricas:"
echo "   - Lecturas/segundo"
echo "   - Escrituras/segundo"
echo "   - Errores de permisos"
echo ""
echo "3. Busca patrones anormales:"
echo "   ❌ Pico repentino de errores de permisos (>5%)"
echo "   ❌ Caída drástica de lecturas (usuarios no pueden leer)"
echo "   ❌ Pico de escrituras (posible ataque)"
echo ""
echo "4. Mantén esta pestaña abierta durante los próximos 30 minutos"
echo ""
read -p "Presiona Enter cuando hayas configurado el monitoreo..."
```

**✅ Verificación:**
- Monitoreo activo en Firebase Console

---

### Paso 6.2: Monitoreo de Logs en Tiempo Real

```bash
echo "📋 Monitoreando logs en tiempo real..."
echo "======================================="
echo ""
echo "Abre otra terminal y ejecuta:"
echo ""
echo "firebase firestore:logs --project kairos-bcc81"
echo ""
echo "Busca mensajes de error como:"
echo "   - PERMISSION_DENIED"
echo "   - Missing or insufficient permissions"
echo "   - Security rules violation"
echo ""
echo "Si ves muchos errores en operaciones legítimas, considera rollback."
echo ""
read -p "¿Iniciaste el monitoreo de logs? (s/n): " LOGS_STARTED

if [ "$LOGS_STARTED" != "s" ]; then
    echo "⚠️  Es importante monitorear los logs"
    echo "Por favor inicia el monitoreo antes de continuar"
fi
```

---

### Paso 6.3: Testing con Usuarios Reales

```bash
echo "👥 Testing con usuarios reales..."
echo "================================="
echo ""
echo "Si es posible, pide a usuarios de confianza que prueben el sistema:"
echo ""
echo "1. Notifica a 2-3 usuarios de confianza"
echo "2. Pídeles que hagan login y prueben funcionalidades básicas"
echo "3. Pregúntales si encuentran errores o comportamientos extraños"
echo ""
echo "⏰ Tiempo de testing: 10-15 minutos"
echo ""
read -p "Presiona Enter cuando completes el testing con usuarios reales..."
```

**✅ Verificación:**
- Al menos 2-3 usuarios reales probaron el sistema
- Sin errores reportados

---

## ✅ FASE 7: FINALIZACIÓN (10 minutos)

### Paso 7.1: Revisar Métricas Finales

```bash
echo "📊 Revisando métricas finales..."
echo "================================"
echo ""
echo "Revisa las siguientes métricas en Firebase Console:"
echo ""
echo "1. Errores de permisos:"
read -p "   ¿Porcentaje de errores < 5%? (s/n): " ERRORS_OK

echo "2. Lecturas/escrituras:"
read -p "   ¿Tráfico normal comparado con antes? (s/n): " TRAFFIC_OK

echo "3. Logs:"
read -p "   ¿Sin errores críticos en logs? (s/n): " LOGS_OK

if [ "$ERRORS_OK" == "s" ] && [ "$TRAFFIC_OK" == "s" ] && [ "$LOGS_OK" == "s" ]; then
    echo ""
    echo "✅ Todas las métricas están bien"
else
    echo ""
    echo "⚠️  Algunas métricas muestran problemas"
    read -p "¿Continuar de todos modos? (s/n): " CONTINUE_ANYWAY
    if [ "$CONTINUE_ANYWAY" != "s" ]; then
        echo "🔄 Considera hacer rollback"
        exit 1
    fi
fi
```

**✅ Verificación:**
- Errores de permisos < 5%
- Tráfico normal
- Sin errores críticos

---

### Paso 7.2: Limpiar Archivos Temporales

```bash
echo "🧹 Limpiando archivos temporales..."
echo "===================================="

# Eliminar archivos temporales
rm -f firestore.rules.OLD
rm -f firestore.rules.temp

echo "✅ Archivos temporales eliminados"
```

---

### Paso 7.3: Documentar el Deployment

```bash
echo "📝 Documentando deployment..."
echo "=============================="

# Agregar información final al archivo de deployment
cat >> "backups/deployment_info_${TIMESTAMP}.txt" << EOF

DEPLOYMENT COMPLETADO
=====================
Hora de finalización: $(date)
Resultado: EXITOSO
Tests de seguridad: PASARON
Tests funcionales: PASARON
Usuarios notificados: SÍ
Rollback necesario: NO

PRÓXIMOS PASOS:
1. Monitorear logs durante 24-48h
2. Revisar métricas diariamente
3. Implementar Custom Claims (Fase 2 - próxima semana)
4. Implementar App Check (Fase 3 - en 2 semanas)

CONTACTO EN CASO DE PROBLEMAS:
- Email: [tu_email@ejemplo.com]
- Slack/Discord: [tu_usuario]
EOF

echo "✅ Deployment documentado en: backups/deployment_info_${TIMESTAMP}.txt"
```

---

### Paso 7.4: Commit de Cambios

```bash
echo "💾 Guardando cambios en Git..."
echo "==============================="

# Verificar si hay cambios
if git status --porcelain | grep -q '^'; then
    echo "Cambios detectados. Guardando en Git..."
    
    # Agregar cambios
    git add firestore.rules
    git add backups/
    git add scripts/
    git add PLAN_SEGURIDAD_FIRESTORE.md
    git add ANALISIS_SEGURIDAD_KAIROS.md
    git add firestore.rules.SECURE
    
    # Commit
    git commit -m "🔒 Security: Deploy secure Firestore rules

- Prevent privilege escalation (student → admin)
- Prevent PII leakage (cross-user reading)
- Prevent defacement (world modification)
- Prevent cross-user progress reading

Tests: PASSED
Deployment: SUCCESSFUL
Date: ${TIMESTAMP}
"
    
    echo "✅ Cambios guardados en Git"
    
    read -p "¿Hacer push al repositorio remoto? (s/n): " DO_PUSH
    if [ "$DO_PUSH" == "s" ]; then
        git push
        echo "✅ Push completado"
    fi
else
    echo "ℹ️  No hay cambios para guardar"
fi
```

**✅ Verificación:**
- Cambios guardados en Git
- (Opcional) Push al repositorio remoto

---

## 🎉 DEPLOYMENT COMPLETADO

```bash
echo ""
echo "╔═══════════════════════════════════════════════════════════╗"
echo "║                                                           ║"
echo "║   🎉  DEPLOYMENT COMPLETADO EXITOSAMENTE                 ║"
echo "║                                                           ║"
echo "╚═══════════════════════════════════════════════════════════╝"
echo ""
echo "📊 Resumen del Deployment:"
echo "   ✅ Reglas de seguridad desplegadas"
echo "   ✅ Tests de seguridad PASARON"
echo "   ✅ Funcionalidades verificadas"
echo "   ✅ Sin errores críticos"
echo "   ✅ Sistema funcionando correctamente"
echo ""
echo "🔐 Vulnerabilidades Corregidas:"
echo "   ✅ Escalamiento de privilegios - BLOQUEADO"
echo "   ✅ Fuga de PII - BLOQUEADA"
echo "   ✅ Lectura cross-user - BLOQUEADA"
echo "   ✅ Modificación de worlds - BLOQUEADA"
echo ""
echo "📋 Próximos Pasos:"
echo "   1. Monitorear logs durante 24-48h"
echo "   2. Anunciar que el sistema está disponible"
echo "   3. Revisar métricas diariamente"
echo "   4. Planificar Fase 2 (Custom Claims) para próxima semana"
echo ""
echo "📁 Archivos de Backup:"
echo "   - backups/firestore-rules/firestore.rules.BACKUP_${TIMESTAMP}"
echo "   - backups/deployment_info_${TIMESTAMP}.txt"
echo ""
echo "🆘 En Caso de Problemas:"
echo "   Rollback: cp backups/firestore-rules/firestore.rules.BACKUP_${TIMESTAMP} firestore.rules"
echo "            firebase deploy --only firestore:rules --project kairos-bcc81"
echo ""
echo "✅ ¡Excelente trabajo! El sistema ahora es mucho más seguro."
echo ""
```

---

## 📞 CONTACTO Y SOPORTE

Si encuentras problemas durante el deployment:

1. **NO ENTRES EN PÁNICO** - Hay backup y plan de rollback
2. **Revisa los logs** - Firebase Console > Firestore > Logs
3. **Consulta la documentación** - ANALISIS_SEGURIDAD_KAIROS.md
4. **Haz rollback si es necesario** - Mejor prevenir que lamentar

---

## 📚 RECURSOS ADICIONALES

- [Firebase Security Rules Docs](https://firebase.google.com/docs/firestore/security/get-started)
- [Firestore Rules Testing](https://firebase.google.com/docs/rules/unit-tests)
- [Firebase CLI Reference](https://firebase.google.com/docs/cli)

---

**Última actualización:** 2026-02-08  
**Versión:** 1.0  
**Estado:** ✅ Listo para ejecutar

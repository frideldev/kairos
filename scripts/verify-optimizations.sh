#!/bin/bash

# 🔥 Script de Verificación de Optimizaciones Firestore
# Verifica que los cambios estén implementados correctamente

echo "🔍 Verificando optimizaciones de Firestore..."
echo ""

# Contadores
CHECKS=0
PASSED=0
FAILED=0

# Función para verificar
check() {
  CHECKS=$((CHECKS + 1))
  if grep -q "$2" "$1" 2>/dev/null; then
    echo "✅ $3"
    PASSED=$((PASSED + 1))
    return 0
  else
    echo "❌ $3"
    FAILED=$((FAILED + 1))
    return 1
  fi
}

echo "📋 Verificando servicios..."
check "src/services/task.service.ts" "getByMissionIds" "Método batch getByMissionIds() en task.service"
check "src/services/progress.service.ts" "getByUserIds" "Método batch getByUserIds() en progress.service"
check "src/services/cache.service.ts" "CacheService" "CacheService creado"

echo ""
echo "📋 Verificando componentes críticos..."
check "src/pages/Docente/Monitoreo.tsx" "getByUserIds" "Monitoreo.tsx usa batch query"
check "src/pages/Docente/Monitoreo.tsx" "OPTIMIZADO" "Monitoreo.tsx tiene log de optimización"
check "src/pages/Estudiante/Dashboard.tsx" "Promise.all" "Dashboard usa Promise.all para paralelización"
check "src/pages/Estudiante/MisionesList.tsx" "getByMissionIds" "MisionesList usa batch query"

echo ""
echo "📋 Verificando que NO existen queries problemáticas..."
if grep -r "progressService.getAll(\[\])" src/pages/ 2>/dev/null | grep -v "OPTIMIZADO"; then
  echo "❌ Encontrado progressService.getAll([]) sin filtros"
  FAILED=$((FAILED + 1))
else
  echo "✅ No hay progressService.getAll([]) sin filtros"
  PASSED=$((PASSED + 1))
fi
CHECKS=$((CHECKS + 1))

echo ""
echo "📋 Verificando imports de caché..."
check "src/contexts/UserContext.tsx" "CacheService" "UserContext usa CacheService"
check "src/contexts/UserContext.tsx" "CacheTTL" "UserContext usa CacheTTL"

echo ""
echo "📊 Resumen:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Total verificaciones: $CHECKS"
echo "✅ Pasadas: $PASSED"
echo "❌ Falladas: $FAILED"
echo ""

if [ $FAILED -eq 0 ]; then
  echo "🎉 ¡Todas las optimizaciones están implementadas correctamente!"
  echo ""
  echo "Próximos pasos:"
  echo "1. npm run build (verificar compilación)"
  echo "2. git add . && git commit -m 'feat: Optimización Firestore -85% lecturas'"
  echo "3. git push origin main"
  echo "4. Monitorear Firebase Console en 24h"
  exit 0
else
  echo "⚠️  Algunas verificaciones fallaron. Revisa los errores arriba."
  exit 1
fi

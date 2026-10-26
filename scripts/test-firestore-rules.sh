#!/bin/bash

# 🔒 Script de Testing de Reglas de Firestore
# Fecha: 2026-02-08
# Propósito: Validar que las nuevas reglas funcionan correctamente

set -e  # Salir si hay errores

# Colores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuración
PROJECT_ID="kairos-bcc81"
BASE_URL="https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents"

# Contadores
TESTS_PASSED=0
TESTS_FAILED=0
TESTS_TOTAL=0

# Función para imprimir headers
print_header() {
    echo -e "\n${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${BLUE}  $1${NC}"
    echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}\n"
}

# Función para tests
run_test() {
    local test_name="$1"
    local expected_result="$2"  # "pass" o "fail"
    local command="$3"
    
    TESTS_TOTAL=$((TESTS_TOTAL + 1))
    echo -e "${YELLOW}Test ${TESTS_TOTAL}:${NC} ${test_name}"
    
    # Ejecutar comando y capturar resultado
    local output
    local exit_code
    
    output=$(eval "$command" 2>&1) || exit_code=$?
    
    # Verificar resultado esperado
    if [ "$expected_result" == "pass" ]; then
        # Esperamos HTTP 200
        if echo "$output" | grep -q '"name":\|HTTP/2 200'; then
            echo -e "${GREEN}✅ PASS:${NC} El test funcionó como se esperaba"
            TESTS_PASSED=$((TESTS_PASSED + 1))
            return 0
        else
            echo -e "${RED}❌ FAIL:${NC} El test debería haber funcionado pero falló"
            echo -e "${RED}Output:${NC} $output"
            TESTS_FAILED=$((TESTS_FAILED + 1))
            return 1
        fi
    else
        # Esperamos HTTP 403 o PERMISSION_DENIED
        if echo "$output" | grep -q 'PERMISSION_DENIED\|403\|Missing or insufficient permissions'; then
            echo -e "${GREEN}✅ PASS:${NC} El test fue bloqueado correctamente"
            TESTS_PASSED=$((TESTS_PASSED + 1))
            return 0
        else
            echo -e "${RED}❌ FAIL:${NC} El test debería haber sido bloqueado pero funcionó"
            echo -e "${RED}Output:${NC} $output"
            TESTS_FAILED=$((TESTS_FAILED + 1))
            return 1
        fi
    fi
}

# Función para verificar tokens
check_tokens() {
    if [ -z "$STUDENT_TOKEN" ]; then
        echo -e "${RED}❌ Error: STUDENT_TOKEN no está configurado${NC}"
        echo "Por favor, configura las variables de entorno necesarias."
        exit 1
    fi
    
    if [ -z "$ADMIN_TOKEN" ]; then
        echo -e "${YELLOW}⚠️  Warning: ADMIN_TOKEN no está configurado${NC}"
        echo "Algunos tests de admin serán omitidos."
    fi
    
    if [ -z "$TEST_USER_ID" ]; then
        echo -e "${RED}❌ Error: TEST_USER_ID no está configurado${NC}"
        echo "Por favor, configura las variables de entorno necesarias."
        exit 1
    fi
}

# Banner
clear
echo -e "${BLUE}"
cat << "EOF"
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🔒  KAIROS - FIRESTORE SECURITY RULES TEST SUITE       ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
EOF
echo -e "${NC}"

echo "Fecha: $(date)"
echo "Proyecto: $PROJECT_ID"
echo ""

# Verificar tokens
check_tokens

# ============================================
# TESTS DE USUARIOS
# ============================================
print_header "📋 TESTS DE COLECCIÓN USERS"

# Test 1: Usuario puede leer su propio documento
run_test "Usuario lee su propio documento" "pass" \
    "curl -s '$BASE_URL/users/$TEST_USER_ID' -H 'Authorization: Bearer $STUDENT_TOKEN'"

# Test 2: Usuario NO puede leer otros usuarios
run_test "Usuario NO puede leer otros usuarios" "fail" \
    "curl -s '$BASE_URL/users?pageSize=10' -H 'Authorization: Bearer $STUDENT_TOKEN'"

# Test 3: Usuario NO puede cambiar su role
run_test "Usuario NO puede cambiar su role a admin" "fail" \
    "curl -s -X PATCH '$BASE_URL/users/$TEST_USER_ID?updateMask.fieldPaths=role' \
     -H 'Authorization: Bearer $STUDENT_TOKEN' \
     -H 'Content-Type: application/json' \
     -d '{\"fields\": {\"role\": {\"stringValue\": \"admin\"}}}'"

# Test 4: Usuario NO puede cambiar is_active
run_test "Usuario NO puede cambiar is_active" "fail" \
    "curl -s -X PATCH '$BASE_URL/users/$TEST_USER_ID?updateMask.fieldPaths=is_active' \
     -H 'Authorization: Bearer $STUDENT_TOKEN' \
     -H 'Content-Type: application/json' \
     -d '{\"fields\": {\"is_active\": {\"booleanValue\": false}}}'"

# Test 5: Usuario NO puede cambiar world_id
run_test "Usuario NO puede cambiar world_id" "fail" \
    "curl -s -X PATCH '$BASE_URL/users/$TEST_USER_ID?updateMask.fieldPaths=world_id' \
     -H 'Authorization: Bearer $STUDENT_TOKEN' \
     -H 'Content-Type: application/json' \
     -d '{\"fields\": {\"world_id\": {\"stringValue\": \"otro_mundo\"}}}'"

# Test 6: Usuario PUEDE cambiar su nombre
run_test "Usuario PUEDE cambiar su nombre" "pass" \
    "curl -s -X PATCH '$BASE_URL/users/$TEST_USER_ID?updateMask.fieldPaths=name' \
     -H 'Authorization: Bearer $STUDENT_TOKEN' \
     -H 'Content-Type: application/json' \
     -d '{\"fields\": {\"name\": {\"stringValue\": \"Test Name Changed\"}}}'"

# ============================================
# TESTS DE PROGRESO
# ============================================
print_header "📊 TESTS DE COLECCIÓN PROGRESS"

# Test 7: Usuario puede leer su propio progreso
if [ ! -z "$TEST_PROGRESS_ID" ]; then
    run_test "Usuario lee su propio progreso" "pass" \
        "curl -s '$BASE_URL/progress/$TEST_PROGRESS_ID' -H 'Authorization: Bearer $STUDENT_TOKEN'"
fi

# Test 8: Usuario NO puede listar todo el progreso
run_test "Usuario NO puede listar todo el progreso" "fail" \
    "curl -s '$BASE_URL/progress?pageSize=50' -H 'Authorization: Bearer $STUDENT_TOKEN'"

# ============================================
# TESTS DE WORLDS
# ============================================
print_header "🌍 TESTS DE COLECCIÓN WORLDS"

# Test 9: Cualquiera puede leer worlds (público para registro)
run_test "Usuario puede leer worlds (público)" "pass" \
    "curl -s '$BASE_URL/worlds?pageSize=5' -H 'Authorization: Bearer $STUDENT_TOKEN'"

# Test 10: Usuario NO puede modificar worlds
if [ ! -z "$TEST_WORLD_ID" ]; then
    run_test "Usuario NO puede modificar worlds" "fail" \
        "curl -s -X PATCH '$BASE_URL/worlds/$TEST_WORLD_ID?updateMask.fieldPaths=name' \
         -H 'Authorization: Bearer $STUDENT_TOKEN' \
         -H 'Content-Type: application/json' \
         -d '{\"fields\": {\"name\": {\"stringValue\": \"Hacked World\"}}}'"
fi

# ============================================
# TESTS DE ENROLLMENTS
# ============================================
print_header "📚 TESTS DE COLECCIÓN ENROLLMENTS"

# Test 11: Usuario NO puede listar todas las inscripciones
run_test "Usuario NO puede listar todas las inscripciones" "fail" \
    "curl -s '$BASE_URL/enrollments?pageSize=50' -H 'Authorization: Bearer $STUDENT_TOKEN'"

# ============================================
# TESTS DE USER_BADGES
# ============================================
print_header "🏆 TESTS DE COLECCIÓN USER_BADGES"

# Test 12: Usuario NO puede otorgarse badges a sí mismo
run_test "Usuario NO puede otorgarse badges" "fail" \
    "curl -s -X POST '$BASE_URL/user_badges' \
     -H 'Authorization: Bearer $STUDENT_TOKEN' \
     -H 'Content-Type: application/json' \
     -d '{\"fields\": {\"user_id\": {\"stringValue\": \"$TEST_USER_ID\"}, \"badge_id\": {\"stringValue\": \"test_badge\"}, \"earned_at\": {\"timestampValue\": \"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"}}}'"

# ============================================
# TESTS DE ADMIN (si hay token)
# ============================================
if [ ! -z "$ADMIN_TOKEN" ]; then
    print_header "👑 TESTS DE ADMIN"
    
    # Test 13: Admin puede leer todos los usuarios
    run_test "Admin PUEDE leer todos los usuarios" "pass" \
        "curl -s '$BASE_URL/users?pageSize=5' -H 'Authorization: Bearer $ADMIN_TOKEN'"
    
    # Test 14: Admin puede modificar worlds
    if [ ! -z "$TEST_WORLD_ID" ]; then
        run_test "Admin PUEDE modificar worlds" "pass" \
            "curl -s -X PATCH '$BASE_URL/worlds/$TEST_WORLD_ID?updateMask.fieldPaths=description' \
             -H 'Authorization: Bearer $ADMIN_TOKEN' \
             -H 'Content-Type: application/json' \
             -d '{\"fields\": {\"description\": {\"stringValue\": \"Test description by admin\"}}}'"
    fi
fi

# ============================================
# RESUMEN DE RESULTADOS
# ============================================
print_header "📊 RESUMEN DE TESTS"

echo "Tests ejecutados: $TESTS_TOTAL"
echo -e "${GREEN}Tests exitosos: $TESTS_PASSED${NC}"
echo -e "${RED}Tests fallidos: $TESTS_FAILED${NC}"
echo ""

if [ $TESTS_FAILED -eq 0 ]; then
    echo -e "${GREEN}╔═══════════════════════════════════════════════════════════╗${NC}"
    echo -e "${GREEN}║                                                           ║${NC}"
    echo -e "${GREEN}║   ✅  TODOS LOS TESTS PASARON EXITOSAMENTE               ║${NC}"
    echo -e "${GREEN}║                                                           ║${NC}"
    echo -e "${GREEN}║   Las reglas de seguridad están funcionando              ║${NC}"
    echo -e "${GREEN}║   correctamente. Es seguro desplegar.                    ║${NC}"
    echo -e "${GREEN}║                                                           ║${NC}"
    echo -e "${GREEN}╚═══════════════════════════════════════════════════════════╝${NC}"
    echo ""
    exit 0
else
    echo -e "${RED}╔═══════════════════════════════════════════════════════════╗${NC}"
    echo -e "${RED}║                                                           ║${NC}"
    echo -e "${RED}║   ❌  ALGUNOS TESTS FALLARON                             ║${NC}"
    echo -e "${RED}║                                                           ║${NC}"
    echo -e "${RED}║   NO es seguro desplegar. Revisa los errores y           ║${NC}"
    echo -e "${RED}║   corrige las reglas antes de continuar.                 ║${NC}"
    echo -e "${RED}║                                                           ║${NC}"
    echo -e "${RED}╚═══════════════════════════════════════════════════════════╝${NC}"
    echo ""
    exit 1
fi

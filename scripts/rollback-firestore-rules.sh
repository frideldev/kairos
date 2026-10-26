#!/bin/bash

# 🔄 Script de Rollback Automático - Firestore Rules
# Fecha: 2026-02-08
# Propósito: Restaurar reglas de Firestore al estado anterior en caso de problemas

set -e

# Colores
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

PROJECT_ID="kairos-bcc81"

# Banner
clear
echo -e "${RED}"
cat << "EOF"
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🔄  KAIROS - FIRESTORE RULES ROLLBACK                  ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
EOF
echo -e "${NC}"

echo "Fecha: $(date)"
echo "Proyecto: $PROJECT_ID"
echo ""

# Verificar que estamos en el directorio correcto
if [ ! -f "firestore.rules" ]; then
    echo -e "${RED}❌ Error: No se encontró firestore.rules${NC}"
    echo "Asegúrate de ejecutar este script desde el directorio raíz del proyecto"
    exit 1
fi

# Verificar que hay backups disponibles
if [ ! -d "backups/firestore-rules" ]; then
    echo -e "${RED}❌ Error: No se encontró el directorio de backups${NC}"
    echo "No hay backups disponibles para restaurar"
    exit 1
fi

# Listar backups disponibles
echo -e "${BLUE}📁 Backups disponibles:${NC}"
echo ""
ls -lht backups/firestore-rules/firestore.rules.BACKUP_* 2>/dev/null | head -10
echo ""

# Encontrar el backup más reciente
LATEST_BACKUP=$(ls -t backups/firestore-rules/firestore.rules.BACKUP_* 2>/dev/null | head -1)

if [ -z "$LATEST_BACKUP" ]; then
    echo -e "${RED}❌ Error: No se encontraron backups${NC}"
    exit 1
fi

echo -e "${YELLOW}Backup más reciente:${NC} $LATEST_BACKUP"
echo -e "${YELLOW}Fecha del backup:${NC} $(stat -c %y "$LATEST_BACKUP" 2>/dev/null || stat -f %Sm "$LATEST_BACKUP")"
echo ""

# Confirmación
echo -e "${RED}⚠️  ⚠️  ⚠️  ADVERTENCIA ⚠️  ⚠️  ⚠️${NC}"
echo ""
echo "Estás a punto de hacer ROLLBACK de las reglas de Firestore."
echo "Esto restaurará las reglas al estado anterior."
echo ""
echo -e "${YELLOW}Esto significa:${NC}"
echo "   1. Las vulnerabilidades de seguridad volverán (temporalmente)"
echo "   2. Los usuarios podrán realizar ataques nuevamente"
echo "   3. Se requerirá investigar y corregir el problema"
echo ""
read -p "¿Estás seguro de que quieres hacer rollback? (escribe 'SI'): " CONFIRM

if [ "$CONFIRM" != "SI" ]; then
    echo -e "${GREEN}✅ Rollback cancelado${NC}"
    exit 0
fi

echo ""
echo -e "${BLUE}🔄 Iniciando proceso de rollback...${NC}"
echo ""

# Paso 1: Backup de las reglas actuales (por si acaso)
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
echo "📸 Guardando estado actual antes del rollback..."
cp firestore.rules "backups/firestore-rules/firestore.rules.BEFORE_ROLLBACK_${TIMESTAMP}"
echo "✅ Estado actual guardado"

# Paso 2: Restaurar desde backup
echo "🔄 Restaurando reglas desde backup..."
cp "$LATEST_BACKUP" firestore.rules
echo "✅ Reglas restauradas localmente"

# Paso 3: Validar sintaxis
echo "🔍 Validando sintaxis de las reglas restauradas..."
firebase firestore:rules:validate --project $PROJECT_ID

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ Error: Las reglas restauradas tienen errores de sintaxis${NC}"
    echo "🔄 Restaurando estado anterior al rollback..."
    cp "backups/firestore-rules/firestore.rules.BEFORE_ROLLBACK_${TIMESTAMP}" firestore.rules
    exit 1
fi

echo "✅ Sintaxis válida"

# Paso 4: Desplegar reglas restauradas
echo ""
echo "🚀 Desplegando reglas restauradas a producción..."
echo ""

firebase deploy --only firestore:rules --project $PROJECT_ID

if [ $? -eq 0 ]; then
    echo ""
    echo -e "${GREEN}✅ ROLLBACK EXITOSO${NC}"
    echo ""
    echo "Las reglas fueron restauradas al estado anterior"
    echo "Hora de rollback: $(date)"
    
    # Guardar información del rollback
    cat >> "backups/deployment_info_${TIMESTAMP}.txt" << EOF

ROLLBACK REALIZADO
==================
Fecha: $(date)
Usuario: $(whoami)
Backup restaurado: $LATEST_BACKUP
Razón: [Por favor documenta la razón del rollback]

ESTADO:
- Reglas restauradas al estado anterior
- ⚠️  VULNERABILIDADES DE SEGURIDAD ESTÁN ACTIVAS NUEVAMENTE
- Se requiere investigación y corrección

PRÓXIMOS PASOS:
1. Investigar causa del problema
2. Corregir reglas
3. Re-testear exhaustivamente
4. Intentar nuevo deployment
EOF
    
    echo ""
    echo -e "${YELLOW}⚠️  IMPORTANTE:${NC}"
    echo "   Las vulnerabilidades de seguridad están ACTIVAS nuevamente."
    echo "   Debes:"
    echo "   1. Investigar qué causó el problema"
    echo "   2. Corregir las reglas"
    echo "   3. Re-testear antes de volver a desplegar"
    echo ""
    echo "📝 Información del rollback guardada en:"
    echo "   backups/deployment_info_${TIMESTAMP}.txt"
    echo ""
    
else
    echo ""
    echo -e "${RED}❌ ERROR EN ROLLBACK${NC}"
    echo ""
    echo "El rollback falló. Estado inconsistente."
    echo "Por favor, contacta al equipo de desarrollo inmediatamente."
    exit 1
fi

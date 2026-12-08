#!/bin/bash

# Script para verificar y desplegar reglas de seguridad de Firestore
# Uso: ./deploy-firestore-rules.sh

set -e  # Salir en caso de error

echo "🔐 Kairos - Despliegue de Reglas de Seguridad de Firestore"
echo "=========================================================="
echo ""

# Regenerar firestore.rules (compacto) desde firestore.rules.src
node scripts/build-firestore-rules.mjs

# Verificar que existe el archivo de reglas
if [ ! -f "firestore.rules" ]; then
    echo "❌ Error: No se encuentra el archivo firestore.rules"
    echo "   Asegúrate de estar en el directorio raíz del proyecto"
    exit 1
fi

echo "✅ Archivo firestore.rules encontrado"
echo ""

# Verificar que Firebase CLI está instalado
if ! command -v firebase &> /dev/null; then
    echo "❌ Firebase CLI no está instalado"
    echo ""
    echo "Instálalo con:"
    echo "  npm install -g firebase-tools"
    echo ""
    exit 1
fi

echo "✅ Firebase CLI está instalado"
echo ""

# Verificar que el usuario está autenticado
echo "🔍 Verificando autenticación de Firebase..."
if ! firebase projects:list &> /dev/null; then
    echo "❌ No estás autenticado en Firebase"
    echo ""
    echo "Inicia sesión con:"
    echo "  firebase login"
    echo ""
    exit 1
fi

echo "✅ Usuario autenticado"
echo ""

# Mostrar proyecto actual
PROJECT_ID=$(firebase use | grep -oP '\(currently using \K[^\)]+' || echo "No configurado")
echo "📋 Proyecto actual: $PROJECT_ID"
echo ""

# Confirmar despliegue
read -p "¿Deseas desplegar las reglas a PRODUCCIÓN? (s/N): " -n 1 -r
echo ""

if [[ ! $REPLY =~ ^[Ss]$ ]]; then
    echo "❌ Despliegue cancelado"
    exit 0
fi

echo ""
echo "🚀 Desplegando reglas de seguridad..."
echo ""

# Desplegar reglas
if firebase deploy --only firestore:rules; then
    echo ""
    echo "✅ ¡Reglas desplegadas exitosamente!"
    echo ""
    echo "📝 Próximos pasos:"
    echo "   1. Verifica las reglas en: https://console.firebase.google.com/project/$PROJECT_ID/firestore/rules"
    echo "   2. Prueba con el simulador de reglas"
    echo "   3. Verifica que la aplicación funciona correctamente"
    echo ""
    echo "⚠️  Recuerda: Las reglas afectan INMEDIATAMENTE a todos los usuarios"
    echo ""
else
    echo ""
    echo "❌ Error al desplegar las reglas"
    echo "   Revisa los mensajes de error arriba"
    echo ""
    exit 1
fi

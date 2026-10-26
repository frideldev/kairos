#!/bin/bash

# Script para desplegar los índices de Firestore necesarios para el sistema de aprobación de XP

echo "🔥 Desplegando índices de Firestore..."
echo ""
echo "Este comando desplegará los índices necesarios para:"
echo "  - Consultas de aprobaciones pendientes"
echo "  - Filtrado por misión y estado de aprobación"
echo ""

# Desplegar solo los índices
firebase deploy --only firestore:indexes

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Índices desplegados exitosamente"
    echo ""
    echo "📝 Los índices pueden tardar unos minutos en construirse."
    echo "   Puedes verificar el progreso en la consola de Firebase:"
    echo "   https://console.firebase.google.com/project/_/firestore/indexes"
    echo ""
else
    echo ""
    echo "❌ Error al desplegar los índices"
    echo "   Verifica que:"
    echo "   1. Estés autenticado en Firebase CLI (firebase login)"
    echo "   2. El proyecto esté configurado (firebase use <project-id>)"
    echo "   3. El archivo firestore.indexes.json sea válido"
    echo ""
fi

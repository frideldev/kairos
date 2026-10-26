#!/usr/bin/env tsx

/**
 * Script para verificar mundos en Firebase
 */

import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';

// Firebase Config
const firebaseConfig = {
  apiKey: "AIzaSyAWu4Zs-OHMJng_Pt1qfYMYfRNGKjaEIok",
  authDomain: "kairos-bcc81.firebaseapp.com",
  projectId: "kairos-bcc81",
  storageBucket: "kairos-bcc81.firebasestorage.app",
  messagingSenderId: "821597114478",
  appId: "1:821597114478:web:a84ff221ef392ebfffd67f"
};

async function debugWorlds() {
  console.log('🚀 Iniciando debug de mundos...\n');

  try {
    // Inicializar Firebase
    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app);

    console.log('📊 Obteniendo todos los documentos de la colección "worlds"...\n');

    // Obtener todos los mundos
    const worldsRef = collection(db, 'worlds');
    const querySnapshot = await getDocs(worldsRef);

    console.log(`📈 Total de documentos en "worlds": ${querySnapshot.size}\n`);

    if (querySnapshot.empty) {
      console.log('⚠️  La colección "worlds" está vacía. No hay mundos creados.\n');
      console.log('💡 Sugerencia: Crea mundos desde el panel de administración.\n');
    } else {
      console.log('📋 Mundos encontrados:\n');
      console.log('─'.repeat(80));
      
      querySnapshot.docs.forEach((doc, index) => {
        const data = doc.data();
        console.log(`\n${index + 1}. ID: ${doc.id}`);
        console.log(`   Nombre: ${data.name || 'Sin nombre'}`);
        console.log(`   Descripción: ${data.description || 'Sin descripción'}`);
        console.log(`   Activo: ${data.is_active ? '✅' : '❌'}`);
        console.log(`   Creado: ${data.created_at ? new Date(data.created_at.seconds * 1000).toLocaleString() : 'N/A'}`);
      });
      
      console.log('\n' + '─'.repeat(80));
      
      // Contar mundos activos e inactivos
      const activeWorlds = querySnapshot.docs.filter(doc => doc.data().is_active === true);
      const inactiveWorlds = querySnapshot.docs.filter(doc => doc.data().is_active !== true);
      
      console.log(`\n📊 Estadísticas:`);
      console.log(`   • Mundos activos: ${activeWorlds.length}`);
      console.log(`   • Mundos inactivos: ${inactiveWorlds.length}`);
      console.log(`   • Total: ${querySnapshot.size}\n`);
    }

  } catch (error) {
    console.error('\n❌ Error al obtener mundos:');
    if (error instanceof Error) {
      console.error('Mensaje:', error.message);
    }
    console.error('\nDetalles completos:', error);
    process.exit(1);
  }
}

// Ejecutar función
debugWorlds();

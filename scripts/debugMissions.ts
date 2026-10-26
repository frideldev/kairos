#!/usr/bin/env tsx

/**
 * Script para verificar misiones en Firebase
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

async function debugMissions() {
  console.log('🚀 Iniciando debug de misiones...\n');

  try {
    // Inicializar Firebase
    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app);

    console.log('📊 Obteniendo todos los documentos de la colección "missions"...\n');

    // Obtener todas las misiones
    const missionsRef = collection(db, 'missions');
    const querySnapshot = await getDocs(missionsRef);

    console.log(`📈 Total de documentos en "missions": ${querySnapshot.size}\n`);

    if (querySnapshot.empty) {
      console.log('⚠️  La colección "missions" está vacía. No hay misiones creadas.\n');
      console.log('💡 Sugerencia: Crea misiones desde el panel de docentes.\n');
    } else {
      console.log('📋 Misiones encontradas:\n');
      console.log('─'.repeat(80));
      
      querySnapshot.docs.forEach((doc, index) => {
        const data = doc.data();
        console.log(`\n${index + 1}. ID: ${doc.id}`);
        console.log(`   Título: ${data.title || 'Sin título'}`);
        console.log(`   Curso ID: ${data.course_id || 'Sin curso'}`);
        console.log(`   Activo: ${data.is_active ? '✅' : '❌'}`);
        console.log(`   Secreta: ${data.is_secret ? '🔒' : '👁️'}`);
        console.log(`   Inicio: ${data.start_time ? new Date(data.start_time.seconds * 1000).toLocaleString() : 'N/A'}`);
        console.log(`   Fin: ${data.end_time ? new Date(data.end_time.seconds * 1000).toLocaleString() : 'N/A'}`);
      });
      
      console.log('\n' + '─'.repeat(80));
      
      // Estadísticas
      const activeMissions = querySnapshot.docs.filter(doc => doc.data().is_active === true);
      const secretMissions = querySnapshot.docs.filter(doc => doc.data().is_secret === true);
      const now = new Date();
      const futureMissions = querySnapshot.docs.filter(doc => {
        const endTime = doc.data().end_time;
        return endTime && new Date(endTime.seconds * 1000) > now;
      });
      
      console.log(`\n📊 Estadísticas:`);
      console.log(`   • Misiones activas: ${activeMissions.length}`);
      console.log(`   • Misiones secretas: ${secretMissions.length}`);
      console.log(`   • Misiones vigentes: ${futureMissions.length}`);
      console.log(`   • Total: ${querySnapshot.size}\n`);
    }

    // También verificar cursos
    console.log('\n📚 Verificando cursos relacionados...\n');
    const coursesRef = collection(db, 'courses');
    const coursesSnapshot = await getDocs(coursesRef);
    console.log(`📈 Total de cursos: ${coursesSnapshot.size}\n`);

  } catch (error) {
    console.error('\n❌ Error al obtener misiones:');
    if (error instanceof Error) {
      console.error('Mensaje:', error.message);
    }
    console.error('\nDetalles completos:', error);
    process.exit(1);
  }
}

// Ejecutar función
debugMissions();

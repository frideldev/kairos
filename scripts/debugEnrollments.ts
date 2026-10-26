#!/usr/bin/env tsx

/**
 * Script para verificar inscripciones (enrollments) en Firebase
 */

import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore';

// Firebase Config
const firebaseConfig = {
  apiKey: "AIzaSyAWu4Zs-OHMJng_Pt1qfYMYfRNGKjaEIok",
  authDomain: "kairos-bcc81.firebaseapp.com",
  projectId: "kairos-bcc81",
  storageBucket: "kairos-bcc81.firebasestorage.app",
  messagingSenderId: "821597114478",
  appId: "1:821597114478:web:a84ff221ef392ebfffd67f"
};

async function debugEnrollments() {
  console.log('🚀 Iniciando debug de inscripciones...\n');

  try {
    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app);

    // 1. Verificar colección de inscripciones
    console.log('📊 Verificando colección "enrollments"...\n');
    const enrollmentsRef = collection(db, 'enrollments');
    const enrollmentsSnapshot = await getDocs(enrollmentsRef);

    console.log(`📈 Total de documentos en "enrollments": ${enrollmentsSnapshot.size}\n`);

    if (enrollmentsSnapshot.empty) {
      console.log('⚠️  La colección "enrollments" está vacía.');
      console.log('💡 Esto significa que NO HAY estudiantes inscritos en ningún curso.\n');
    } else {
      console.log('📋 Inscripciones encontradas:\n');
      console.log('─'.repeat(80));
      
      enrollmentsSnapshot.docs.forEach((doc, index) => {
        const data = doc.data();
        console.log(`\n${index + 1}. ID: ${doc.id}`);
        console.log(`   Usuario ID: ${data.user_id || 'N/A'}`);
        console.log(`   Curso ID: ${data.course_id || 'N/A'}`);
        console.log(`   Activo: ${data.is_active ? '✅' : '❌'}`);
        console.log(`   Fecha: ${data.enrolled_at ? new Date(data.enrolled_at.seconds * 1000).toLocaleString() : 'N/A'}`);
      });
      
      console.log('\n' + '─'.repeat(80));
    }

    // 2. Verificar usuarios tipo estudiante
    console.log('\n\n👥 Verificando usuarios tipo "estudiante"...\n');
    const usersRef = collection(db, 'users');
    const studentsQuery = query(usersRef, where('role', '==', 'estudiante'));
    const studentsSnapshot = await getDocs(studentsQuery);

    console.log(`📈 Total de estudiantes: ${studentsSnapshot.size}\n`);

    if (studentsSnapshot.size > 0) {
      console.log('📋 Lista de estudiantes:\n');
      console.log('─'.repeat(80));
      
      studentsSnapshot.docs.forEach((doc, index) => {
        const data = doc.data();
        console.log(`\n${index + 1}. ID: ${doc.id}`);
        console.log(`   Nombre: ${data.name || 'N/A'}`);
        console.log(`   Email: ${data.email || 'N/A'}`);
        console.log(`   World ID: ${data.world_id || 'N/A'}`);
        console.log(`   Activo: ${data.is_active ? '✅' : '❌'}`);
        console.log(`   XP Total: ${data.xp_total || 0}`);
      });
      
      console.log('\n' + '─'.repeat(80));
    }

    // 3. Verificar cursos
    console.log('\n\n📚 Verificando cursos...\n');
    const coursesRef = collection(db, 'courses');
    const coursesSnapshot = await getDocs(coursesRef);

    console.log(`📈 Total de cursos: ${coursesSnapshot.size}\n`);

    if (coursesSnapshot.size > 0) {
      console.log('📋 Lista de cursos:\n');
      console.log('─'.repeat(80));
      
      for (const courseDoc of coursesSnapshot.docs) {
        const data = courseDoc.data();
        console.log(`\n• Curso: ${data.name || 'N/A'}`);
        console.log(`  ID: ${courseDoc.id}`);
        console.log(`  Docente ID: ${data.docente_id || 'N/A'}`);
        console.log(`  World ID: ${data.world_id || 'N/A'}`);
        console.log(`  Activo: ${data.is_active ? '✅' : '❌'}`);
        
        // Contar inscripciones para este curso
        const courseEnrollments = enrollmentsSnapshot.docs.filter(
          e => e.data().course_id === courseDoc.id && e.data().is_active
        );
        console.log(`  Estudiantes inscritos: ${courseEnrollments.length}`);
        
        if (courseEnrollments.length > 0) {
          console.log(`  └─ IDs de estudiantes inscritos: ${courseEnrollments.map(e => e.data().user_id).join(', ')}`);
        }
      }
      
      console.log('\n' + '─'.repeat(80));
    }

    // 4. Análisis de relaciones
    console.log('\n\n🔍 ANÁLISIS DE RELACIONES:\n');
    console.log('─'.repeat(80));
    
    if (enrollmentsSnapshot.size === 0 && studentsSnapshot.size > 0) {
      console.log('\n⚠️  PROBLEMA DETECTADO:');
      console.log(`   Hay ${studentsSnapshot.size} estudiante(s) registrado(s)`);
      console.log('   pero NO hay ninguna inscripción en la colección "enrollments"');
      console.log('\n💡 SOLUCIÓN:');
      console.log('   Los estudiantes deben inscribirse en cursos desde la interfaz');
      console.log('   o el docente debe agregarlos desde "Gestionar Estudiantes"');
    } else if (enrollmentsSnapshot.size > 0) {
      // Verificar integridad de datos
      let erroresEncontrados = 0;
      
      for (const enrollDoc of enrollmentsSnapshot.docs) {
        const enrollment = enrollDoc.data();
        
        // Verificar que el usuario existe
        const userExists = studentsSnapshot.docs.some(u => u.id === enrollment.user_id);
        if (!userExists) {
          console.log(`\n❌ Error: Inscripción ${enrollDoc.id} referencia usuario inexistente: ${enrollment.user_id}`);
          erroresEncontrados++;
        }
        
        // Verificar que el curso existe
        const courseExists = coursesSnapshot.docs.some(c => c.id === enrollment.course_id);
        if (!courseExists) {
          console.log(`\n❌ Error: Inscripción ${enrollDoc.id} referencia curso inexistente: ${enrollment.course_id}`);
          erroresEncontrados++;
        }
      }
      
      if (erroresEncontrados === 0) {
        console.log('\n✅ Todas las inscripciones tienen referencias válidas');
      } else {
        console.log(`\n⚠️  Se encontraron ${erroresEncontrados} error(es) de integridad`);
      }
    }

    console.log('\n' + '─'.repeat(80));
    console.log('\n✨ Debug completado\n');

  } catch (error) {
    console.error('\n❌ Error al ejecutar debug:');
    if (error instanceof Error) {
      console.error('Mensaje:', error.message);
    }
    console.error('\nDetalles completos:', error);
    process.exit(1);
  }
}

debugEnrollments();

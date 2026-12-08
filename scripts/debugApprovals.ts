import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '../src/config/firebase';

interface DebugMission {
  id: string;
  title?: unknown;
  requires_approval?: unknown;
  is_active?: unknown;
}

interface DebugProgress {
  id: string;
  user_id?: unknown;
  task_id?: unknown;
  status?: unknown;
  approval_status?: unknown;
}

/**
 * Script de depuración para verificar el estado de las misiones y aprobaciones
 * 
 * Uso en la consola del navegador:
 * 
 * import { debugApprovals } from './scripts/debugApprovals';
 * await debugApprovals('COURSE_ID_AQUI');
 */

export async function debugApprovals(courseId: string) {
  console.group('🔍 DEBUG: Sistema de Aprobaciones');
  
  try {
    // 1. Verificar misiones del curso
    console.log('\n📋 Paso 1: Verificando misiones del curso', courseId);
    const missionsRef = collection(db, 'missions');
    const missionsQuery = query(missionsRef, where('course_id', '==', courseId));
    const missionsSnapshot = await getDocs(missionsQuery);
    
    console.log(`  ✅ Total de misiones: ${missionsSnapshot.size}`);
    
    const missions: DebugMission[] = [];
    missionsSnapshot.forEach(doc => {
      const data = doc.data();
      missions.push({ ...data, id: doc.id });
      console.log(`  📄 Misión: "${data.title}"`);
      console.log(`     - ID: ${doc.id}`);
      console.log(`     - requires_approval: ${data.requires_approval ?? 'NO DEFINIDO'}`);
      console.log(`     - is_active: ${data.is_active}`);
    });
    
    const missionsWithApproval = missions.filter(m => m.requires_approval === true);
    console.log(`\n  ⚙️ Misiones con requires_approval=true: ${missionsWithApproval.length}`);
    
    if (missionsWithApproval.length === 0) {
      console.warn('  ⚠️ PROBLEMA: No hay misiones con requires_approval=true');
      console.warn('  💡 SOLUCIÓN: Al crear/editar una misión, marca la casilla "Requiere aprobación del docente"');
    }
    
    // 2. Verificar tareas completadas por misión
    console.log('\n📊 Paso 2: Verificando tareas y progreso');
    
    for (const mission of missionsWithApproval) {
      console.group(`  📌 Misión: "${mission.title}" (${mission.id})`);
      
      // Obtener tareas de la misión
      const tasksRef = collection(db, 'tasks');
      const tasksQuery = query(tasksRef, where('mission_id', '==', mission.id));
      const tasksSnapshot = await getDocs(tasksQuery);
      
      console.log(`    Tareas en esta misión: ${tasksSnapshot.size}`);
      
      // Obtener progreso
      const progressRef = collection(db, 'progress');
      const progressQuery = query(progressRef, where('mission_id', '==', mission.id));
      const progressSnapshot = await getDocs(progressQuery);
      
      console.log(`    Registros de progreso: ${progressSnapshot.size}`);
      
      const progressList: DebugProgress[] = [];
      progressSnapshot.forEach(doc => {
        const data = doc.data();
        progressList.push({ ...data, id: doc.id });
      });
      
      // Filtrar por estado
      const completed = progressList.filter(p => p.status === 'completed');
      const pendingApproval = progressList.filter(p => p.approval_status === 'pending_approval');
      const approved = progressList.filter(p => p.approval_status === 'approved');
      const rejected = progressList.filter(p => p.approval_status === 'rejected');
      
      console.log(`    📈 Estados de progreso:`);
      console.log(`       - Completadas: ${completed.length}`);
      console.log(`       - Pendiente de aprobación: ${pendingApproval.length}`);
      console.log(`       - Aprobadas: ${approved.length}`);
      console.log(`       - Rechazadas: ${rejected.length}`);
      
      if (pendingApproval.length > 0) {
        console.log(`    ✅ HAY ${pendingApproval.length} TAREAS PENDIENTES DE APROBACIÓN`);
        pendingApproval.forEach(p => {
          console.log(`       - Usuario: ${p.user_id}, Tarea: ${p.task_id}`);
        });
      } else if (completed.length > 0) {
        console.warn(`    ⚠️ Hay tareas completadas pero sin approval_status`);
        console.log(`    💡 Esto puede pasar si las tareas se completaron antes de implementar el sistema de aprobación`);
      }
      
      console.groupEnd();
    }
    
    // 3. Resumen
    console.log('\n📊 RESUMEN:');
    console.log(`  - Total de misiones: ${missions.length}`);
    console.log(`  - Misiones con aprobación requerida: ${missionsWithApproval.length}`);
    
    console.log('\n💡 Pasos siguientes:');
    console.log('  1. Asegúrate de crear misiones con "Requiere aprobación del docente" marcado');
    console.log('  2. Los estudiantes deben completar tareas de esas misiones');
    console.log('  3. Las tareas aparecerán en el Dashboard del docente para aprobar');
    
  } catch (error) {
    console.error('❌ Error en debug:', error);
  }
  
  console.groupEnd();
}

// También exportar una versión que se puede copiar y pegar en la consola
export const debugApprovalsScript = `
// Ejecuta este código en la consola del navegador (F12)
async function debugApprovals(courseId) {
  const { collection, getDocs, query, where } = await import('firebase/firestore');
  const { db } = await import('./config/firebase');
  
  console.group('🔍 DEBUG: Sistema de Aprobaciones');
  
  const missionsRef = collection(db, 'missions');
  const missionsQuery = query(missionsRef, where('course_id', '==', courseId));
  const missionsSnapshot = await getDocs(missionsQuery);
  
  console.log('Total de misiones:', missionsSnapshot.size);
  
  missionsSnapshot.forEach(doc => {
    const data = doc.data();
    console.log('Misión:', data.title, 'requires_approval:', data.requires_approval);
  });
  
  console.groupEnd();
}

// Usa tu ID de curso
debugApprovals('TU_COURSE_ID_AQUI');
`;

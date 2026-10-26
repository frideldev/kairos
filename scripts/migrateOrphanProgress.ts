/**
 * Script para migrar progreso huérfano después de actualizar misiones
 * 
 * Cuando se actualizó una misión ANTES del fix, las tareas fueron eliminadas
 * y recreadas con nuevos IDs. Este script busca el progreso huérfano y lo
 * migra a las tareas nuevas basándose en el orden (order) de las tareas.
 * 
 * REQUISITO: Debes tener un archivo de credenciales de servicio de Firebase
 * 
 * USO:
 * GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccount.json npx tsx scripts/migrateOrphanProgress.ts <mission_id>
 * 
 * O simplemente:
 * npx tsx scripts/migrateOrphanProgress.ts <mission_id>
 * (Si ya configuraste GOOGLE_APPLICATION_CREDENTIALS en tu sistema)
 */

import admin from 'firebase-admin';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

// Obtener __dirname en ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Cargar variables de entorno
dotenv.config({ path: resolve(__dirname, '../.env') });

// Inicializar Firebase Admin
if (!admin.apps.length) {
  admin.initializeApp({
    projectId: process.env.VITE_FIREBASE_PROJECT_ID
  });
}

const db = admin.firestore();

console.log('🔧 Configuración Firebase Admin:');
console.log('   Project ID:', process.env.VITE_FIREBASE_PROJECT_ID);

interface Task {
  id: string;
  mission_id: string;
  title: string;
  order: number;
  [key: string]: any;
}

interface Progress {
  id: string;
  task_id: string;
  user_id: string;
  mission_id: string;
  status: string;
  approval_status?: string;
  [key: string]: any;
}

async function migrateOrphanProgress(missionId: string) {
  console.log('🔍 Buscando progreso huérfano para la misión:', missionId);
  
  try {
    // 1. Obtener todas las tareas actuales de la misión
    const tasksSnapshot = await db.collection('tasks')
      .where('mission_id', '==', missionId)
      .get();
    
    const currentTasks: Task[] = tasksSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as Task));
    
    console.log(`✅ Tareas actuales encontradas: ${currentTasks.length}`);
    currentTasks.forEach(t => console.log(`   - [${t.order}] ${t.title} (ID: ${t.id})`));
    
    // Crear mapa de tareas por orden
    const tasksByOrder = new Map<number, Task>();
    currentTasks.forEach(task => {
      tasksByOrder.set(task.order, task);
    });
    
    // 2. Obtener todos los registros de progreso de esta misión
    const progressSnapshot = await db.collection('progress')
      .where('mission_id', '==', missionId)
      .get();
    
    const allProgress: Progress[] = progressSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as Progress));
    
    console.log(`\n📊 Registros de progreso encontrados: ${allProgress.length}`);
    
    // 3. Identificar progreso huérfano (task_id que ya no existe)
    const currentTaskIds = new Set(currentTasks.map(t => t.id));
    const orphanProgress = allProgress.filter(p => !currentTaskIds.has(p.task_id));
    
    console.log(`\n⚠️  Progreso huérfano encontrado: ${orphanProgress.length}`);
    
    if (orphanProgress.length === 0) {
      console.log('✅ No hay progreso huérfano para migrar.');
      return;
    }
    
    // 4. Para cada progreso huérfano, intentar encontrar la tarea correspondiente
    let migratedCount = 0;
    let skippedCount = 0;
    
    for (const progress of orphanProgress) {
      try {
        // Intentar obtener la tarea vieja para conocer su orden
        const oldTaskDoc = await db.collection('tasks').doc(progress.task_id).get();
        
        if (!oldTaskDoc.exists) {
          // La tarea vieja ya no existe, buscar por orden en la misión
          console.log(`\n🔄 Migrando progreso huérfano:`);
          console.log(`   User: ${progress.user_id}`);
          console.log(`   Task ID antiguo: ${progress.task_id}`);
          console.log(`   Status: ${progress.status} / ${progress.approval_status}`);
          
          // Buscar la primera tarea que no tenga progreso para este usuario
          let targetTask: Task | undefined;
          
          for (const [order, task] of Array.from(tasksByOrder.entries()).sort((a, b) => a[0] - b[0])) {
            const hasProgress = allProgress.some(
              p => p.user_id === progress.user_id && p.task_id === task.id
            );
            if (!hasProgress) {
              targetTask = task;
              break;
            }
          }
          
          if (targetTask) {
            // Actualizar el progress para que apunte a la nueva tarea
            await db.collection('progress').doc(progress.id).update({
              task_id: targetTask.id
            });
            
            console.log(`   ✅ Migrado a tarea: [${targetTask.order}] ${targetTask.title} (${targetTask.id})`);
            migratedCount++;
          } else {
            console.log(`   ⚠️  No se pudo encontrar tarea destino (usuario ya tiene progreso en todas)`);
            skippedCount++;
          }
        } else {
          // La tarea vieja aún existe (caso raro)
          const oldTask = oldTaskDoc.data() as Task;
          console.log(`   ℹ️  La tarea ${progress.task_id} aún existe (orden ${oldTask.order}), no se migra`);
          skippedCount++;
        }
      } catch (error) {
        console.error(`   ❌ Error migrando progreso ${progress.id}:`, error);
        skippedCount++;
      }
    }
    
    console.log('\n' + '='.repeat(60));
    console.log('📈 RESUMEN DE MIGRACIÓN:');
    console.log(`   Total progreso huérfano: ${orphanProgress.length}`);
    console.log(`   ✅ Migrados exitosamente: ${migratedCount}`);
    console.log(`   ⚠️  Omitidos: ${skippedCount}`);
    console.log('='.repeat(60));
    
  } catch (error) {
    console.error('❌ Error en la migración:', error);
    throw error;
  }
}

// Ejecutar el script
const missionId = process.argv[2];

if (!missionId) {
  console.error('❌ Error: Debes proporcionar el ID de la misión');
  console.log('\nUso: npx tsx scripts/migrateOrphanProgress.ts <mission_id>');
  console.log('\nEjemplo: npx tsx scripts/migrateOrphanProgress.ts abc123xyz');
  process.exit(1);
}

migrateOrphanProgress(missionId)
  .then(() => {
    console.log('\n✅ Migración completada');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Error fatal:', error);
    process.exit(1);
  });

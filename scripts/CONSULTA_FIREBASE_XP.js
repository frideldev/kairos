// ================================================================
// CONSULTA PARA CONSOLA DE FIREBASE - ANÁLISIS DE XP
// ================================================================
// Ejecutar en: Firebase Console > Firestore > Reglas > Pruebas
// O en la consola del navegador en Firebase Console
// ================================================================

const userId = 'DyNWaRkThJQORKEMOdBWuBb7RoX2';

// 1. Obtener perfil del usuario
db.collection('users').doc(userId).get()
  .then(doc => {
    if (doc.exists) {
      console.log('═══════════════════════════════════════');
      console.log('👤 PERFIL DEL USUARIO');
      console.log('═══════════════════════════════════════');
      const data = doc.data();
      console.log('Nombre:', data.name);
      console.log('Email:', data.email);
      console.log('XP Total:', data.xp_total);
      console.log('Role:', data.role);
      console.log('World ID:', data.world_id);
      console.log('');
    } else {
      console.log('❌ Usuario no encontrado');
    }
  });

// 2. Obtener todos los registros de progress
db.collection('progress')
  .where('user_id', '==', userId)
  .get()
  .then(snapshot => {
    console.log('═══════════════════════════════════════');
    console.log('📊 REGISTROS DE PROGRESS');
    console.log('═══════════════════════════════════════');
    console.log('Total de registros:', snapshot.size);
    console.log('');
    
    let xpApproved = 0;
    let xpPending = 0;
    let xpRejected = 0;
    let xpMissionRewards = 0;
    
    const records = [];
    
    snapshot.forEach(doc => {
      const data = doc.data();
      const record = {
        id: doc.id,
        mission_id: data.mission_id,
        task_id: data.task_id,
        status: data.status,
        approval_status: data.approval_status,
        xp_earned: data.xp_earned || 0,
        mission_xp_awarded: data.mission_xp_awarded || 0,
        completed_at: data.completed_at ? 'Sí' : 'No'
      };
      records.push(record);
      
      // Categorizar XP
      if (data.approval_status === 'approved' || 
          (data.approval_status === null && data.status === 'completed')) {
        xpApproved += data.xp_earned || 0;
      } else if (data.approval_status === 'pending_approval') {
        xpPending += data.xp_earned || 0;
      } else if (data.approval_status === 'rejected') {
        xpRejected += data.xp_earned || 0;
      }
      
      if (data.mission_xp_awarded) {
        xpMissionRewards += data.mission_xp_awarded;
      }
    });
    
    console.log('═══════════════════════════════════════');
    console.log('💰 RESUMEN DE XP');
    console.log('═══════════════════════════════════════');
    console.log('XP de tareas aprobadas:', xpApproved);
    console.log('XP de tareas pendientes:', xpPending);
    console.log('XP de tareas rechazadas:', xpRejected);
    console.log('XP de recompensas de misión:', xpMissionRewards);
    console.log('');
    console.log('TOTAL CALCULADO:', xpApproved + xpMissionRewards);
    console.log('');
    
    console.log('═══════════════════════════════════════');
    console.log('📋 DETALLE DE CADA REGISTRO');
    console.log('═══════════════════════════════════════');
    records.forEach((record, index) => {
      console.log(`[${index + 1}] Progress ID: ${record.id}`);
      console.log(`    Mission: ${record.mission_id}`);
      if (record.task_id) console.log(`    Task: ${record.task_id}`);
      console.log(`    Status: ${record.status}`);
      console.log(`    Approval: ${record.approval_status || 'null'}`);
      console.log(`    XP Earned: ${record.xp_earned}`);
      if (record.mission_xp_awarded > 0) {
        console.log(`    ⭐ Mission Reward: ${record.mission_xp_awarded}`);
      }
      console.log(`    Completed: ${record.completed_at}`);
      console.log('');
    });
  });

// ================================================================
// CONSULTA ALTERNATIVA: AGRUPAR POR MISIÓN
// ================================================================

db.collection('progress')
  .where('user_id', '==', userId)
  .get()
  .then(snapshot => {
    console.log('═══════════════════════════════════════');
    console.log('🎯 XP AGRUPADO POR MISIÓN');
    console.log('═══════════════════════════════════════');
    
    const byMission = new Map();
    
    snapshot.forEach(doc => {
      const data = doc.data();
      const missionId = data.mission_id;
      
      if (!byMission.has(missionId)) {
        byMission.set(missionId, {
          tasks: [],
          totalXP: 0,
          missionReward: 0
        });
      }
      
      const mission = byMission.get(missionId);
      
      const isApproved = data.approval_status === 'approved' || 
                         (data.approval_status === null && data.status === 'completed');
      
      mission.tasks.push({
        id: doc.id,
        xp: data.xp_earned || 0,
        approved: isApproved,
        status: data.approval_status || data.status
      });
      
      if (isApproved) {
        mission.totalXP += data.xp_earned || 0;
      }
      
      if (data.mission_xp_awarded) {
        mission.missionReward = data.mission_xp_awarded;
      }
    });
    
    let grandTotal = 0;
    
    byMission.forEach((mission, missionId) => {
      console.log(`\nMisión: ${missionId}`);
      console.log(`  Tareas: ${mission.tasks.length}`);
      console.log(`  XP de tareas: ${mission.totalXP}`);
      if (mission.missionReward > 0) {
        console.log(`  ⭐ Recompensa de misión: ${mission.missionReward}`);
      }
      console.log(`  Total de esta misión: ${mission.totalXP + mission.missionReward}`);
      
      mission.tasks.forEach((task, i) => {
        console.log(`    [${i+1}] ${task.approved ? '✓' : '✗'} ${task.status}: ${task.xp} XP`);
      });
      
      grandTotal += mission.totalXP + mission.missionReward;
    });
    
    console.log('\n═══════════════════════════════════════');
    console.log('TOTAL GENERAL:', grandTotal);
    console.log('═══════════════════════════════════════');
  });

// ================================================================
// CÓMO EJECUTAR ESTE SCRIPT
// ================================================================
// 
// OPCIÓN 1: En la consola del navegador en Firebase Console
// 1. Ir a https://console.firebase.google.com/
// 2. Seleccionar tu proyecto
// 3. Ir a Firestore Database
// 4. Abrir la consola del navegador (F12)
// 5. Pegar este código y ejecutar
//
// OPCIÓN 2: Crear un script Node.js con Firebase Admin SDK
// (Ver analyzeUserXP.ts para una versión con Admin SDK)
//
// ================================================================

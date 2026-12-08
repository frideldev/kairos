/**
 * Script para analizar la discrepancia de XP de un usuario específico
 * Compara el xp_total del perfil vs la suma de xp_earned en progress
 * Usa Firebase Admin SDK para acceso completo a Firestore
 */

import 'dotenv/config';
import admin from 'firebase-admin';

// Inicializar Firebase Admin SDK
if (admin.apps.length === 0) {
  try {
    // Intentar usar la clave de servicio si está disponible
    const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_KEY || './serviceAccountKey.json';
    const fs = await import('fs');
    
    if (fs.existsSync(serviceAccountPath)) {
      const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
      });
      console.log('✓ Usando service account key\n');
    } else {
      // Fallback: usar variables de entorno para crear credential
      console.log('⚠️  No se encontró serviceAccountKey.json');
      console.log('   Intentando usar applicationDefault...\n');
      admin.initializeApp({
        credential: admin.credential.applicationDefault(),
        projectId: process.env.VITE_FIREBASE_PROJECT_ID
      });
    }
  } catch (error) {
    console.error('❌ Error al inicializar Firebase Admin:', error);
    console.error('\n📝 Para resolver este error:');
    console.error('   1. Descarga tu serviceAccountKey.json desde Firebase Console');
    console.error('   2. Guárdalo en la raíz del proyecto');
    console.error('   3. O configura GOOGLE_APPLICATION_CREDENTIALS\n');
    process.exit(1);
  }
}

const db = admin.firestore();

interface ProgressRecord {
  id: string;
  user_id: string;
  mission_id: string;
  task_id?: string;
  xp_earned: number;
  approval_status: string | null;
  status: string;
  completed_at: unknown;
  mission_xp_awarded?: number;
}

interface UserProfile {
  id: string;
  name: string;
  email: string;
  xp_total: number;
}

async function analyzeUserXP(userId: string) {
  console.log('========================================');
  console.log('🔍 ANÁLISIS DE XP DEL USUARIO');
  console.log('========================================');
  console.log('User ID:', userId);
  console.log('');

  try {
    // 1. Obtener perfil del usuario
    const userDoc = await db.collection('users').doc(userId).get();
    
    if (!userDoc.exists) {
      console.error('❌ Usuario no encontrado');
      return;
    }

    const userProfile = { id: userDoc.id, ...userDoc.data() } as UserProfile;
    console.log('👤 PERFIL DEL USUARIO:');
    console.log('   Nombre:', userProfile.name);
    console.log('   Email:', userProfile.email);
    console.log('   XP Total (en perfil):', userProfile.xp_total);
    console.log('');

    // 2. Obtener todos los registros de progreso del usuario
    const progressSnap = await db.collection('progress')
      .where('user_id', '==', userId)
      .get();
    
    const progressRecords = progressSnap.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as ProgressRecord[];

    console.log('📊 REGISTROS DE PROGRESO TOTALES:', progressRecords.length);
    console.log('');

    // 3. Análisis detallado por estado de aprobación
    const approved = progressRecords.filter(p => 
      p.approval_status === 'approved' || 
      (p.approval_status === null && p.status === 'completed')
    );
    const pending = progressRecords.filter(p => p.approval_status === 'pending_approval');
    const rejected = progressRecords.filter(p => p.approval_status === 'rejected');

    console.log('✅ APROBADOS (approval_status = approved o null con completed):', approved.length);
    console.log('⏳ PENDIENTES (approval_status = pending_approval):', pending.length);
    console.log('❌ RECHAZADOS (approval_status = rejected):', rejected.length);
    console.log('');

    // 4. Calcular XP por categoría
    const xpApproved = approved.reduce((sum, p) => sum + (p.xp_earned || 0), 0);
    const xpPending = pending.reduce((sum, p) => sum + (p.xp_earned || 0), 0);
    const xpRejected = rejected.reduce((sum, p) => sum + (p.xp_earned || 0), 0);

    console.log('💰 XP POR ESTADO:');
    console.log('   XP Aprobado:', xpApproved, 'XP');
    console.log('   XP Pendiente:', xpPending, 'XP');
    console.log('   XP Rechazado:', xpRejected, 'XP');
    console.log('');

    // 5. Calcular XP total esperado (solo aprobados)
    const expectedXP = xpApproved;
    const difference = userProfile.xp_total - expectedXP;

    console.log('🎯 COMPARACIÓN (solo tareas):');
    console.log('   XP Total en Perfil:', userProfile.xp_total);
    console.log('   XP Esperado (aprobados):', expectedXP);
    console.log('   Diferencia:', difference, 'XP');
    console.log('');

    // 6. Detallar registros con mission_xp_awarded
    const withMissionReward = progressRecords.filter(p => p.mission_xp_awarded && p.mission_xp_awarded > 0);
    if (withMissionReward.length > 0) {
      console.log('🎁 RECOMPENSAS DE MISIÓN OTORGADAS:', withMissionReward.length);
      const totalMissionRewards = withMissionReward.reduce((sum, p) => sum + (p.mission_xp_awarded || 0), 0);
      console.log('   Total XP de recompensas de misión:', totalMissionRewards);
      
      withMissionReward.forEach(p => {
        console.log(`   - Mission ${p.mission_id}: +${p.mission_xp_awarded} XP`);
      });
      console.log('');
    }

    // 7. Mostrar detalle de cada registro
    console.log('📋 DETALLE DE TODOS LOS REGISTROS:');
    console.log('');
    
    progressRecords.forEach((p, index) => {
      console.log(`[${index + 1}] Progress ID: ${p.id}`);
      console.log(`    Mission ID: ${p.mission_id}`);
      if (p.task_id) console.log(`    Task ID: ${p.task_id}`);
      console.log(`    Status: ${p.status}`);
      console.log(`    Approval Status: ${p.approval_status || 'null'}`);
      console.log(`    XP Earned: ${p.xp_earned}`);
      if (p.mission_xp_awarded) console.log(`    Mission XP Awarded: ${p.mission_xp_awarded}`);
      console.log(`    Completed At: ${p.completed_at ? 'Yes' : 'No'}`);
      console.log('');
    });

    // 8. Análisis adicional: verificar si hay duplicados de XP
    console.log('🔍 ANÁLISIS ADICIONAL:');
    
    // Verificar si el mismo mission_id tiene múltiples rewards
    const missionRewards = new Map<string, number[]>();
    progressRecords.forEach(p => {
      if (p.mission_xp_awarded) {
        if (!missionRewards.has(p.mission_id)) {
          missionRewards.set(p.mission_id, []);
        }
        missionRewards.get(p.mission_id)?.push(p.mission_xp_awarded);
      }
    });

    if (missionRewards.size > 0) {
      console.log('   Misiones con recompensas otorgadas:');
      missionRewards.forEach((rewards, missionId) => {
        if (rewards.length > 1) {
          console.log(`   ⚠️  Mission ${missionId}: ${rewards.length} recompensas otorgadas (posible duplicado)`);
          console.log(`       Valores: ${rewards.join(', ')}`);
        } else {
          console.log(`   ✓ Mission ${missionId}: 1 recompensa (${rewards[0]} XP)`);
        }
      });
      console.log('');
    }

    // Calcular XP total incluyendo recompensas de misión
    const totalMissionRewardsSum = withMissionReward.reduce((sum, p) => sum + (p.mission_xp_awarded || 0), 0);
    const totalWithRewards = expectedXP + totalMissionRewardsSum;
    
    console.log('📊 CÁLCULO TOTAL CON RECOMPENSAS:');
    console.log('   XP de tareas aprobadas:', xpApproved);
    console.log('   XP de recompensas de misión:', totalMissionRewardsSum);
    console.log('   Total calculado:', totalWithRewards);
    console.log('   Total en perfil:', userProfile.xp_total);
    console.log('   Diferencia:', userProfile.xp_total - totalWithRewards);
    console.log('');

    if (userProfile.xp_total === totalWithRewards) {
      console.log('✅ ¡XP CORRECTO! El perfil coincide con la suma de tareas + recompensas');
    } else if (difference !== 0) {
      console.log('⚠️  DISCREPANCIA DETECTADA!');
      console.log('   El XP del perfil NO coincide con la suma calculada');
      console.log('');
      console.log('Posibles causas:');
      console.log('   1. XP manual otorgado por docente (no registrado en progress)');
      console.log('   2. Duplicación de aprobaciones');
      console.log('   3. Error en el flujo de aprobación/rechazo');
      console.log('   4. Datos inconsistentes en Firestore');
    }

    console.log('');
    console.log('========================================');
    console.log('FIN DEL ANÁLISIS');
    console.log('========================================');

  } catch (error) {
    console.error('❌ Error durante el análisis:', error);
  }
}

// Ejecutar análisis
const USER_ID = process.argv[2] || 'DyNWaRkThJQORKEMOdBWuBb7RoX2';
analyzeUserXP(USER_ID).then(() => {
  console.log('\n✅ Análisis completado');
  process.exit(0);
}).catch(error => {
  console.error('\n❌ Error:', error);
  process.exit(1);
});

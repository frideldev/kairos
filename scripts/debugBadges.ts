import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore';

// Tu configuración de Firebase - lee del .env directamente
const firebaseConfig = {
  apiKey: "AIzaSyAXp9LZ7WzQvUuKZqY9-kxYa8dvQaR6mBU",
  authDomain: "kairos-merakisys.firebaseapp.com",
  projectId: "kairos-merakisys",
  storageBucket: "kairos-merakisys.firebasestorage.app",
  messagingSenderId: "537668649634",
  appId: "1:537668649634:web:4a6f72de42e64f5ef53c9b"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

interface BadgeDebugRecord {
  id: string;
  badge_type?: unknown;
  earned_at?: unknown;
  metadata?: unknown;
}

async function debugBadges() {
  console.log('🏆 === DEBUG BADGES ===\n');

  try {
    // 1. Get all badges
    console.log('1️⃣ Obteniendo todos los badges...');
    const badgesRef = collection(db, 'badges');
    const allBadgesSnap = await getDocs(badgesRef);
    
    console.log(`📊 Total badges en BD: ${allBadgesSnap.size}\n`);

    if (allBadgesSnap.empty) {
      console.log('⚠️ No hay badges en la base de datos todavía');
      console.log('ℹ️ Los badges se otorgarán cuando completes tareas/misiones');
      return;
    }

    // 2. Show all badges
    console.log('🎯 Badges otorgados:');
    const badgesByUser = new Map<string, BadgeDebugRecord[]>();

    allBadgesSnap.forEach(doc => {
      const data = doc.data();
      const userId = data.user_id;
      if (typeof userId !== 'string') return;
      
      if (!badgesByUser.has(userId)) {
        badgesByUser.set(userId, []);
      }
      
      badgesByUser.get(userId)?.push({
        id: doc.id,
        badge_type: data.badge_type,
        earned_at: data.earned_at && typeof data.earned_at === 'object' && 'toDate' in data.earned_at
          && typeof data.earned_at.toDate === 'function'
          ? data.earned_at.toDate()
          : data.earned_at,
        metadata: data.metadata
      });
    });

    for (const [userId, badges] of badgesByUser.entries()) {
      console.log(`\n👤 Usuario: ${userId}`);
      console.log(`   Badges: ${badges.length}`);
      badges.forEach(badge => {
        console.log(`   - ${badge.badge_type} (${badge.earned_at})`);
        if (badge.metadata && typeof badge.metadata === 'object' && Object.keys(badge.metadata).length > 0) {
          console.log(`     Metadata:`, badge.metadata);
        }
      });
    }

    // 3. Check progress (completed tasks)
    console.log('\n\n2️⃣ Verificando progreso de tareas...');
    const progressRef = collection(db, 'progress');
    const completedProgressQuery = query(progressRef, where('status', '==', 'completed'));
    const completedProgressSnap = await getDocs(completedProgressQuery);
    
    console.log(`✅ Tareas completadas: ${completedProgressSnap.size}`);

    const progressByUser = new Map<string, Set<string>>();
    completedProgressSnap.forEach(doc => {
      const data = doc.data();
      const userId = data.user_id;
      const missionId = data.mission_id;
      if (typeof userId !== 'string' || typeof missionId !== 'string') return;
      
      if (!progressByUser.has(userId)) {
        progressByUser.set(userId, new Set());
      }
      progressByUser.get(userId)?.add(missionId);
    });

    console.log('\n📈 Progreso por usuario:');
    for (const [userId, missions] of progressByUser.entries()) {
      console.log(`\n👤 Usuario: ${userId}`);
      console.log(`   Misiones con tareas completadas: ${missions.size}`);
      console.log(`   Total tareas completadas: ${completedProgressSnap.docs.filter(d => d.data().user_id === userId).length}`);
      
      // Check if user should have first_mission badge
      const userBadges = badgesByUser.get(userId) || [];
      const hasFirstMission = userBadges.some(b => b.badge_type === 'first_mission');
      
      if (missions.size >= 1 && !hasFirstMission) {
        console.log(`   ⚠️ ALERTA: Este usuario debería tener el badge "first_mission"`);
      } else if (hasFirstMission) {
        console.log(`   ✅ Tiene el badge "first_mission"`);
      }
    }

    // 4. Check users XP
    console.log('\n\n3️⃣ Verificando XP de usuarios...');
    const usersRef = collection(db, 'users');
    const usersSnap = await getDocs(usersRef);
    
    usersSnap.forEach(doc => {
      const data = doc.data();
      if (data.role === 'estudiante' && data.xp_total && data.xp_total > 0) {
        const userId = doc.id;
        const xp = data.xp_total;
        const userBadges = badgesByUser.get(userId) || [];
        
        console.log(`\n👤 Usuario: ${data.email}`);
        console.log(`   XP Total: ${xp}`);
        
        // Check XP milestone badges
        const milestones = [
          { xp: 100, badge: 'xp_milestone_100' },
          { xp: 500, badge: 'xp_milestone_500' },
          { xp: 1000, badge: 'xp_milestone_1000' }
        ];
        
        milestones.forEach(milestone => {
          if (xp >= milestone.xp) {
            const hasBadge = userBadges.some(b => b.badge_type === milestone.badge);
            if (hasBadge) {
              console.log(`   ✅ Tiene badge de ${milestone.xp} XP`);
            } else {
              console.log(`   ⚠️ ALERTA: Debería tener badge de ${milestone.xp} XP`);
            }
          }
        });
      }
    });

    console.log('\n\n✅ Debug completado');

  } catch (error) {
    console.error('❌ Error:', error);
  }
}

debugBadges()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('❌ Error fatal:', error);
    process.exit(1);
  });

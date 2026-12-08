#!/usr/bin/env tsx

/**
 * Script para crear el primer usuario Administrador
 * 
 * USO:
 * 1. npm install -g tsx (si no lo tienes)
 * 2. tsx scripts/createAdmin.ts
 * 
 * O con npx:
 * npx tsx scripts/createAdmin.ts
 */

import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, doc, setDoc, serverTimestamp } from 'firebase/firestore';

// CONFIGURACIÓN - Cambia estos valores
const ADMIN_EMAIL = 'admin@kairos.com';
const ADMIN_PASSWORD = 'Admin123!'; // Cambiar después del primer login
const ADMIN_NAME = 'Administrador Principal';

// Firebase Config (usar las mismas credenciales del proyecto)
const firebaseConfig = {
  apiKey: "TU_API_KEY",
  authDomain: "TU_AUTH_DOMAIN",
  projectId: "TU_PROJECT_ID",
  storageBucket: "TU_STORAGE_BUCKET",
  messagingSenderId: "TU_MESSAGING_SENDER_ID",
  appId: "TU_APP_ID"
};

async function createAdminUser() {
  console.log('🚀 Iniciando creación de administrador...\n');

  try {
    // Inicializar Firebase
    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const db = getFirestore(app);

    console.log('📧 Email:', ADMIN_EMAIL);
    console.log('🔐 Password:', ADMIN_PASSWORD);
    console.log('👤 Nombre:', ADMIN_NAME);
    console.log('\n⏳ Creando usuario en Firebase Auth...');

    // 1. Crear usuario en Firebase Authentication
    const userCredential = await createUserWithEmailAndPassword(
      auth,
      ADMIN_EMAIL,
      ADMIN_PASSWORD
    );
    const user = userCredential.user;

    console.log('✅ Usuario creado en Auth con UID:', user.uid);
    console.log('\n⏳ Creando perfil en Firestore...');

    // 2. Crear perfil en Firestore
    await setDoc(doc(db, 'users', user.uid), {
      email: user.email,
      name: ADMIN_NAME,
      role: 'admin',
      world_id: null, // Admin no pertenece a ningún mundo
      xp_total: 0,
      syndicate_id: null,
      is_active: true,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp()
    });

    console.log('✅ Perfil creado en Firestore');
    
    console.log('\n🎉 ¡Administrador creado exitosamente!');
    console.log('\n📋 Credenciales de acceso:');
    console.log('─'.repeat(50));
    console.log('Email:   ', ADMIN_EMAIL);
    console.log('Password:', ADMIN_PASSWORD);
    console.log('─'.repeat(50));
    console.log('\n⚠️  IMPORTANTE: Cambia la contraseña después del primer login\n');
    console.log('✨ Ahora puedes iniciar sesión en: http://localhost:5173/login\n');

  } catch (error: unknown) {
    console.error('\n❌ Error al crear administrador:');

    const code = typeof error === 'object' && error !== null && 'code' in error
      ? error.code
      : undefined;
    const message = error instanceof Error ? error.message : String(error);

    if (code === 'auth/email-already-in-use') {
      console.error('El email ya está en uso. El administrador ya existe.');
    } else if (code === 'auth/weak-password') {
      console.error('La contraseña es muy débil. Debe tener al menos 6 caracteres.');
    } else if (code === 'auth/invalid-email') {
      console.error('El email no es válido.');
    } else {
      console.error('Código de error:', code);
      console.error('Mensaje:', message);
    }
    
    process.exit(1);
  }
}

// Ejecutar función
createAdminUser();

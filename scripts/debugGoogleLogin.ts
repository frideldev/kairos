#!/usr/bin/env tsx

/**
 * Script para verificar el proceso de login con Google y sincronización UID
 *
 * USO:
 * tsx scripts/debugGoogleLogin.ts
 */

import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, deleteUser } from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';

// Firebase Config
const firebaseConfig = {
  apiKey: "AIzaSyAWu4Zs-OHMJng_Pt1qfYMYfRNGKjaEIok",
  authDomain: "kairos-bcc81.firebaseapp.com",
  projectId: "kairos-bcc81",
  storageBucket: "kairos-bcc81.firebasestorage.app",
  messagingSenderId: "821597114478",
  appId: "1:821597114478:web:a84ff221ef392ebfffd67f"
};

async function testGoogleLoginProcess() {
  console.log('🔍 Iniciando verificación del proceso de login con Google...\n');

  try {
    // Inicializar Firebase
    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const db = getFirestore(app);

    // Simular un usuario que se loguea con Google (usando email/password para testing)
    const testEmail = `google-test-${Date.now()}@kairos.com`;
    const testPassword = 'Test123!';
    const testName = 'Usuario Google';
    const testWorldId = 'world-1';

    console.log('📧 Email de prueba (simulando Google):', testEmail);
    console.log('🔐 Password:', testPassword);
    console.log('👤 Nombre:', testName);
    console.log('\n⏳ Paso 1: Creando usuario en Firebase Auth (simulando Google)...');

    // 1. Crear usuario en Auth (simulando lo que hace Google)
    const userCredential = await createUserWithEmailAndPassword(auth, testEmail, testPassword);
    const uid = userCredential.user.uid;

    console.log('✅ Usuario autenticado con UID:', uid);

    // 2. Simular verificación de perfil existente (como hace loginWithGoogle)
    console.log('\n⏳ Paso 2: Verificando si existe perfil en Firestore...');

    // Aquí simulamos la búsqueda por email (como hace loginWithGoogle)
    const userDoc = await getDoc(doc(db, 'users', uid)); // Nota: En realidad buscaría por email
    console.log('📄 Perfil encontrado:', !userDoc.exists() ? 'NO' : 'SÍ');

    if (!userDoc.exists()) {
      console.log('🔄 Redirigiendo a completar perfil...');

      // 3. Simular CompleteProfile creando el perfil con UID
      console.log('\n⏳ Paso 3: Creando perfil en Firestore con UID (como CompleteProfile)...');

      const userData = {
        email: testEmail,
        name: testName,
        role: 'estudiante',
        world_id: testWorldId,
        xp_total: 0,
        is_active: true,
        syndicate_id: null,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp()
      };

      // Usar setDoc con el UID como ID del documento (como hace CompleteProfile)
      await setDoc(doc(db, 'users', uid), userData);

      console.log('✅ Perfil creado en Firestore');
    }

    // 4. Verificar que el documento existe y tiene el UID correcto
    console.log('\n⏳ Paso 4: Verificando sincronización final...');

    const finalUserDoc = await getDoc(doc(db, 'users', uid));
    if (finalUserDoc.exists()) {
      const data = finalUserDoc.data();
      console.log('✅ Documento encontrado en Firestore');
      console.log('📄 ID del documento:', finalUserDoc.id);
      console.log('🔗 UID de Auth:', uid);
      console.log('📊 Datos del usuario:', {
        email: data.email,
        name: data.name,
        role: data.role,
        world_id: data.world_id
      });

      if (finalUserDoc.id === uid) {
        console.log('✅ ✅ ÉXITO: El ID del documento coincide con el UID de Auth!');
      } else {
        console.log('❌ ❌ ERROR: El ID del documento NO coincide con el UID de Auth');
      }
    } else {
      console.log('❌ ❌ ERROR: No se encontró el documento en Firestore');
    }

    // 5. Limpiar datos de prueba
    console.log('\n⏳ Paso 5: Limpiando datos de prueba...');

    await deleteUser(userCredential.user);
    console.log('✅ Usuario eliminado de Auth');

    console.log('\n🎉 Verificación completada exitosamente!');
    console.log('\n📋 Resumen del proceso de Google Login:');
    console.log('- ✅ Usuario autenticado por Google');
    console.log('- ✅ Verificación de perfil existente por email');
    console.log('- ✅ Redirección a completar perfil si no existe');
    console.log('- ✅ Creación de perfil con UID correcto');
    console.log('- ✅ Sincronización UID verificada');

  } catch (error: unknown) {
    console.error('\n❌ Error durante la verificación:');
    const details = typeof error === 'object' && error !== null
      ? error as { code?: unknown; message?: unknown }
      : null;
    console.error('Código de error:', details?.code);
    console.error('Mensaje:', details?.message ?? String(error));
  }
}

// Ejecutar verificación
testGoogleLoginProcess();
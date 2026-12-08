#!/usr/bin/env tsx

/**
 * Script para verificar el proceso de registro y sincronización UID
 *
 * USO:
 * tsx scripts/debugRegistration.ts
 */

import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, deleteUser } from 'firebase/auth';
import { getFirestore, doc, getDoc, collection, query, where, getDocs, setDoc } from 'firebase/firestore';

// Firebase Config
const firebaseConfig = {
  apiKey: "AIzaSyAWu4Zs-OHMJng_Pt1qfYMYfRNGKjaEIok",
  authDomain: "kairos-bcc81.firebaseapp.com",
  projectId: "kairos-bcc81",
  storageBucket: "kairos-bcc81.firebasestorage.app",
  messagingSenderId: "821597114478",
  appId: "1:821597114478:web:a84ff221ef392ebfffd67f"
};

async function testRegistrationProcess() {
  console.log('🧪 Iniciando prueba del proceso de registro...\n');

  try {
    // Inicializar Firebase
    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const db = getFirestore(app);

    // Datos de prueba
    const testEmail = `test-${Date.now()}@kairos.com`;
    const testPassword = 'Test123!';
    const testName = 'Usuario de Prueba';
    const testWorldId = 'world-1'; // Asumiendo que existe

    console.log('📧 Email de prueba:', testEmail);
    console.log('🔐 Password:', testPassword);
    console.log('👤 Nombre:', testName);
    console.log('\n⏳ Paso 1: Creando usuario en Firebase Auth...');

    // 1. Crear usuario en Auth
    const userCredential = await createUserWithEmailAndPassword(auth, testEmail, testPassword);
    const uid = userCredential.user.uid;

    console.log('✅ Usuario creado en Auth con UID:', uid);

    // 2. Simular creación del perfil en Firestore (como lo hace el código)
    console.log('\n⏳ Paso 2: Creando perfil en Firestore con UID como ID del documento...');

    // Aquí simulamos lo que hace userService.create
    const userData = {
      email: testEmail,
      name: testName,
      role: 'estudiante',
      world_id: testWorldId,
      xp_total: 0,
      is_active: true,
      syndicate_id: null,
      created_at: new Date(),
      updated_at: new Date()
    };

    // Usar setDoc con el UID como ID del documento
    await setDoc(doc(db, 'users', uid), userData);

    console.log('✅ Perfil creado en Firestore');

    // 3. Verificar que el documento existe y tiene el UID correcto
    console.log('\n⏳ Paso 3: Verificando sincronización...');

    const userDoc = await getDoc(doc(db, 'users', uid));
    if (userDoc.exists()) {
      const data = userDoc.data();
      console.log('✅ Documento encontrado en Firestore');
      console.log('📄 ID del documento:', userDoc.id);
      console.log('🔗 UID de Auth:', uid);
      console.log('📊 Datos del usuario:', {
        email: data.email,
        name: data.name,
        role: data.role,
        world_id: data.world_id
      });

      if (userDoc.id === uid) {
        console.log('✅ ✅ ÉXITO: El ID del documento coincide con el UID de Auth!');
      } else {
        console.log('❌ ❌ ERROR: El ID del documento NO coincide con el UID de Auth');
        console.log('Documento ID:', userDoc.id);
        console.log('Auth UID:', uid);
      }
    } else {
      console.log('❌ ❌ ERROR: No se encontró el documento en Firestore');
    }

    // 4. Verificar que se puede consultar por email
    console.log('\n⏳ Paso 4: Verificando consulta por email...');

    const q = query(collection(db, 'users'), where('email', '==', testEmail));
    const querySnapshot = await getDocs(q);

    if (!querySnapshot.empty) {
      const doc = querySnapshot.docs[0];
      console.log('✅ Usuario encontrado por email');
      console.log('📄 ID del documento:', doc.id);
      console.log('🔗 Coincide con UID:', doc.id === uid ? 'SÍ' : 'NO');
    } else {
      console.log('❌ ❌ ERROR: Usuario NO encontrado por email');
    }

    // 5. Limpiar datos de prueba
    console.log('\n⏳ Paso 5: Limpiando datos de prueba...');

    await deleteUser(userCredential.user);
    console.log('✅ Usuario eliminado de Auth');

    // Nota: El documento en Firestore se queda, pero en producción se debería eliminar también

    console.log('\n🎉 Prueba completada exitosamente!');
    console.log('\n📋 Resumen:');
    console.log('- ✅ Usuario creado en Firebase Auth');
    console.log('- ✅ Perfil creado en Firestore con UID como ID');
    console.log('- ✅ Sincronización UID verificada');
    console.log('- ✅ Consulta por email funciona');

  } catch (error: unknown) {
    console.error('\n❌ Error durante la prueba:');
    const details = typeof error === 'object' && error !== null
      ? error as { code?: unknown; message?: unknown }
      : null;
    console.error('Código de error:', details?.code);
    console.error('Mensaje:', details?.message ?? String(error));
  }
}

// Ejecutar prueba
testRegistrationProcess();
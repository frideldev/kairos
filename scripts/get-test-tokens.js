#!/usr/bin/env node

/**
 * 🔑 Script para obtener tokens de autenticación de Firebase
 * 
 * Este script te ayuda a obtener los tokens necesarios para testing
 * de forma automática desde el navegador.
 * 
 * Uso:
 * 1. Abre https://kairos.merakisys.ia.bo en el navegador
 * 2. Abre DevTools (F12)
 * 3. Copia y pega este script en la Consola
 * 4. Sigue las instrucciones
 */

console.log('🔒 KAIROS - Token Extractor for Testing');
console.log('=========================================\n');

// Función para obtener token del usuario actual
async function getAuthToken() {
  try {
    // Intentar obtener el usuario actual de Firebase Auth
    const auth = window.firebase?.auth?.();
    
    if (!auth) {
      console.error('❌ Firebase Auth no está disponible');
      console.log('\n📝 INSTRUCCIONES MANUALES:');
      console.log('1. Ve a Application > IndexedDB > firebaseLocalStorageDb');
      console.log('2. Busca la entrada "firebase:authUser:..."');
      console.log('3. Copia el valor de "stsTokenManager.accessToken"');
      return null;
    }
    
    const user = auth.currentUser;
    
    if (!user) {
      console.error('❌ No hay usuario autenticado');
      console.log('\n📝 Por favor, inicia sesión primero y vuelve a ejecutar este script');
      return null;
    }
    
    // Obtener el token
    const token = await user.getIdToken();
    const uid = user.uid;
    const email = user.email;
    
    console.log('✅ Token obtenido exitosamente!\n');
    console.log('📋 Información del usuario:');
    console.log(`   Email: ${email}`);
    console.log(`   UID: ${uid}`);
    console.log(`   Token: ${token.substring(0, 50)}...\n`);
    
    console.log('📝 Variables para configurar en tu terminal:\n');
    console.log(`export TEST_USER_ID="${uid}"`);
    console.log(`export STUDENT_TOKEN="${token}"`);
    console.log('');
    
    // Verificar el rol del usuario
    const tokenResult = await user.getIdTokenResult();
    const role = tokenResult.claims.role;
    
    if (role) {
      console.log(`🎭 Rol detectado: ${role}`);
      if (role === 'admin') {
        console.log(`export ADMIN_TOKEN="${token}"`);
      }
    }
    
    console.log('\n✅ Copia estas líneas y ejecútalas en tu terminal antes de correr los tests');
    
    return { token, uid, email };
    
  } catch (error) {
    console.error('❌ Error obteniendo token:', error.message);
    console.log('\n📝 SOLUCIÓN ALTERNATIVA:');
    console.log('Usa el script manual de extracción (ver README)');
    return null;
  }
}

// Ejecutar
getAuthToken();

// Export para uso en Node.js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { getAuthToken };
}

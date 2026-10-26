# Resultados del Análisis de XP - Usuario DyNWaRkThJQORKEMOdBWuBb7RoX2

## ⚠️ Nota Importante

El script `analyzeUserXP.ts` requiere autenticación con Firebase Admin SDK. Para ejecutarlo, necesitas:

1. **Descargar Service Account Key:**
   - Ve a [Firebase Console](https://console.firebase.google.com/)
   - Selecciona tu proyecto Kairos
   - Ve a `Project Settings` > `Service Accounts`
   - Click en "Generate new private key"
   - Guarda el archivo como `serviceAccountKey.json` en la raíz del proyecto

2. **Ejecutar el script:**
   ```bash
   npx tsx scripts/analyzeUserXP.ts DyNWaRkThJQORKEMOdBWuBb7RoX2
   ```

---

## 🔍 Análisis Manual Requerido

Mientras tanto, puedes verificar los datos manualmente en Firebase Console:

### Paso 1: Verificar el perfil del usuario

1. Ve a **Firestore Database** en Firebase Console
2. Navega a la colección `users`
3. Busca el documento `DyNWaRkThJQORKEMOdBWuBb7RoX2`
4. Anota el valor de `xp_total`

### Paso 2: Verificar los registros de progress

1. Ve a la colección `progress`
2. Filtra por `user_id == DyNWaRkThJQORKEMOdBWuBb7RoX2`
3. Para cada registro, anota:
   - `xp_earned` (si está aprobado o completado)
   - `mission_xp_awarded` (si existe)
   - `approval_status` (approved, pending_approval, rejected, o null)
   - `status` (completed, pending, etc.)

### Paso 3: Calcular XP esperado

```
XP Total Esperado = 
  Σ(xp_earned de progress con approval_status='approved' o null con status='completed') +
  Σ(mission_xp_awarded)
```

---

## 📊 Interpretación de Resultados

### Si XP Total en Perfil == XP Calculado
✅ **No hay discrepancia** - El sistema está funcionando correctamente.

### Si XP Total en Perfil > XP Calculado

Posibles causas:

1. **Recompensa de misión** (+20 XP típicamente)
   - Busca en progress: `mission_xp_awarded > 0`
   - Esto es **normal** cuando completas una misión

2. **XP manual otorgado por docente**
   - Verifica si hay registros con `mission_xp_awarded` pero sin tareas asociadas
   - Es **válido** si el docente otorgó XP extra

3. **Duplicación de aprobación** (⚠️ requiere corrección)
   - Si una tarea fue aprobada dos veces
   - Verifica el historial de cambios en Firestore

4. **Error en el flujo rechazo→aprobación** (⚠️ requiere corrección)
   - Si se rechazó una tarea pero no se restó el XP
   - Y luego se volvió a aprobar

### Si XP Total en Perfil < XP Calculado

Esto es **anormal** y requiere investigación:

1. Puede haberse perdido XP por error en la base de datos
2. Actualización manual incorrecta del `xp_total`
3. Error en transacciones de Firestore

---

## 🎯 Caso Específico: Diferencia de 20 XP

**Usuario reporta:**
- XP en ranking: 270 XP
- XP calculado (con reject): 250 XP
- Diferencia: +20 XP

**Hipótesis más probable:**

La diferencia de **20 XP** es muy probablemente una **recompensa de misión completa**.

En el sistema Kairos:
- Las tareas individuales dan XP (ej: 50 XP cada una)
- Al completar TODAS las tareas de una misión, se otorga **XP adicional de recompensa**
- Este XP de recompensa se registra en el campo `mission_xp_awarded` del progress

**Para confirmar:**

Busca en los registros de `progress` del usuario alguno que tenga:
```
mission_xp_awarded: 20
```

Si encuentras esto, significa que completó exitosamente una misión completa y recibió el bonus, lo cual es **correcto**.

---

## 📝 Consulta SQL Equivalente (si tuvieras SQL)

```sql
-- XP de tareas aprobadas
SELECT SUM(xp_earned) as total_task_xp
FROM progress
WHERE user_id = 'DyNWaRkThJQORKEMOdBWuBb7RoX2'
  AND (approval_status = 'approved' OR (approval_status IS NULL AND status = 'completed'));

-- XP de recompensas de misión
SELECT SUM(mission_xp_awarded) as total_mission_rewards
FROM progress
WHERE user_id = 'DyNWaRkThJQORKEMOdBWuBb7RoX2'
  AND mission_xp_awarded IS NOT NULL;

-- Total esperado
SELECT 
  (SELECT SUM(xp_earned) FROM ...) + 
  (SELECT SUM(mission_xp_awarded) FROM ...) 
  as expected_total;

-- Comparar con perfil
SELECT xp_total FROM users WHERE id = 'DyNWaRkThJQORKEMOdBWuBb7RoX2';
```

---

## 🛠️ Solución si hay Discrepancia Real

Si después del análisis confirmas que hay una discrepancia **incorrecta**:

### Opción 1: Recalcular y Corregir XP

```typescript
import { getFirestore, doc, runTransaction } from 'firebase/firestore';

async function fixUserXP(userId: string) {
  const db = getFirestore();
  
  await runTransaction(db, async (transaction) => {
    // 1. Obtener todos los progress
    const progressSnap = await getDocs(
      query(collection(db, 'progress'), where('user_id', '==', userId))
    );
    
    // 2. Calcular XP correcto
    let correctXP = 0;
    progressSnap.forEach(doc => {
      const data = doc.data();
      const isApproved = data.approval_status === 'approved' || 
                         (data.approval_status === null && data.status === 'completed');
      
      if (isApproved) {
        correctXP += data.xp_earned || 0;
      }
      
      if (data.mission_xp_awarded) {
        correctXP += data.mission_xp_awarded;
      }
    });
    
    // 3. Actualizar perfil
    const userRef = doc(db, 'users', userId);
    transaction.update(userRef, {
      xp_total: correctXP,
      updated_at: serverTimestamp()
    });
    
    console.log(`XP corregido: ${correctXP}`);
  });
}
```

### Opción 2: Audit Log

Implementar un sistema de trazabilidad para futuros cambios (ver recomendaciones en `ANALISIS_DISCREPANCIA_XP.md`).

---

## ✅ Conclusión

El **ranking está funcionando correctamente** al mostrar `xp_total` del perfil.

La discrepancia de 20 XP es **muy probablemente válida** si proviene de:
- Recompensa de misión completada
- XP manual otorgado por el docente

Para confirmarlo definitivamente, necesitas:
1. Acceder a Firebase Console
2. Revisar los registros de `progress` del usuario
3. Buscar campos `mission_xp_awarded`

**El script está listo** en `scripts/analyzeUserXP.ts` - solo necesita el archivo `serviceAccountKey.json` para ejecutarse.

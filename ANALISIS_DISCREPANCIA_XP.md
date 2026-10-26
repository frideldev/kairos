# Análisis de Discrepancia de XP en el Ranking

## 📋 Caso Reportado

**Usuario ID:** `DyNWaRkThJQORKEMOdBWuBb7RoX2`
- **XP Mostrado en Ranking:** 270 XP
- **XP Calculado Manualmente:** 250 XP (con un reject)
- **Discrepancia:** 20 XP

---

## 🔍 Análisis del Sistema Actual

### 1. **Fuente de Datos del Ranking**

El ranking obtiene los datos directamente del campo `xp_total` del documento del usuario en Firestore:

```typescript
// src/hooks/useRankings.ts (líneas 24-55)
const { data: users, loading: usersLoading } = useFirestore<User>(
  'users',
  [
    where('world_id', '==', worldId),
    where('is_active', '==', true),
    orderBy('xp_total', 'desc')  // ← Ordenado por xp_total
  ]
);

const rankings: UserRanking[] = users.map((user, index) => ({
  rank: index + 1,
  user_id: user.id,
  name: user.name,
  xp_total: user.xp_total || 0,  // ← Usa xp_total directamente
  is_me: user.id === currentUserId
}));
```

```typescript
// src/pages/Estudiante/RankingGlobal.tsx (líneas 145-148)
// Usar XP total del perfil (público)
const xp = student.xp_total || 0;  // ← Lee xp_total del usuario
```

### 2. **Cómo se Actualiza el `xp_total`**

El campo `xp_total` se actualiza mediante **transacciones atómicas** usando `increment()` en varios puntos:

#### A. **Completar tarea SIN aprobación requerida**
```typescript
// src/services/progress.service.ts (líneas 88-115)
async completeTask(...) {
  await runTransaction(db, async (transaction) => {
    // Update progress
    transaction.update(progressRef, {
      status: 'completed',
      xp_earned: xpReward,
      approval_status: 'approved', // Auto-aprobado
    });

    // Increment user XP
    const userRef = doc(db, 'users', userId);
    transaction.update(userRef, {
      xp_total: increment(xpReward),  // ← Suma XP al usuario
    });
  });
}
```

#### B. **Aprobar tarea (para misiones CON aprobación)**
```typescript
// src/services/progress.service.ts (líneas 136-168)
async approveTask(...) {
  await runTransaction(db, async (transaction) => {
    // Update progress
    transaction.update(progressRef, {
      approval_status: 'approved',
    });

    // Increment user XP
    const userRef = doc(db, 'users', userId);
    transaction.update(userRef, {
      xp_total: increment(xpReward),  // ← Suma XP al aprobar
    });
  });
}
```

#### C. **Rechazar tarea**
```typescript
// src/services/progress.service.ts (líneas 170-182)
async rejectTask(progressId, docenteId, reason) {
  await updateDoc(progressRef, {
    approval_status: 'rejected',
    status: 'pending', // Volver a pendiente
    completed_at: null,
    // NO ACTUALIZA xp_total ← No resta XP
  });
}
```

#### D. **Recompensa de misión completada**
```typescript
// src/services/progress.service.ts (líneas 195-221)
async awardMissionReward(userId, missionId, missionXpReward, ...) {
  await runTransaction(db, async (transaction) => {
    const userRef = doc(db, 'users', userId);
    transaction.update(userRef, {
      xp_total: increment(missionXpReward),  // ← Suma XP de recompensa
    });
  });
}
```

#### E. **XP manual otorgado por docente**
```typescript
// src/services/progress.service.ts (líneas 238-280)
async awardManualMissionXP(userId, missionId, customXP, ...) {
  await runTransaction(db, async (transaction) => {
    const userRef = doc(db, 'users', userId);
    transaction.update(userRef, {
      xp_total: increment(customXP),  // ← Suma XP manual
    });
  });
}
```

---

## 🎯 Posibles Causas de la Discrepancia

### **1. Recompensa de Misión Adicional (Más Probable)**

Si el usuario completó todas las tareas de una misión, el sistema otorga **XP adicional de recompensa de misión** mediante `awardMissionReward()` o `awardManualMissionXP()`.

**Ejemplo:**
- Tareas completadas: 250 XP
- Recompensa de misión: +20 XP
- **Total en perfil: 270 XP** ✓

Este XP adicional **NO aparece en los registros de progress como `xp_earned`**, sino que está registrado en el campo `mission_xp_awarded` del progress o simplemente se suma al perfil.

### **2. XP de Tareas Rechazadas No Restadas**

Cuando se rechaza una tarea con `rejectTask()`:
- El `approval_status` cambia a `'rejected'`
- El `status` vuelve a `'pending'`
- **PERO el `xp_total` NO se decrementa**

Si hubo un flujo incorrecto donde:
1. Se aprobó temporalmente (sumó XP)
2. Luego se rechazó (NO restó XP)
3. Se mantuvo el XP en el perfil

### **3. Múltiples Aprobaciones del Mismo Progress**

Si por algún error se llamó `approveTask()` múltiples veces para el mismo `progress_id`, cada llamada haría `increment()`, duplicando el XP.

### **4. XP Manual Adicional**

Un docente pudo haber otorgado XP manual mediante `awardManualMissionXP()` que no está reflejado en el cálculo manual basado en `progress`.

---

## 🔬 Cómo Verificar la Causa Real

### Paso 1: Revisar el perfil del usuario en Firestore

```
Colección: users
Documento ID: DyNWaRkThJQORKEMOdBWuBb7RoX2
Campo: xp_total
```

Verificar el valor actual.

### Paso 2: Revisar todos los registros de `progress` del usuario

```javascript
// En la consola de Firestore o con un script
db.collection('progress')
  .where('user_id', '==', 'DyNWaRkThJQORKEMOdBWuBb7RoX2')
  .get()
  .then(snapshot => {
    let totalApproved = 0;
    let totalMissionRewards = 0;
    
    snapshot.forEach(doc => {
      const data = doc.data();
      console.log({
        id: doc.id,
        mission_id: data.mission_id,
        xp_earned: data.xp_earned,
        approval_status: data.approval_status,
        mission_xp_awarded: data.mission_xp_awarded,
        status: data.status
      });
      
      // Sumar solo aprobados o auto-aprobados
      if (data.approval_status === 'approved' || 
          (data.approval_status === null && data.status === 'completed')) {
        totalApproved += data.xp_earned || 0;
      }
      
      // Sumar recompensas de misión
      if (data.mission_xp_awarded) {
        totalMissionRewards += data.mission_xp_awarded;
      }
    });
    
    console.log('Total XP de tareas aprobadas:', totalApproved);
    console.log('Total XP de recompensas de misión:', totalMissionRewards);
    console.log('Total calculado:', totalApproved + totalMissionRewards);
  });
```

### Paso 3: Comparar con `xp_total`

La fórmula correcta debería ser:

```
xp_total = 
  Σ(xp_earned de progress aprobados) + 
  Σ(mission_xp_awarded) +
  Σ(XP manual otorgado)
```

---

## ✅ Recomendaciones

### 1. **Crear herramienta de auditoría**

Implementar un script o función administrativa que:
- Recalcule el `xp_total` desde cero sumando todos los progress aprobados
- Compare con el valor actual en el perfil
- Reporte discrepancias

```typescript
async function auditUserXP(userId: string) {
  const userDoc = await getDoc(doc(db, 'users', userId));
  const currentXP = userDoc.data()?.xp_total || 0;
  
  const progressDocs = await getDocs(query(
    collection(db, 'progress'),
    where('user_id', '==', userId)
  ));
  
  let calculatedXP = 0;
  progressDocs.forEach(doc => {
    const data = doc.data();
    const isApproved = data.approval_status === 'approved' || 
                       (data.approval_status === null && data.status === 'completed');
    
    if (isApproved) {
      calculatedXP += data.xp_earned || 0;
    }
    
    if (data.mission_xp_awarded) {
      calculatedXP += data.mission_xp_awarded;
    }
  });
  
  return {
    currentXP,
    calculatedXP,
    difference: currentXP - calculatedXP
  };
}
```

### 2. **Prevenir duplicaciones**

En `approveTask()` y `awardMissionReward()`, verificar que no se haya otorgado antes:

```typescript
async approveTask(progressId, ...) {
  const progress = await getDoc(doc(db, 'progress', progressId));
  
  // Verificar que no esté ya aprobado
  if (progress.data()?.approval_status === 'approved') {
    throw new Error('Esta tarea ya fue aprobada previamente');
  }
  
  // Continuar con la aprobación...
}
```

### 3. **Registrar historial de cambios de XP**

Crear una colección `xp_transactions` para tener un audit trail:

```typescript
interface XPTransaction {
  user_id: string;
  amount: number; // Positivo o negativo
  reason: 'task_approved' | 'task_rejected' | 'mission_reward' | 'manual';
  reference_id: string; // ID del progress o misión
  created_at: Timestamp;
  created_by: string; // ID del docente si aplica
}
```

### 4. **Implementar resta de XP en rechazos**

Si se desea que los rechazos resten XP (actualmente NO lo hacen):

```typescript
async rejectTask(progressId, ...) {
  const progress = await getDoc(doc(db, 'progress', progressId));
  const xpToRemove = progress.data()?.xp_earned || 0;
  
  await runTransaction(db, async (transaction) => {
    // Update progress
    transaction.update(doc(db, 'progress', progressId), {
      approval_status: 'rejected',
      // ...
    });
    
    // Decrementar XP del usuario
    if (xpToRemove > 0) {
      const userRef = doc(db, 'users', userId);
      transaction.update(userRef, {
        xp_total: increment(-xpToRemove),  // ← Resta XP
      });
    }
  });
}
```

---

## 📊 Resumen

El ranking **funciona correctamente** al mostrar `xp_total` del perfil del usuario. La discrepancia de 20 XP probablemente se debe a:

1. ✅ **Recompensa de misión completada** (+20 XP adicional al completar todas las tareas)
2. ✅ **XP manual otorgado por docente**
3. ⚠️ Posible error en flujo de aprobación/rechazo
4. ⚠️ Duplicación accidental de aprobaciones

**Acción recomendada:** Ejecutar el script de auditoría (cuando se corrijan los permisos) para identificar exactamente de dónde vienen los 20 XP adicionales.

---

## 🛠️ Script de Auditoría

El script `scripts/analyzeUserXP.ts` fue creado para este análisis. Requiere:
- Autenticación con Firebase Admin SDK (actualmente falla por permisos)
- O ejecutar desde la consola de Firebase directamente

```bash
# Ejecutar el script (requiere permisos admin)
npx tsx scripts/analyzeUserXP.ts DyNWaRkThJQORKEMOdBWuBb7RoX2
```

---

**Fecha del análisis:** Febrero 8, 2026  
**Analizado por:** GitHub Copilot  
**Usuario afectado:** DyNWaRkThJQORKEMOdBWuBb7RoX2

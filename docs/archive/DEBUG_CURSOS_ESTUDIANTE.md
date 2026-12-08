# 🔍 Guía de Debugging - Problema: Estudiante no ve cursos

## 📊 Estado Actual Verificado

### ✅ Datos en Firebase (Verificado)
- **Estudiantes en Firestore:** 2
  - `6rV4DDl5eLeDZP9R9Fye` - eduavibo@gmail.com (eduavi)
  - `c1B6oIGNztm2occFoJwy` - frideldevmobile@gmail.com

- **Cursos en Firestore:** 2
  - Ambos cursos están en el world: `qBE718MdW7H73ULjdcxh`
  - Ambos cursos están activos
  - Ambos tienen el mismo nombre: "Ingenieria de Sistemas"

### ✅ Relación Verificada
- El estudiante eduavi está en el mismo mundo que los cursos
- Los cursos están activos
- **DEBERÍA** ver los 2 cursos

---

## 🐛 Pasos para Identificar el Problema

### 1. Abrir el Navegador
```
http://localhost:5173
```

### 2. Abrir la Consola de Desarrollo
- Presiona **F12** o **Ctrl+Shift+I**
- Ve a la pestaña **Console**

### 3. Iniciar Sesión como Estudiante
- Email: `eduavibo@gmail.com`
- Observa los logs en la consola

### 4. Ir a la Página de Cursos
- Click en "Cursos" en el menú lateral
- **OBSERVA ATENTAMENTE los logs en la consola**

---

## 📋 Logs Esperados (Si Todo Funciona Bien)

```
🔍 CursosDisponibles: Cargando cursos para: [UID]
📧 CursosDisponibles: Email del usuario: eduavibo@gmail.com
👤 CursosDisponibles: Datos del estudiante: {id: "6rV4DDl5eLeDZP9R9Fye", ...}
📚 CursosDisponibles: Cursos totales: 2
🌍 CursosDisponibles: Cursos del mundo: 2 [Array con 2 cursos]
✓ Curso "Ingenieria de Sistemas" - Inscrito: false
✓ Curso "Ingenieria de Sistemas" - Inscrito: false
✅ CursosDisponibles: Cursos enriquecidos: 2
📋 CursosDisponibles: Datos completos: [Array con 2 cursos]
```

---

## ❌ Posibles Errores y Soluciones

### Error 1: "NO se encontró el perfil del estudiante en Firestore"

**Log:**
```
❌ CursosDisponibles: NO se encontró el perfil del estudiante en Firestore
   UID buscado: [algún UID]
```

**Causa:** El UID de Firebase Authentication no coincide con ningún documento en Firestore.

**Solución:**
1. Verifica que el UID que aparece en el log coincida con uno de estos:
   - `6rV4DDl5eLeDZP9R9Fye`
   - `c1B6oIGNztm2occFoJwy`

2. Si NO coincide:
   ```bash
   # Verificar UIDs en Firebase
   cd /mnt/DATOS/Proyectos/merakisys/kairos
   npx tsx scripts/debugEnrollments.ts
   ```

3. **SOLUCIÓN TEMPORAL:** Crear el perfil manualmente
   - Ve a Firebase Console
   - Authentication → Encuentra el usuario
   - Copia su UID
   - Firestore → users → Crea documento con ese UID como ID

---

### Error 2: "Cursos del mundo: 0"

**Log:**
```
📚 CursosDisponibles: Cursos totales: 2
🌍 CursosDisponibles: Cursos del mundo: 0 []
```

**Causa:** El `world_id` del estudiante no coincide con el `world_id` de los cursos.

**Solución:**
1. Verifica el `world_id` del estudiante en el log
2. Debe ser: `qBE718MdW7H73ULjdcxh`
3. Si es diferente, actualiza en Firestore:
   ```
   Firestore → users → [UID del estudiante] → world_id
   ```

---

### Error 3: No aparece ningún log

**Causa:** El componente no se está ejecutando o hay un error de JavaScript.

**Solución:**
1. Revisa la pestaña **Console** del navegador para errores en rojo
2. Revisa la pestaña **Network** para ver si las peticiones a Firebase fallan
3. Cierra sesión y vuelve a iniciar sesión

---

## 🔧 Comandos de Verificación Rápida

### Verificar datos en Firebase
```bash
cd /mnt/DATOS/Proyectos/merakisys/kairos

# Ver estudiantes
npx tsx scripts/debugEnrollments.ts

# Ver mundos
npx tsx scripts/debugWorlds.ts

# Ver cursos y relación con mundos
npx tsx -e "
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';

const app = initializeApp({
  apiKey: 'AIzaSyAWu4Zs-OHMJng_Pt1qfYMYfRNGKjaEIok',
  projectId: 'kairos-bcc81'
});

const db = getFirestore(app);

getDocs(collection(db, 'users')).then(snap => {
  console.log('👥 Estudiantes:');
  snap.docs.filter(d => d.data().role === 'estudiante').forEach(d => {
    console.log('  ', d.id, '-', d.data().email, '- World:', d.data().world_id);
  });
});

getDocs(collection(db, 'courses')).then(snap => {
  console.log('\\n📚 Cursos:');
  snap.docs.forEach(d => {
    console.log('  ', d.id, '-', d.data().name, '- World:', d.data().world_id);
  });
});
"
```

---

## 🎯 Acción Inmediata

**AHORA MISMO, haz esto:**

1. ✅ Servidor está corriendo en http://localhost:5173
2. ✅ Abre el navegador en esa URL
3. ✅ Abre la consola (F12)
4. ✅ Inicia sesión como estudiante
5. ✅ Ve a "Cursos"
6. ✅ **Copia TODOS los logs que aparezcan en la consola**
7. ✅ Pega los logs aquí para que pueda analizar el problema exacto

---

## 💡 Cambios Implementados

He agregado:

1. **Logs detallados** en `CursosDisponibles.tsx`:
   - UID del usuario autenticado
   - Email del usuario
   - Datos del perfil de Firestore
   - Número de cursos totales
   - Número de cursos del mundo
   - Estado de inscripción de cada curso

2. **Mensaje de error visual** cuando no hay cursos:
   - Aparece en pantalla (no solo en consola)
   - Explica posibles causas
   - Botón para recargar

3. **Validación temprana**:
   - Detecta si el perfil no existe
   - Muestra error específico en consola

---

## 📱 Siguiente Paso

**Copia y pega los logs de la consola del navegador aquí** para que pueda ver exactamente qué está fallando.

# 🔧 Guía de Solución de Problemas - Sistema de Inscripciones

## 📋 Problema Actual Detectado

### Estado Actual del Sistema
✅ **Estudiante registrado:** 1 estudiante (eduavi - eduavibo@gmail.com)  
✅ **Cursos creados:** 2 cursos de "Ingenieria de Sistemas"  
❌ **Inscripciones:** 0 (La colección `enrollments` está vacía)

### ¿Por qué no aparecen estudiantes inscritos?

**Causa:** El estudiante se registró en el sistema pero **NO se ha inscrito en ningún curso**.

El sistema tiene dos formas de inscribir estudiantes:

1. **Auto-inscripción del estudiante** (desde su interfaz)
2. **Inscripción por el docente** (desde gestión de estudiantes)

Ninguna de estas acciones se ha realizado todavía.

---

## 🚀 Soluciones

### Opción 1: Inscripción desde el Estudiante

**Pasos:**
1. Inicia sesión como estudiante (`eduavibo@gmail.com`)
2. Ve al menú lateral → **Cursos**
3. Verás la lista de cursos disponibles
4. Click en el botón **"Inscribirse"** en el curso deseado
5. Confirma la inscripción

**Logs a observar en consola del navegador:**
```
🔍 CursosDisponibles: Cargando cursos para: [userId]
👤 CursosDisponibles: Datos del estudiante: {...}
📚 CursosDisponibles: Cursos totales: 2
🌍 CursosDisponibles: Cursos del mundo: 2
✓ Curso "Ingenieria de Sistemas" - Inscrito: false
📝 Inscribiendo estudiante: [userId] en curso: [courseId]
✅ Inscripción exitosa
```

---

### Opción 2: Inscripción desde el Docente

**Pasos:**
1. Inicia sesión como docente
2. Ve a **Cursos** → Selecciona un curso
3. Click en el botón **"Gestionar Estudiantes"** (botón morado)
4. Verás la lista de estudiantes disponibles
5. Click en el botón ➕ junto al estudiante que quieres inscribir
6. O usa el botón **"Inscribir Todos"** para inscripción masiva

**Logs a observar en consola del navegador:**
```
🔍 CourseStudents: Cargando datos para curso: [courseId]
📚 CourseStudents: Datos del curso: {...}
👤 CourseStudents: Datos del docente: {...}
👥 CourseStudents: Estudiantes del mundo encontrados: 1
✅ CourseStudents: IDs de estudiantes inscritos: []
📝 Inscribiendo estudiante: [studentId] en curso: [courseId]
✅ Estudiante inscrito exitosamente
```

---

## 🔍 Verificación Manual

### Script de Verificación

Ejecuta este comando para verificar el estado actual:

```bash
npx tsx scripts/debugEnrollments.ts
```

**Salida esperada después de inscribir:**
```
📈 Total de documentos en "enrollments": 1

📋 Inscripciones encontradas:
1. ID: [enrollmentId]
   Usuario ID: 6rV4DDl5eLeDZP9R9Fye
   Curso ID: [courseId]
   Activo: ✅
   Fecha: [timestamp]
```

---

## ⚠️ Problemas Adicionales Detectados

### 1. Cursos Duplicados
Tienes **2 cursos con el mismo nombre**: "Ingenieria de Sistemas"

**IDs:**
- `7PwjmOgb0NeBcMDkI3wN`
- `ybFbQg6FTj8pf5aYuGwr`

**Recomendación:** 
- Elimina o renombra uno de ellos desde el panel de docente
- Esto evitará confusión para los estudiantes

---

## 📊 Flujo Completo del Sistema

### Registro → Inscripción → Uso

```
1. REGISTRO
   ├─ Estudiante se registra
   ├─ Selecciona su mundo (DCT- UCBTJA)
   └─ Cuenta creada en Firebase Auth + users collection

2. INSCRIPCIÓN (Falta este paso ⚠️)
   ├─ Opción A: Estudiante → Cursos → Inscribirse
   ├─ Opción B: Docente → Curso → Gestionar Estudiantes → Inscribir
   └─ Se crea registro en collection 'enrollments'

3. USO
   ├─ Estudiante ve misiones del curso
   ├─ Completa tareas
   ├─ Gana XP
   └─ Aparece en rankings
```

---

## 🧪 Pruebas Recomendadas

### 1. Prueba de Inscripción del Estudiante
```bash
# Terminal 1: Iniciar servidor
npm run dev

# Navegador: Abrir consola de desarrollo (F12)
# Login como estudiante
# Ir a Cursos
# Click en "Inscribirse"
# Observar logs en consola
```

### 2. Verificar Inscripción
```bash
# Terminal 2: Ejecutar script
npx tsx scripts/debugEnrollments.ts
```

### 3. Prueba desde Docente
```bash
# Navegador: Login como docente
# Ir a curso específico
# Click en "Gestionar Estudiantes"
# Inscribir estudiante
# Verificar con script
```

---

## 🐛 Debugging Adicional

### Si el botón de inscripción no funciona:

1. **Verifica la consola del navegador** para errores
2. **Verifica permisos de Firebase** (Firestore Rules)
3. **Verifica que el estudiante y curso estén en el mismo mundo**

### Firestore Rules Necesarias

Asegúrate de que las reglas de Firestore permitan crear documentos en `enrollments`:

```javascript
// Firestore Rules
match /enrollments/{enrollmentId} {
  // Permitir que estudiantes se inscriban
  allow create: if request.auth != null 
    && request.resource.data.user_id == request.auth.uid;
  
  // Permitir que docentes inscriban estudiantes
  allow create: if request.auth != null 
    && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'docente';
  
  // Permitir lectura
  allow read: if request.auth != null;
  
  // Permitir eliminación
  allow delete: if request.auth != null;
}
```

---

## 📞 Próximos Pasos

1. ✅ **Completar inscripción** usando una de las dos opciones
2. ✅ **Verificar** con el script de debug
3. ✅ **Eliminar** o renombrar curso duplicado
4. ✅ **Probar** flujo completo de misiones

---

## 📝 Logs de Debug Implementados

Todos los componentes ahora tienen logs detallados:

- `CursosDisponibles.tsx`: Logs de carga y inscripción
- `CourseStudents.tsx`: Logs de gestión de estudiantes
- `enrollment.service.ts`: Logs de operaciones (pueden agregarse)

**Para ver los logs:** Abre la consola del navegador (F12 → Console)

---

## ✨ Sistema Funcionando Correctamente

Una vez que inscribas al estudiante, el sistema debería:

✅ Mostrar el estudiante en "Gestionar Estudiantes"  
✅ Mostrar el curso como "inscrito" para el estudiante  
✅ Permitir al estudiante ver las misiones del curso  
✅ Registrar progreso y XP correctamente  
✅ Incluir al estudiante en rankings del curso

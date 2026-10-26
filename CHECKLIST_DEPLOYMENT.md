# ✅ CHECKLIST DE DEPLOYMENT - Firestore Security Rules

**Proyecto:** Kairos (kairos-bcc81)  
**Fecha:** 2026-02-08  
**Ejecutor:** ___________________  
**Inicio:** ___:___  **Fin:** ___:___

---

## 📋 PRE-DEPLOYMENT

### Preparación del Ambiente
- [ ] Sistema anunciado en mantenimiento ✅
- [ ] Usuarios notificados ✅
- [ ] Equipo disponible para soporte
- [ ] Ventana de mantenimiento confirmada (_____ horas)

### Herramientas y Acceso
- [ ] Firebase CLI instalado (`firebase --version`)
- [ ] Autenticado en Firebase (`firebase login`)
- [ ] Proyecto configurado (`firebase use kairos-bcc81`)
- [ ] Permisos de admin verificados
- [ ] Acceso a Firebase Console confirmado

### Backups
- [ ] Backup de `firestore.rules` creado
- [ ] Reglas de producción descargadas
- [ ] Directorio `backups/firestore-rules/` existe
- [ ] Timestamp del backup: __________________

### Testing Preparado
- [ ] Scripts de testing con permisos de ejecución
- [ ] Token de estudiante obtenido
- [ ] TEST_USER_ID configurado: __________________
- [ ] STUDENT_TOKEN configurado (✓ verificado)
- [ ] TEST_WORLD_ID configurado: __________________

---

## 🧪 TESTING BASELINE

### Confirmar Vulnerabilidades Actuales
- [ ] Script `test-firestore-rules.sh` ejecutado
- [ ] ❌ Test "NO puede cambiar role" → FALLÓ (confirma vulnerabilidad)
- [ ] ❌ Test "NO puede leer otros usuarios" → FALLÓ (confirma vulnerabilidad)
- [ ] ❌ Test "NO puede listar progreso" → FALLÓ (confirma vulnerabilidad)
- [ ] Vulnerabilidades confirmadas: ____ de 4

**Notas de Baseline:**
```
___________________________________________________________
___________________________________________________________
___________________________________________________________
```

---

## 🔧 PREPARACIÓN DE REGLAS

### Validación de Reglas Nuevas
- [ ] Archivo `firestore.rules.SECURE` existe
- [ ] Diferencias revisadas (`diff firestore.rules firestore.rules.SECURE`)
- [ ] Funciones helper verificadas (isAdmin, isDocente, notUpdatingProtectedFields)
- [ ] Backup adicional creado (`firestore.rules.OLD`)

### Sintaxis
- [ ] Reglas copiadas (`cp firestore.rules.SECURE firestore.rules`)
- [ ] Sintaxis validada (`firebase firestore:rules:validate`)
- [ ] ✅ Resultado: Rules are valid

**Estado de Reglas:**
```
Archivo actual: firestore.rules
Última modificación: __________________
Tamaño: ________ bytes
```

---

## 🚀 DEPLOYMENT

### Confirmación Final
- [ ] Equipo notificado del deployment
- [ ] Todos los backups verificados
- [ ] Plan de rollback revisado
- [ ] Confirmación verbal/escrita recibida: ☐ SÍ

### Ejecución
- [ ] Comando ejecutado: `firebase deploy --only firestore:rules`
- [ ] Deployment completado sin errores
- [ ] Hora de deployment: ___:___
- [ ] Mensaje de éxito visualizado

**Output del Deployment:**
```
___________________________________________________________
___________________________________________________________
___________________________________________________________
```

---

## ✅ VALIDACIÓN POST-DEPLOYMENT

### Tests Automatizados
- [ ] Esperados 10 segundos para propagación
- [ ] Script `test-firestore-rules.sh` re-ejecutado
- [ ] ✅ Test "NO puede cambiar role" → PASÓ
- [ ] ✅ Test "NO puede leer otros usuarios" → PASÓ
- [ ] ✅ Test "NO puede listar progreso" → PASÓ
- [ ] ✅ Test "NO puede modificar worlds" → PASÓ
- [ ] Tests pasados: ____ de ____

**Resultado de Tests:**
- ✅ TODOS PASARON (continuar) ☐
- ❌ ALGUNOS FALLARON (rollback) ☐

### Firebase Console
- [ ] Rules actualizadas en: https://console.firebase.google.com/project/kairos-bcc81/firestore/rules
- [ ] Timestamp de actualización verificado: __________________
- [ ] Funciones helper visibles en las reglas
- [ ] Sin errores de sintaxis en consola

---

## 🧪 TESTING FUNCIONAL

### Como Estudiante
- [ ] Login exitoso
- [ ] Dashboard carga correctamente
- [ ] Cursos visibles
- [ ] Progreso propio visible
- [ ] Inscripción a curso funciona
- [ ] Actualizar perfil (nombre) funciona
- [ ] Sindicato visible (si aplica)

### Como Docente (si aplica)
- [ ] Login exitoso
- [ ] Estudiantes visibles
- [ ] Progreso de estudiantes visible
- [ ] Aprobar tarea funciona
- [ ] Crear/editar misión funciona

### Como Admin (si aplica)
- [ ] Login exitoso
- [ ] Todos los usuarios visibles
- [ ] Gestión de mundos funciona
- [ ] Aprobación de docentes funciona
- [ ] Gestión de cursos funciona

**Problemas Encontrados:**
```
___________________________________________________________
___________________________________________________________
___________________________________________________________
```

---

## 📊 MONITOREO

### Logs en Tiempo Real
- [ ] Logs monitoreados: `firebase firestore:logs`
- [ ] Sin errores críticos detectados
- [ ] PERMISSION_DENIED solo en operaciones bloqueadas (esperado)
- [ ] Sin errores en operaciones legítimas

### Métricas en Firebase Console
- [ ] URL abierta: https://console.firebase.google.com/project/kairos-bcc81/firestore/usage
- [ ] Lecturas/segundo: ________ (normal ☐ / anormal ☐)
- [ ] Escrituras/segundo: ________ (normal ☐ / anormal ☐)
- [ ] Errores de permisos: ________ % (< 5% ☐ / > 5% ☐)

### Testing con Usuarios Reales
- [ ] Usuario 1: __________________ → Resultado: ______
- [ ] Usuario 2: __________________ → Resultado: ______
- [ ] Usuario 3: __________________ → Resultado: ______
- [ ] Feedback recibido: (sin problemas ☐ / con problemas ☐)

**Notas de Monitoreo:**
```
___________________________________________________________
___________________________________________________________
___________________________________________________________
```

---

## 🔄 DECISIÓN: CONTINUAR O ROLLBACK

### Criterios de Éxito
- [ ] ✅ Tests automatizados: TODOS PASARON
- [ ] ✅ Tests funcionales: SIN ERRORES
- [ ] ✅ Monitoreo: MÉTRICAS NORMALES
- [ ] ✅ Usuarios reales: SIN PROBLEMAS

### Decisión Final
- [ ] ✅ **ÉXITO** - Continuar con deployment
- [ ] ❌ **ROLLBACK** - Restaurar estado anterior

**Si ROLLBACK, razón:**
```
___________________________________________________________
___________________________________________________________
```

**Ejecutor de Rollback:** __________________  
**Hora de Rollback:** ___:___

---

## 📝 POST-DEPLOYMENT

### Documentación
- [ ] Deployment documentado en `backups/deployment_info_XXX.txt`
- [ ] Problemas (si aplica) documentados
- [ ] Lecciones aprendidas registradas

### Git
- [ ] Cambios committeados
- [ ] Commit message descriptivo
- [ ] Push al repositorio remoto (opcional)

### Comunicación
- [ ] Equipo notificado del éxito/rollback
- [ ] Usuarios notificados (sistema disponible)
- [ ] Documentación actualizada

### Limpieza
- [ ] Archivos temporales eliminados
- [ ] Backups conservados
- [ ] Scripts de testing conservados para futuro

---

## 📅 SEGUIMIENTO

### Monitoreo Continuo
- [ ] **Día 1 (hoy):** Monitoreo cada 2 horas durante 8h
- [ ] **Día 2:** Revisión de métricas de 24h
- [ ] **Día 3:** Revisión de logs acumulados
- [ ] **Semana 1:** Revisión semanal de incidentes

### Próximos Pasos
- [ ] Planificar Fase 2: Custom Claims (semana ____)
- [ ] Planificar Fase 3: App Check (semana ____)
- [ ] Agendar pentest de validación (fecha: __________)
- [ ] Revisar necesidad de colección `user_profiles`

---

## 📊 MÉTRICAS FINALES

### Vulnerabilidades Corregidas
- ✅ Escalamiento de privilegios: ☐ BLOQUEADO
- ✅ Fuga de PII: ☐ BLOQUEADA
- ✅ Lectura cross-user progreso: ☐ BLOQUEADA
- ✅ Modificación de worlds: ☐ BLOQUEADA

### Tiempo de Ejecución
- Inicio: ___:___
- Fin: ___:___
- **Duración Total:** _____ horas _____ minutos

### Resultado General
- ☐ ✅ **ÉXITO TOTAL** - Sin problemas
- ☐ ⚠️ **ÉXITO CON OBSERVACIONES** - Problemas menores resueltos
- ☐ ❌ **ROLLBACK EJECUTADO** - Requiere revisión

---

## ✍️ FIRMAS Y APROBACIONES

**Ejecutor del Deployment:**  
Nombre: ____________________________  
Firma: ____________________________  
Fecha: ____________________________

**Supervisor/Revisor:**  
Nombre: ____________________________  
Firma: ____________________________  
Fecha: ____________________________

**Aprobación Final:**  
Nombre: ____________________________  
Firma: ____________________________  
Fecha: ____________________________

---

## 📎 ANEXOS

### Archivos Generados
- `backups/firestore-rules/firestore.rules.BACKUP_XXXX`
- `backups/deployment_info_XXXX.txt`
- `firestore.rules` (actualizado)

### Referencias
- [INICIO_RAPIDO.md](INICIO_RAPIDO.md) - Guía rápida
- [GUIA_DEPLOYMENT_SEGURO.md](GUIA_DEPLOYMENT_SEGURO.md) - Guía detallada
- [ANALISIS_SEGURIDAD_KAIROS.md](ANALISIS_SEGURIDAD_KAIROS.md) - Análisis completo

---

**Versión del Checklist:** 1.0  
**Última actualización:** 2026-02-08  
**Uso:** Imprimir o marcar digitalmente durante el deployment

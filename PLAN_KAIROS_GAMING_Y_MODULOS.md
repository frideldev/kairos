# Plan de evolución de Kairos: Gaming, cursos y gestión de estudiantes

## Propósito

Este documento consolida el plan funcional y técnico para ampliar Kairos con:

- **Kairos Gaming**, un espacio de dinámicas didácticas seleccionables por el docente.
- Dos categorías de mundo: **Educativo** y **Emprendimiento**, con experiencias diferenciadas sin hacer que cada usuario clasifique su mundo al registrarse.
- **Teams**, la evolución de los actuales sindicatos, con equipos y puntuación por curso.
- Valores de evaluación configurables por curso para el tablero de soft skills.
- Un tablero de emprendimiento que presenta el resultado configurado como **Termómetro emprendedor**.
- Configuración de módulos disponibles en cada curso.
- Flujos de ingreso de estudiantes y docentes mediante invitación, sin selección libre de mundo ni de categoría.
- Administración centralizada de estudiantes y membresías.
- Reglas de puntuación, seguridad, migración y pruebas para desplegar estos cambios con confianza.

El documento sirve como base para iniciar la construcción por fases. No implica que las funcionalidades descritas ya estén implementadas.

## Diagnóstico del sistema actual

Kairos es una aplicación React y TypeScript que utiliza Firebase Authentication y Cloud Firestore. La interfaz, rutas, servicios, tipos y reglas de Firestore están definidos en el repositorio. No se encontró un sistema genérico de plugins ni un comando de pruebas automatizadas declarado en `package.json`.

### Cursos, módulos y valores

- El formulario de curso del docente actualmente recoge nombre, descripción y estado activo.
- El tipo `Course` declara `course_values`, pero no se encontró una configuración operativa conectada al formulario ni al tablero.
- Las secciones de la aplicación se implementan con rutas y componentes fijos. No hay una configuración uniforme de módulos activos por curso.
- El tablero de soft skills y sus cálculos conocen categorías fijas: Puntualidad, Innovación, Resiliencia, Responsabilidad y Pro-actividad.
- La maestría y la nota calculada se apoyan en esas categorías y en umbrales definidos en código. Hacer configurables los valores requiere adaptar el cálculo y la presentación, no solo agregar un campo al formulario.
- Puntualidad está conectada a la asistencia QR. Debe seguir siendo un valor reservado del sistema y no una categoría manual que el docente pueda crear o modificar.

### Bitácora, asignación y racha

- El formulario docente de Bitácora mantiene una lista fija de ocho valores y elige Responsabilidad por defecto; no obtiene las opciones de la configuración del curso.
- Las micro-misiones de Bitácora se consultan por curso y fecha, sin un público asignado: hoy se ofrecen a todos los estudiantes que acceden al curso.
- El formulario de misiones de etapa sí muestra una selección de todos o algunos estudiantes, pero carga estudiantes del mundo (no la matrícula del curso) y no guarda esa selección: el propio guardado aún tiene un TODO para implementar las asignaciones.
- Los tipos de misión y tarea no contienen destinatarios ni alcance de asignación; las tareas tampoco tienen un selector propio. Por tanto, la selección visible no produce una asignación funcional y no permite restringir la visibilidad o entrega por alumno.
- La racha almacena un único `streak_data` en el perfil del usuario y registra disparadores fijos (`qr`, `daily_mission`, `mission_delivery`). El servicio recibe el curso, pero la racha no queda separada por curso; los hitos de Bitácora están conectados a Responsabilidad en código. No hay configuración docente para escoger qué valor del curso alimenta la racha.

### Equipos y XP

- Existe la colección `syndicates`, pantallas para docentes y estudiantes y un campo de XP de equipo.
- La navegación de estudiantes a sindicatos está comentada.
- La gestión docente incluye operaciones incompletas, entre ellas agregar y mostrar miembros.
- La pertenencia se guarda hoy mediante `syndicate_id` en el perfil global del usuario, aunque los equipos se crean desde un curso. Esto no representa de forma adecuada equipos independientes por curso.
- El XP personal se acumula en `users.xp_total`; los rankings existentes consumen ese total. El XP de sindicato se acumula por separado en `syndicates.total_xp`.
- Las reglas actuales de Firestore permiten cambios amplios en varias colecciones y no son todavía un control suficiente para puntuación competitiva, invitaciones o membresías.

### Registro y administración de estudiantes

- Registro por correo y perfil incompleto de Google permiten al usuario escoger rol y mundo.
- El perfil guarda un `world_id` y rol, mientras que las inscripciones a cursos viven en `enrollments`.
- El docente puede inscribir alumnos que ya aparecen como estudiantes de su mundo. No hay un flujo de invitación que una directamente registro, mundo y curso.
- Según el flujo actual reportado, al ingresar el estudiante puede ver todos los cursos del mundo, aunque no haya sido invitado ni inscrito en ellos. La lista de cursos no debe deducirse solo del `world_id`: el acceso debe limitarse a los cursos con invitación aceptada y matrícula vigente.
- La administración tiene secciones de docentes, cursos y mundos, pero no una vista global para corregir las membresías de estudiantes.
- Hay flujos que buscan perfiles por correo. Para soportar varios mundos con una misma cuenta, la identidad debe basarse en el UID de Firebase y las asociaciones deben modelarse como membresías.
- Firebase Authentication debe conservar una cuenta por identidad/correo. No se deben crear cuentas duplicadas para permitir participación en más de un mundo.

## Principios de diseño

1. **Configuración por curso:** módulos, valores, Teams y dinámicas se habilitan en el curso donde se usarán.
2. **Plugins con comportamiento controlado:** Admin puede habilitar plugins disponibles y el docente personalizar su nombre e instancia; el flujo y el esquema siguen definidos en código. No se ejecuta código arbitrario almacenado en Firestore.
3. **Identidad única, muchas membresías:** una cuenta autenticada puede pertenecer a varios mundos y cursos sin duplicarse.
4. **Mundo asignado por contexto:** el estudiante no elige un mundo durante el registro cuando llega mediante invitación.
5. **Puntuación explicable:** cada otorgamiento, deducción y corrección tiene motivo, autor, fecha, contexto y registro auditable.
6. **Permisos verificados en el servidor:** ocultar un botón o una ruta no reemplaza reglas de Firestore y validaciones de backend.
7. **Compatibilidad gradual:** los datos actuales de usuarios, cursos, sindicatos, XP e inscripciones deben conservarse durante migraciones.
8. **Activación gradual y reversible:** mantener el comportamiento actual hasta que los cursos nuevos o migrados estén configurados y probados.
9. **Categoría definida por el mundo:** cada mundo pertenece a Educativo o Emprendimiento; la invitación y la membresía aportan el contexto. Ni estudiantes ni docentes deben escoger o asignar esa categoría durante el registro.
10. **Reglas compartidas, presentación contextual:** ambos tipos de mundo reutilizan identidad, cursos, invitaciones, permisos y actividades comunes. Emprendimiento cambia la presentación del indicador principal, no duplica el sistema de puntuación ni altera por sí solo las autorizaciones.

## Fases de construcción

### Fase 0 — Cerrar reglas de producto y datos

**Objetivo:** resolver las decisiones que cambian el modelo de datos o los cálculos antes de implementarlos.

**Decisiones cerradas:**

- Cada mundo es Educativo o de Emprendimiento. La categoría pertenece al mundo, no al usuario; cambiarla será una operación administrativa excepcional. Una cuenta puede pertenecer a varios mundos, pero conserva un único rol global; una invitación de rol distinto se rechaza.
- Las altas de estudiantes y docentes se realizan mediante invitación. Admin invita docentes a un mundo; cada docente obtiene un espacio privado dentro de ese mundo y crea allí los cursos que necesite. Admin o el docente propietario invitan estudiantes a cursos concretos; aceptar no concede acceso a otros cursos ni permite cambiar el rol global. La aceptación crea o reactiva de forma idempotente las membresías y matrículas correspondientes.
- Un docente puede pertenecer a varios mundos con la misma cuenta y dispone de un espacio privado separado en cada mundo. Solo ve y administra sus propios cursos; Admin puede administrar todos los espacios del mundo. Los estudiantes solo ven los cursos con matrícula activa.
- El docente gestiona el roster de sus cursos: ve únicamente estudiantes matriculados, puede invitar estudiantes por correo al curso y puede retirar su matrícula con motivo y auditoría, conservando el historial. No puede retirar al estudiante del mundo ni afectar sus matrículas en otros cursos. Admin conserva la administración global de membresías de mundo y puede intervenir en cualquier matrícula.
- Admin mantiene un catálogo común de al menos diez valores, clasificados por nivel/edad. El docente selecciona los valores disponibles para su curso y no crea valores propios. Puntualidad es reservado y depende de QR; Responsabilidad siempre está disponible para acreditar misiones.
- Para la evaluación educativa, el docente configura un peso positivo y una meta para cada valor activo. Cada valor se normaliza a 0–100 como `min(acumulado/meta, 1) × 100`; el resultado del curso es el promedio ponderado. El promedio conserva decimales. Admin configura tablas comunes de nota y maestría en escala 0–100, con rangos contiguos, sin huecos ni solapamientos, y puede aprobar excepciones por curso. La configuración vigente se aplica desde su fecha; cada evaluación histórica conserva la configuración con la que se calculó.
- Emprendimiento presenta el Termómetro emprendedor, no el nivel de maestría. Su cálculo y umbrales son los establecidos en la sección de la Fase 5; no reutiliza la tabla de nota ni la de maestría.
- Los rankings son por curso. El ranking de Teams es independiente; cada instancia de Gaming declara los destinos permitidos para su puntuación. Para Auditoría Competitiva se especifican el destino y reparto en la sección de la Fase 8.
- La racha es por curso. Bitácora usa valores activos del curso y su configuración indica qué valor alimenta la racha; la actividad se guarda en `user_streaks/{userId}_{courseId}`.
- Actividades nuevas y existentes se dirigen al curso completo por defecto. Bitácora, misiones y tareas pueden asignarse a estudiantes o Teams. Una tarea hereda el público de su misión y puede reducirlo, nunca ampliarlo. Si cambia la audiencia, quienes dejan de ser destinatarios conservan solo lectura de su historial/entrega; las entregas existentes no se borran. En actividades dirigidas a un Team, la membresía vigente determina el acceso; quienes se incorporan ven la actividad y quienes salen conservan solo su historial.
- Teams son por curso. El docente crea y asigna equipos, establece el cupo máximo y aprueba altas, cambios y salidas. Un estudiante puede proponer un Team y sus integrantes para aprobación; cada estudiante pertenece como máximo a un Team activo por curso. La historia y los datos anteriores se conservan al cambiar la membresía.
- En Auditoría Competitiva cada equipo auditado tiene exactamente un Team auditor asignado por el docente. El flujo, resultados y XP aprobados están especificados en la Fase 8.
- No se habilita XP automático de Gaming desde el cliente. En v4, solo el docente autorizado puede cerrar la instancia y registrar el evento inmutable de puntuación, protegido por reglas de Firestore; los estudiantes no escriben puntuaciones ni saldos. No se incorporan Cloud Functions u otro backend con coste recurrente para este flujo.
- Los módulos pueden configurarse por curso, pero desactivarlos no elimina el historial ni permite saltarse controles de autenticación, matrícula o autorización.

**Entregables:**

- Especificación funcional de los flujos de registro, configuración y auditoría.
- Modelo inicial de membresías, Teams, módulos, valores, sesiones de Gaming y eventos XP.
- Tabla de estados y transiciones para el plugin inicial.
- Reglas de XP y ranking verificables con ejemplos numéricos.

**Criterio de aceptación:** las decisiones anteriores determinan pertenencia, invitaciones, evaluación, asignaciones, Teams, puntuación y permisos; los ejemplos numéricos y las transiciones de Auditoría Competitiva quedan recogidos en la Fase 8.

### Fase 0.5 — Landing pública y actualización visual

**Objetivo:** presentar Kairos a quienes aún no han iniciado sesión, explicar su propuesta de valor y dar una primera impresión actualizada sin rediseñar toda la aplicación.

**Landing pública:**

- Crear una página de inicio pública, responsive y en español que explique qué es Kairos, para quién está pensado y qué ofrece a docentes, estudiantes e instituciones.
- Presentar las capacidades existentes y las nuevas solo cuando estén disponibles; no anunciar como terminadas funciones que sigan en desarrollo.
- Incluir llamadas a la acción claras para iniciar sesión o solicitar/usar una invitación. No se ofrecen altas públicas con selección libre de rol o mundo.
- Añadir secciones concisas de beneficios, funciones principales, flujo de uso y preguntas frecuentes/contacto si se confirma su contenido.
- Mantener `/login` como ruta directa y accesible desde la landing.
- Cambiar la ruta raíz pública para mostrar la landing cuando no hay sesión y dirigir a la experiencia autenticada adecuada cuando sí la hay; proteger las rutas de aplicación como hoy.
- Actualizar el idioma y los metadatos básicos del documento HTML: español, título descriptivo, descripción y favicon de Kairos.

**Actualización visual acotada:**

- Hacer un inventario visual de las pantallas y componentes usados por Admin, docentes y estudiantes; revisar de forma explícita las pantallas donde el tema oscuro está incompleto, tiene texto/superficies ilegibles o conserva colores del tema claro.
- Aplicar una línea visual coherente a toda la aplicación: paleta y roles semánticos de color, tipografía y escala tipográfica comunes, jerarquía visual, espaciado, radios, bordes, sombras, estados de foco, botones, tarjetas, formularios, tablas y navegación.
- Centralizar la paleta, tipografías, escalas y demás decisiones reutilizables como tokens y estilos compartidos en la hoja global existente (`index.css`) o en hojas compartidas claramente organizadas. Las pantallas deben consumir esos tokens/componentes en vez de repetir colores, fuentes y reglas visuales hardcodeadas o estilos inline.
- Evitar crear una hoja monolítica difícil de mantener: centralizar los valores y patrones compartidos, permitiendo hojas modulares por componente solo cuando sigan usando los mismos tokens y no introduzcan sistemas visuales paralelos.
- Reemplazar gradualmente estilos hardcodeados existentes que contradigan el sistema común, empezando por los defectos de tema oscuro, colores y tipografía; evitar cambios funcionales o rediseños innecesarios de las pantallas.
- Mantener la identidad reconocible de Kairos y comprobar por pantalla los temas claro y oscuro, estados interactivos y estados vacíos/error/carga donde aplique.
- Respetar contraste accesible, movimiento reducido, navegación por teclado, foco visible, lectores de pantalla y tamaños adecuados para móvil.
- Revisar todas las pantallas en un proceso por lotes; validar primero una muestra representativa y usarla para fijar los tokens/componentes antes de extender el sistema, y después verificar que no queden vistas críticas con el modo oscuro o estilos fuera del sistema.

**Criterio de aceptación:** la landing orienta a usuarios no autenticados y las rutas autenticadas mantienen su comportamiento; las pantallas principales de Admin, docente y estudiante presentan una interfaz coherente en móvil y escritorio, en tema claro y oscuro; tipografía y colores provienen del sistema compartido; no quedan estilos hardcodeados conocidos que causen inconsistencias o defectos visuales; y se respetan contraste, teclado y foco visible.

**Estado de implementación — 24 de octubre de 2026:** completada la landing pública, la entrada raíz condicional para visitantes/autenticados, los metadatos en español y la base visual compartida para claro/oscuro. Se añadieron estados oscuros para superficies y colores semánticos, foco visible y movimiento reducido; se mejoraron el menú móvil y sus controles de teclado, y se habilitó desplazamiento horizontal accesible en tablas administrativas de cursos, docentes y estudiantes. Se unificaron a español etiquetas de mundos en las vistas de administración. Build de producción y lint focalizado pasan; la landing fue verificada en escritorio y móvil con ambos temas y sin desbordamiento horizontal. Antes de ampliar a producción, queda como puerta operativa revisar visualmente las pantallas autenticadas en staging con cuentas representativas de Admin, docente y estudiante.

### Fase 1 — Identidad, membresías y compatibilidad de cuentas

**Objetivo:** permitir que una persona use la misma cuenta en varios mundos y cursos, sin que el mundo sea un dato único que limite su participación.

**Trabajo:**

- Mantener Firebase UID como identidad primaria.
- Separar el perfil personal de las asociaciones con mundos, roles en contexto e inscripciones a cursos.
- Modelar membresías de mundo y relaciones de curso para que una persona pueda tener varias; cada mundo conserva su categoría Educativo o Emprendimiento como dato propio del mundo.
- Revisar las búsquedas de usuarios por correo y migrarlas a UID cuando la operación necesite identificar una cuenta.
- Definir cómo se relacionan `world_id` y `role` actuales con el modelo nuevo; conservarlos durante una transición compatible.
- Resolver la categoría de mundos existentes durante la migración; no inferirla del rol, correo o perfil de una persona.
- Hacer que la pertenencia a un curso sea explícita por estudiante y curso (matrícula derivada de invitación aceptada o asignación administrativa autorizada); no otorgar acceso a todos los cursos de un mundo por pertenecer a ese mundo.
- Garantizar que datos históricos —XP, actividad, Teams, matrículas y progreso— sigan ligados a la misma identidad.

**Criterio de aceptación:** una cuenta existente puede recibir una segunda membresía autorizada sin duplicar el usuario ni perder su actividad previa; el estudiante solo obtiene acceso a los cursos para los que tenga una matrícula vigente.

**Implementación y despliegue — 26 de octubre de 2026 (3.4.0):** se añadieron membresías `worlds/{worldId}/members/{uid}` manteniendo `users/{uid}` como perfil legado y clave de identidad; la carga de perfiles autenticados ahora consulta por UID. El alta de perfil y su primera membresía se escribe atómicamente; las actualizaciones de mundo, rol o estado sincronizan las membresías en una transacción y desactivan, sin borrar, la relación anterior. Las categorías de mundo son explícitas. La migración protegida por simulación detectó y permitió corregir un `world_id` con espacio inicial; después de corregirlo se aplicó en producción y la simulación de verificación encontró cero cambios pendientes y cero conflictos: 4 categorías, 127 membresías de mundo y 96 matrículas canónicas activas. No se borraron los registros legados. Se desplegaron las reglas compatibles y el cliente 3.4.0 a Firebase Hosting (`kairos-bcc81.web.app`); el endpoint de Hosting respondió HTTP 200 y sirvió los assets del nuevo build. Tras ese smoke test se activó `system_settings/course_access.enabled`; una lectura posterior confirmó `current: true`. La activación es reversible mediante `scripts/set-course-access-enforcement.mjs`. No se utilizó staging, por decisión operativa.

**Validación y seguimiento de producción:** `npm test` pasa con 8 pruebas de migración y 9 pruebas de reglas en emulador; `npm run build:prod` pasa; el lint focalizado pasa; `npm audit --omit=dev` informa cero vulnerabilidades. El lint completo del repositorio sigue bloqueado por deuda preexistente (46 errores y 9 advertencias), y la auditoría completa identifica 17 avisos de desarrollo. El build conserva avisos de tamaño de bundle e importación estática/dinámica. Falta que el equipo valide flujos autenticados reales con cuentas de Admin, docente y estudiante, especialmente listado, apertura y revocación de acceso a cursos, y monitoree errores/permisos tras el despliegue. No se probó una reversión en producción para evitar interrumpir el acceso; si se detecta un bloqueo, el interruptor puede desactivarse y el cliente conserva la ruta de compatibilidad. Esta validación posterior debe completarse antes de declarar la fase cerrada.

### Fase 2 — Administración de estudiantes

**Objetivo:** dar a Admin una sección central para encontrar y corregir asociaciones de estudiantes, manteniendo la gestión cotidiana del roster en manos del docente propietario de cada curso.

**Trabajo:**

- Añadir ruta, menú y pantalla de gestión de estudiantes para Admin.
- Incorporar búsqueda y filtros por nombre, correo, estado, mundo y curso.
- Mostrar perfil, membresías, cursos inscritos, invitaciones y actividad relevante en una vista consolidada.
- Permitir a Admin agregar o quitar membresías de mundo y matrículas, con confirmación y controles de acceso.
- Permitir al docente propietario ver solo los estudiantes matriculados en su curso, invitar estudiantes por correo a ese curso y retirar matrículas de su curso con motivo obligatorio.
- No mostrar al docente estudiantes que solo pertenecen al mismo mundo o que están matriculados en cursos ajenos; no permitir inscripción directa o masiva que evite la invitación y aceptación por correo.
- Registrar quién hizo cada cambio, cuándo y por qué; ofrecer historial de cambios para operaciones administrativas y de roster.
- Detectar perfiles incompletos, cuentas con asociaciones dudosas, matrículas repetidas e invitaciones pendientes.
- Evitar que una reasignación borre XP, progreso, historial o relaciones de otros cursos por accidente.

**Criterio de aceptación:** Admin puede corregir asociaciones globales sin cambiar el UID ni borrar datos; un docente solo ve estudiantes matriculados en sus propios cursos, puede invitar y retirar matrículas de su curso sin afectar otras relaciones, y cada cambio queda auditado.

**Estado de implementación local — 27 de octubre de 2026 (pendiente de despliegue):** se añadió una sección de administración exclusiva para Admin con búsqueda por nombre, correo y UID; filtros por estado, mundo y curso; perfil, XP, membresías, matrículas y alertas de asociaciones incompletas o repetidas. Admin puede activar/desactivar membresías y matrículas con motivo obligatorio; cada cambio y su registro inmutable de actor, fecha y motivo se escriben juntos. Las operaciones conservan el UID, XP y progreso. En la pantalla docente, el roster ahora se limita a matrículas activas del curso; las invitaciones pendientes se separan de los matriculados y se generan por correo. El docente propietario puede retirar una matrícula de su curso con motivo y auditoría, sin afectar la membresía del mundo ni otros cursos; las altas directas/masivas y la reactivación docente quedan bloqueadas por reglas. Se añadieron pruebas de alcance y auditoría. La implementación usa los registros de `enrollments` que se mantienen junto a las membresías canónicas por los flujos vigentes; las reglas reservan las consultas collection-group canónicas a Admin.

### Fase 3 — Alta de estudiantes y docentes mediante invitación

**Objetivo:** simplificar el ingreso y hacer que el contexto de mundo, categoría, curso y rol venga de quien invita, no de una selección durante el registro.

**Flujo de estudiantes recomendado:**

1. Docente o Admin crea una invitación asociada a un curso y, por relación, a su mundo.
2. Puede generar una invitación individual por correo; la invitación grupal/carga masiva queda fuera de la primera versión.
3. Kairos genera un enlace seguro asociado al destinatario y al curso.
4. El alumno crea su cuenta o inicia sesión; si ya existe una cuenta, reutiliza la misma identidad.
5. La invitación se valida, se crea la membresía correspondiente y se registra la matrícula de manera idempotente.
6. El curso aparece en la lista del estudiante solo después de aceptar la invitación y confirmar la matrícula; el estudiante no escoge mundo durante este flujo.

**Flujo de docentes recomendado:**

1. Admin crea una invitación docente por correo para un mundo específico; no se asigna un curso ni se concede acceso a cursos de otros docentes.
2. La invitación establece el rol docente y el mundo autorizado; no ofrece al invitado controles para escoger rol, mundo o categoría.
3. El docente crea su cuenta o inicia sesión y acepta con la identidad/correo destinatario; si ya tiene cuenta, conserva el mismo UID y las demás membresías.
4. Al aceptar, se crea de forma idempotente la membresía docente en ese mundo y se habilita su espacio privado dentro de él.
5. El docente puede crear cursos dentro de los mundos donde tiene membresía activa. Cada curso conserva su propietario, y solo ese docente y Admin pueden administrarlo; la categoría se hereda del mundo.
6. Una invitación posterior a otro mundo reutiliza la misma cuenta y crea un espacio privado distinto para ese mundo.

**Seguridad y operación:**

- Enlaces con token impredecible, vencimiento, uso único y asociación al correo invitado.
- Guardar el token de forma segura (por ejemplo, hash) y no aceptar invitaciones revocadas, vencidas o destinadas a otro correo.
- Permitir revocar, reenviar y consultar el estado de una invitación.
- La primera versión puede ofrecer copiar/compartir enlaces; el envío automático por correo puede incorporarse cuando exista un backend y proveedor de correo configurados.
- Si se ofrece un código grupal, limitar duración y usos y no tratarlo como sustituto de una invitación vinculada a correo cuando se necesite verificar identidad.
- Los registros públicos de docentes y estudiantes deben seguir políticas distintas; el alta de alumnos por invitación no debe abrir acceso de docente.
- La invitación docente debe tener destinatario, emisor autorizado, mundo, rol, alcance, vencimiento, revocación y uso auditables. Aceptarla no debe permitir elevarse a Admin, cambiar el tipo de mundo ni ampliar el alcance concedido. No asigna cursos existentes.
- La creación y lectura de cursos debe verificar membresía activa del docente en el mundo y propiedad del espacio. El cliente no debe permitir elegir otro mundo y Firestore debe rechazar cursos creados bajo mundos donde el docente no es miembro.
- El roster docente se consulta desde matrículas activas del curso, no desde todos los estudiantes del mundo. Las invitaciones pendientes se muestran en una sección separada y nunca se presentan como matrículas ni dan acceso.
- La invitación aceptada por estudiante es el mecanismo normal para matricular. Se elimina la inscripción directa y masiva desde la pantalla docente, para no saltarse la verificación de correo y aceptación.
- El docente propietario puede desactivar solo la matrícula del estudiante en su curso, con motivo y registro inmutable de actor/fecha; el historial y las demás matrículas del estudiante permanecen. La retirada de una membresía de mundo o la intervención en cursos ajenos corresponde a Admin.
- La lista de cursos del estudiante debe consultarse desde sus matrículas vigentes, no desde todos los cursos del mundo. La invitación pendiente no concede acceso hasta ser aceptada; invitaciones revocadas/vencidas y matrículas retiradas tampoco deben mostrar el curso ni permitir entrar por URL directa.
- Aplicar el mismo control en dashboard, selector/listado de cursos, rutas de detalle, consultas de datos y reglas de lectura/escritura; ocultar tarjetas en la interfaz no constituye autorización.
- Definir una transición para estudiantes existentes que hoy ven cursos por mundo: crear o revisar matrículas explícitas sin conceder automáticamente acceso a todos los cursos.

**Criterio de aceptación:** un alumno nuevo o existente puede entrar al curso correcto con un enlace válido, sin elegir mundo ni crear una segunda cuenta; un docente nuevo o existente recibe el rol docente y un espacio privado en el mundo invitado, sin asignación de cursos ni creación de otra cuenta. Ambos pueden pertenecer a varios mundos con la misma identidad; aceptar/reintentar invitaciones no duplica membresías o matrículas y ningún usuario puede ampliar su acceso mediante una URL directa. Un docente no puede descubrir alumnos de otros cursos, gestionar cursos ajenos ni retirar a un estudiante del mundo o de otros cursos.

**Estado de implementación local — 27 de octubre de 2026 (pendiente de despliegue):** se implementó la creación de invitaciones individuales por correo, con token aleatorio guardado como hash, vencimiento de hasta 30 días, revocación y copia del enlace. Las invitaciones de estudiantes son por curso y las de docentes por mundo; aceptar una invitación docente crea o reactiva la membresía de ese mundo, sin asignar cursos existentes. Las invitaciones docentes antiguas vinculadas a un curso se aceptan como membresía del mundo únicamente, sin conceder acceso a ese curso. Cada docente puede crear cursos en mundos donde tenga membresía activa; Admin conserva la administración de todos los cursos. El roster docente muestra matrículas activas del curso, permite invitar estudiantes por correo y retirar matrículas con motivo y auditoría. No se incluye carga masiva ni envío automático de correo. La aceptación admite crear una cuenta con correo/contraseña, iniciar sesión con correo/contraseña o continuar con Google; se mantienen las validaciones de correo, rol, vencimiento, uso único y alcance. Los cambios pasan las pruebas de reglas locales y build; quedan pendientes de despliegue.

### Fase 4 — Configuración de módulos por curso

**Objetivo:** permitir que el docente seleccione qué opciones del sistema están disponibles en cada curso.

**Interfaz:** agregar una sección de configuración del curso, accesible al crear y editar el curso.

**Módulos configurables en esta fase:**

- Rankings: general, del curso y de Teams.
- Asistencia QR y Puntualidad automática.
- Soft skills y tablero de valores.
- Justificaciones.
- Teams.
- Kairos Gaming (la configuración queda preparada; las dinámicas y plugins se implementan en su fase correspondiente).

**Comportamiento:**

- Persistir la configuración en el curso y presentar opciones con nombres claros, estado y descripción.
- Aplicar la selección en navegación, botones, pantallas, consultas y validaciones de escritura; no limitarse a ocultar enlaces.
- Validar que las actividades existentes sigan siendo consultables si un módulo se desactiva después de usarse.
- Para cursos actuales sin configuración y cursos nuevos, los seis módulos comienzan habilitados.
- Eliminar o deshabilitar opciones que dependan de otra función si su dependencia está apagada; por ejemplo, Puntualidad depende de QR.
- Responsabilidad permanece habilitada para todos los cursos y se sigue acreditando mediante las misiones, aunque se desactive Soft skills.

**Criterio de aceptación:** dos cursos pueden tener módulos diferentes y los roles correspondientes solo pueden usar los módulos habilitados, sin romper la consulta de datos históricos.

**Estado de implementación local — pendiente de despliegue:** la configuración de los seis módulos se guarda en cada curso y está disponible al crear/editar cursos como docente y Admin. Los documentos antiguos sin `modules` se interpretan con todos los módulos habilitados. La navegación, rutas y acciones principales consultan la configuración; las reglas bloquean nuevas operaciones de QR, Soft skills (excepto Responsabilidad), justificaciones y Teams cuando el módulo está apagado, y mantienen accesibles los datos históricos. Se añadieron pruebas para módulos habilitados/deshabilitados, compatibilidad legacy y lecturas históricas. Las dinámicas de Kairos Gaming todavía no existen en la aplicación, por lo que su opción solo prepara la configuración para la fase de implementación del juego. Build y pruebas pasan; las reglas no se han desplegado.

### Fase 5 — Valores configurables y tablero de soft skills

**Objetivo:** hacer que cada docente defina, para su curso, los valores que quiere observar y que esos valores sean los que presenta el tablero.

**Trabajo:**

- Permitir crear, editar, ordenar, activar y archivar valores por curso.
- Cada valor tendrá como mínimo identificador estable, nombre visible, descripción y estado; añadir parámetros de puntuación o evaluación según lo acordado en la Fase 0.
- Guardar un identificador estable independiente del nombre para que renombrar un valor no rompa historiales.
- Modificar los servicios de XP, tipos, formularios docentes, historial y tablero del estudiante para consumir valores configurados por curso.
- Permitir comentarios/contexto en reconocimientos cuando corresponda.
- Aplicar el esquema aprobado de total, nivel de maestría educativa y nota a las categorías configuradas.
- Mantener los datos actuales de soft skills e historial; definir una estrategia explícita para categorías antiguas que no existan en un curso nuevo.
- Mantener **Puntualidad** como valor reservado, medido por QR. El docente no puede crearla, cambiar su algoritmo ni otorgarla manualmente; el curso decide si QR está disponible.
- Definir aparte el tratamiento de Responsabilidad y Pro-actividad, pues hoy tienen lógica automática o impacto específico en ranking.

**Criterio de aceptación:** el tablero del curso muestra y calcula los valores configurados; la puntuación tiene historial; Puntualidad solo cambia a partir del flujo QR y los cambios de nombre/estado no alteran registros históricos.

### Presentación específica de Emprendimiento — Termómetro emprendedor

**Objetivo:** adaptar el indicador principal de los dashboards de estudiantes y docentes en mundos de Emprendimiento sin duplicar la lógica común de evaluación ni rehacer los demás módulos.

**Reglas aprobadas para el cálculo:**

- El resultado diario es un valor continuo de **0 a 100**, calculado con tres bloques de peso fijo: Responsabilidad 50%, Puntualidad 20% y Proactividad Disciplinada 30%. Los pesos principales no son configurables por el docente.
- Si un bloque no es aplicable ese día, se excluye y el peso restante se redistribuye proporcionalmente entre los bloques aplicables. Si ningún bloque es aplicable, el día no cuenta como evaluable.
- **Responsabilidad (50%):** se basa en la micro-misión Kaizen diaria asignada: completada = 100; no completada = 0; si no se asignó misión, el bloque no aplica. Responsabilidad queda habilitada para todos los cursos y las misiones siempre la acreditan.
- **Puntualidad (20%):** QR a tiempo = 100; tardanza o falta sin justificar = 0; ausencia justificada o día sin clase = bloque no aplicable.
- **Proactividad Disciplinada (30%):** usa siempre Resiliencia, Iniciativa y Compañerismo. El docente puede configurar sus pesos internos, cuya suma debe ser 100%; no puede sustituir estos tres valores en v4. Responsabilidad y Puntualidad no se incluyen de nuevo en este bloque.
- Las mediciones de los tres valores se expresan de 0 a 100 y se limitan a ese rango. Resiliencia usa la racha del curso: 1–2 días = 60, 3–5 = 85, 6 o más = 100 y racha rota/0 = 0. Iniciativa usa el momento de completar la micro-misión: completar antes o exactamente en la mitad del plazo = 100; después de la mitad y antes del vencimiento = 60; exactamente al vencimiento = 30; después del vencimiento = 0. Una entrada adicional de Bitácora, distinta de la misión diaria, válida y aprobada por el docente suma 20 puntos por entrada, con tope de 100. Los límites se calculan con las marcas de tiempo de inicio, mitad y vencimiento de la actividad.
- Compañerismo se registra manualmente por el docente, con motivo. Si cualquiera de los tres valores no tiene dato ese día, su puntuación es 0 y se conservan los pesos internos; solo Responsabilidad y Puntualidad pueden ser no aplicables y redistribuir su peso principal. No se crearán comentarios ni validaciones entre pares en esta fase; esa interacción queda para una fase futura.
- Cada valor usa la fuente de medición especificada arriba; no se permite cambiar entre método automático y manual. No se crearán funciones programadas ni escrituras diarias únicamente para calcular el Termómetro sin una decisión de arquitectura y coste.
- La temperatura visible es el promedio aritmético de los días evaluables dentro de los **últimos 7 días calendario**. Se requieren al menos **3 días evaluables en esa ventana**; de lo contrario, se muestra `Calibrando Termómetro (x/3 días registrados)...` y no se presenta número ni zona semántica.
- Los rangos se evalúan sobre el valor decimal sin redondear: Fría 0–40; Tibia >40–70; Caliente >70–90; Meraki >90–100. El redondeo, si se usa para mostrar el número, no modifica la zona asignada.

**Presentación por categoría:**

- En cursos Educativos, mantener la presentación de soft skills y nivel de maestría definida para ese contexto.
- En cursos de Emprendimiento, presentar el resultado como **Termómetro emprendedor**, con valor, escala, estado de calibración y una explicación accesible. No presentar el resultado como nivel de maestría.
- La categoría del mundo selecciona la presentación; no cambia por sí sola los permisos, actividades, invitaciones, matrícula ni reglas de puntuación.
- Aplicar la presentación contextual tanto al dashboard docente como al del estudiante, con soporte para teclado, lector de pantalla y móvil.

**Criterio de aceptación:** los cálculos respetan los pesos y reglas aprobados, excluyen y redistribuyen bloques no aplicables, requieren tres días evaluables en una ventana móvil de siete días calendario, conservan precisión decimal para calcular la zona, y comparten datos/cálculo entre dashboards docente y estudiante sin duplicar la lógica.

### Alcance funcional asociado a la Fase 5 — Bitácora, asignaciones y racha

**Objetivo:** hacer que Bitácora y las actividades del curso respeten la configuración pedagógica del docente, tanto en los valores usados como en qué estudiantes pueden verlas y completarlas.

**Trabajo:**

- Reutilizar en Bitácora el catálogo de valores activos configurado para el curso. El docente no debe mantener una segunda lista fija; cada micro-misión debe vincularse a un valor válido de ese curso.
- Permitir que el docente defina en la configuración del curso qué valor cuenta para alimentar la racha. La selección debe referenciar un identificador estable de valor y no un nombre escrito libremente.
- La racha es única por curso para todos los mundos y categorías, incluidos Educativo y Emprendimiento; no existe una racha global ni por mundo. Cada estudiante inicia desde cero en cada curso.
- Guardar y consultar la racha en `user_streaks/{userId}_{courseId}`. `StreakService`, Bitácora y el Termómetro deben usar esta misma clave compuesta y fuente de datos. Ignorar la antigua propiedad global del perfil, sin migrarla ni copiarla a los cursos.
- Mantener explícitas las fuentes de actividad permitidas —por ejemplo, Bitácora, entrega de misión y asistencia QR— y validar cuáles dependen de módulos activos.
- Ofrecer en Bitácora y en la creación/edición de misiones una opción clara entre todo el grupo del curso y estudiantes seleccionados. La selección individual debe permitir elegir uno o varios alumnos matriculados en el curso.
- Incorporar el mismo control de alcance a las tareas. Una tarea hereda el público de su misión y puede reducirlo, pero nunca ampliarlo ni incluir estudiantes fuera de la matrícula del curso.
- Persistir el alcance y las asignaciones con las actividades; filtrar en consultas de estudiante y validar en los servicios/reglas de escritura que solo los destinatarios puedan ver, entregar o completar la actividad. Ocultar una actividad solo en la interfaz no es suficiente.
- Al editar una actividad, conservar el progreso y las entregas ya registradas. Quienes dejan de ser destinatarios conservan acceso de solo lectura a su historial/entrega, pero no pueden volver a entregar; los nuevos destinatarios acceden desde el cambio. En actividades asignadas a Teams, la membresía vigente determina el acceso; quienes se incorporan ven la actividad y quienes salen conservan solo su historial.
- Migrar las actividades actuales con una regla explícita y compatible, evitando que cambios en valores, alcance o configuración alteren silenciosamente entregas, XP o rachas ya acreditadas.

**Criterios de aceptación:**

- Una micro-misión puede dirigirse a todo el curso o a alumnos seleccionados; un estudiante no destinatario no la ve ni puede completarla manipulando la solicitud.
- Una misión y sus tareas respetan el público guardado y la matrícula del curso; la opción “algunos estudiantes” no se limita a un estado visual del formulario.
- El docente solo puede vincular Bitácora a valores activos de su curso y puede identificar qué valor configurado alimenta la racha.
- La racha se calcula y lee exclusivamente por curso desde `user_streaks/{userId}_{courseId}` en ambas categorías de mundo; inicia en cero y no depende ni migra datos de una racha global.
- El registro de actividad de racha es idempotente y las fuentes habilitadas no cambian retroactivamente registros históricos.
- Las pruebas cubren curso completo, selección individual/múltiple, equipos, alumno no matriculado, edición con progreso existente, cambios de membresía y actividades con módulos desactivados.

### Fase 6 — Habilitar y completar Teams

**Objetivo:** restaurar la experiencia de equipos y dejarla correctamente delimitada por curso.

**Trabajo:**

- Usar “Teams” como nombre visible nuevo, conservando compatibilidad con la colección y los documentos históricos de `syndicates` durante la transición.
- Modelar la pertenencia del estudiante al equipo por curso; no guardar una única pertenencia global que limite equipos diferentes en cursos distintos.
- Completar gestión docente: crear, editar, activar/desactivar, ver miembros, asignar y remover estudiantes, y definir el cupo máximo por curso.
- Permitir que el docente cree/asigne Teams y apruebe altas, cambios y salidas. El estudiante puede proponer un Team y sus compañeros, sujeto a aprobación docente. Un estudiante solo puede pertenecer a un Team activo por curso; puede solicitar salir, pero la salida requiere aprobación docente.
- Mantener historial de membresía y actividad al aceptar cambios o remociones; no reatribuir retroactivamente puntuación ya registrada.
- Activar las páginas y enlaces de estudiante que hoy están ocultos.
- Asegurar que rankings y estadísticas se filtren por curso y respeten la configuración del curso.
- Adaptar el cálculo de XP de equipo a la nueva pertenencia y conservar saldos existentes sin duplicarlos.

**Criterio de aceptación:** un alumno puede pertenecer a equipos distintos en cursos distintos; un docente solo gestiona Teams de cursos autorizados y las pantallas de ranking muestran datos del contexto correcto.

### Fase 7 — Catálogo de plugins y marco de Kairos Gaming

**Objetivo:** crear la estructura extensible donde nacen dinámicas nuevas sin convertirlas en código ejecutable arbitrario.

**Trabajo:**

- Definir un catálogo de plugins con identificador estable, nombre base, versión de esquema, opciones admitidas y capacidades.
- Implementar los comportamientos de los plugins en código, siguiendo interfaces/tipos compartidos y validaciones explícitas.
- Añadir administración para que Admin habilite o deshabilite plugins disponibles.
- Añadir configuración docente para escoger plugins permitidos y activar instancias por curso.
- Permitir que el docente asigne a cada instancia un nombre visible propio, instrucciones, misión y los parámetros aprobados por el esquema del plugin.
- Guardar la configuración de la instancia separada de la definición del plugin, su estado y su historial de ejecución.
- Definir permisos y estados comunes: borrador, abierta, en revisión, objetada, resuelta, cerrada o cancelada, según aplique.
- Registrar creación, cambios de configuración y transiciones importantes.
- Una instancia en curso debe conservar las reglas/configuración con las que comenzó, aunque Admin o el docente cambien la disponibilidad del plugin después.

**Criterio de aceptación:** Admin controla qué plugins se ofrecen; el docente puede activar y personalizar el nombre en un curso; cada instancia sigue el esquema de código aprobado y no puede alterarse manipulando campos arbitrarios del cliente.

### Fase 8 — Primer plugin: Auditoría Competitiva

**Objetivo:** implementar la primera dinámica de revisión entre equipos dentro de Kairos Gaming.

**Flujo propuesto:**

1. El docente abre una instancia del plugin en un curso, elige su nombre visible y describe la misión y sus criterios de aceptación. La recompensa no se configura por instancia: se aplica la tabla fija de +300/+150 XP aprobada para v4.
2. Se determina qué equipos participan y quién audita a quién.
3. Un equipo registra que terminó y entrega la evidencia o resultado solicitado.
4. El único Team auditor asignado por el docente revisa si la evidencia satisface los criterios de la misión. Puede aceptar o presentar una única objeción, que debe incluir motivo y evidencia concreta.
5. El equipo auditado puede aceptar la observación o responder una vez. Si acepta, la objeción se considera fundada; si discrepa, el docente resuelve tras revisar la evidencia y los comentarios.
6. La aceptación del auditor sin objeción, la aceptación de la observación por el equipo auditado o la resolución docente cierran el resultado. Una objeción fundada da +150 XP y una revisión aceptada sin objeción fundada da +300 XP. Si la objeción se acepta por el equipo auditado o la resuelve fundada el docente, el equipo auditado recibe +150 XP; si el docente determina que no es fundada, recibe +300 XP.
7. La recompensa se registra una sola vez como evento auditable. No se retira XP histórico, no hay saldo negativo ni descuento de XP de otras actividades; el auditor no recibe XP por auditar.
8. Tanto el Team auditado como cada integrante que estaba activo en ese Team al iniciar la instancia reciben la cantidad íntegra del resultado (+300 o +150). El XP individual alimenta el ranking personal del curso y el XP del equipo alimenta el ranking de Teams del curso; no se añade a un ranking global. La lista de integrantes elegibles queda congelada para esa instancia; los cambios posteriores de membresía no modifican la recompensa.
9. En v4 solo el docente autorizado puede cerrar la instancia y registrar la puntuación desde el cliente. Firestore Rules limita esa operación; estudiantes no pueden escribir eventos ni saldos. El XP personal y de Team se reconstruye desde eventos inmutables; no se permite editar directamente un saldo para otorgar la recompensa.
10. El docente monitorea el estado de todos los equipos y puede intervenir para resolver conflictos autorizados. Todas las aceptaciones, objeciones, respuestas, resoluciones y variaciones de XP quedan registradas.

**Casos de XP aprobados:**

| Resultado de auditoría | XP de Team auditado | XP personal por integrante elegible | XP del Team auditor |
|---|---:|---:|---:|
| Auditor acepta; no hay objeción fundada | +300 | +300 para cada integrante congelado al inicio | 0 |
| Objeción fundada y aceptada por el auditado | +150 | +150 para cada integrante congelado al inicio | 0 |
| Equipo auditado disputa; docente determina que la objeción es fundada | +150 | +150 para cada integrante congelado al inicio | 0 |
| Equipo auditado disputa; docente determina que la objeción no es fundada | +300 | +300 para cada integrante congelado al inicio | 0 |

Los valores son enteros y fijos para el plugin v4; no se reparten entre integrantes. El docente asigna exactamente un auditor a cada Team auditado y un Team no puede auditarse a sí mismo. La puntuación se aplica de forma idempotente y no se descuenta de XP previamente ganado.

**Criterio de aceptación:** las transiciones y casos de XP anteriores son consistentes para docentes y estudiantes; el mismo resultado no puede puntuarse dos veces; toda aceptación, objeción, respuesta, resolución y variación de XP queda registrada; el cierre solo puede ejecutarlo el docente autorizado.

### Fase 9 — Puntuación, rankings y seguridad

**Objetivo:** integrar las nuevas fuentes de XP sin cambiar accidentalmente los rankings existentes ni confiar en el cliente para proteger puntuaciones.

**Trabajo:**

- Definir libros de eventos separados o un modelo común para XP personal, XP de valor/soft skill, XP de Team y XP de Gaming.
- Almacenar el delta, saldo o referencia de cálculo, motivo, curso, estudiante/equipo, instancia/plugin, actor y marcas de tiempo.
- Usar operaciones atómicas e idempotentes para evitar duplicados en reintentos o acciones concurrentes.
- Definir explícitamente qué rankings consumen cada tipo de XP. Por defecto, el XP de Teams no se mezcla con el ranking personal; Auditoría Competitiva es la excepción aprobada: cada integrante elegible recibe el XP personal completo y el Team recibe el XP de equipo completo.
- Revisar reglas de Firestore para autenticación, creación y modificación de invitaciones, membresías, equipos, instancias de Gaming, objeciones y puntuación.
- Verificar rol y relación del actor con el mundo/curso en cada escritura.
- Para Auditoría Competitiva v4, no se usarán Cloud Functions: solo el docente autorizado puede cerrar desde el cliente y las reglas limitan la operación a las instancias, cursos y cantidades permitidas. El diseño debe registrar el actor y la decisión de forma inmutable; no debe permitir escrituras de XP por estudiantes ni edición directa de saldos. Si más adelante se habilitan resultados automáticos o se necesita una garantía superior a la autorización del docente, se deberá aprobar una operación backend confiable antes de implementarlos.
- Evitar que una modificación de perfil o una acción de estudiante pueda alterar XP, rol, mundo, membresías ajenas o resultados finales.

**Criterio de aceptación:** intentos no autorizados son rechazados; reintentos no duplican XP; las variaciones se pueden reconstruir desde el historial; los rankings existentes conservan sus reglas aprobadas.

### Fase 10 — Migración, pruebas y despliegue gradual

**Objetivo:** acompañar cada entrega de producción sin perder cuentas, matrículas, puntuación ni actividad. Esta fase es transversal y se ejecuta por incremento; no se reserva para el final del plan.

**Estrategia:**

- Preparar migraciones idempotentes y verificables para usuarios con `world_id`, cursos, `syndicates`, `syndicate_id`, inscripciones, soft skills y XP existentes.
- Ejecutar conteos y reconciliaciones antes y después; guardar respaldo y preparar procedimiento de reversión.
- Mantener compatibilidad de lectura con datos antiguos durante la transición y convertirlos de forma explícita.
- Probar primero en entorno de desarrollo/emuladores y con datos de prueba; activar por grupos de cursos o función controlada.
- Monitorear errores de autorización, duplicados, invitaciones fallidas, inconsistencias de XP y errores de lectura.
- Preparar instrucciones para Admin y docentes antes de activar nuevas pantallas.
- En cada entrega, desplegar primero cambios compatibles y controles de seguridad; activar la función después por curso o grupo piloto. No retirar el flujo anterior ni ejecutar migraciones destructivas en la misma entrega que introduce el flujo nuevo.
- Definir para cada entrega cómo detener la activación, volver a la versión de aplicación anterior y corregir los datos migrados sin borrar historial.

**Criterio de aceptación:** en cada incremento, los conteos e historiales afectados concuerdan con el origen; los cursos aún no migrados conservan el flujo previo; hay monitoreo y un procedimiento de reversión practicable antes de ampliar el piloto.

### Fase 11 — Calidad técnica, rendimiento y salida de Kairos 4.0.0

**Objetivo:** estabilizar la experiencia y presentar la versión mayor con información coherente y resultados verificables.

**Trabajo:**

- Definir la versión 4.0.0 como lanzamiento de las capacidades aprobadas y efectivamente terminadas, no solo como cambio cosmético o de número.
- En cada publicación a producción, sincronizar la versión en `package.json`, `PROJECT_INFO`, historial de versiones, pie de página y notas/metadatos de publicación. Para 4.0.0, hacer además la reconciliación completa del README y la documentación pública.
- Revisar que el README, las insignias de versión, enlaces y características descritas correspondan al repositorio y producto actuales; el README observado contiene referencias que parecen antiguas o genéricas.
- Establecer una línea base de lint y corregir errores por prioridad. En la revisión inicial `npm run lint` reportó 51 errores y 10 advertencias, incluyendo `any`, variables no usadas y dependencias de hooks.
- Reducir el peso de carga inicial de la aplicación. La compilación observada genera un bundle JavaScript de aproximadamente 1.84 MB sin comprimir y advierte sobre chunks superiores a 500 kB; analizar división de código por rutas y carga diferida, priorizando rutas privadas pesadas.
- Resolver o documentar la mezcla de importación estática y dinámica de `enrollment.service.ts` señalada por Vite, después de confirmar si afecta la división de chunks deseada.
- Añadir pruebas automatizadas reproducibles para reglas de cálculo, flujos críticos, autorizaciones y regresiones; hoy no hay script de tests en `package.json`.
- Evaluar accesibilidad y responsive: etiquetas y nombres accesibles, errores de formulario, foco y teclado, contraste, navegación móvil y controles de interacción.
- Actualizar datos de compatibilidad de navegadores únicamente dentro del flujo normal de actualización de dependencias, con una revisión de impacto; la compilación observada avisa que Browserslist y Baseline están desactualizados.
- Revisar límites de tamaño y formatos de medios. El logo importado observado ocupa aproximadamente 374 kB y puede optimizarse si las mediciones de rendimiento lo justifican.
- Incorporar métricas de errores y rendimiento apropiadas sin registrar datos sensibles; verificar que la landing no revele información privada ni consuma datos de usuario para renderizar contenido estático.

**Criterio de aceptación:** build de producción correcto; plan de lint con línea base y errores críticos corregidos; flujos principales probados; presupuesto de carga definido y medido; metadatos y versión coherentes; controles responsive, accesibles y visualmente aprobados.

## Plan de entregas progresivas a producción

**Objetivo:** publicar resultados útiles a medida que cada bloque esté terminado, sin esperar a completar todas las fases ni concentrar el trabajo en un único lanzamiento 4.0.0. Las fases son unidades de trabajo; las versiones de esta tabla son unidades de publicación. Una fase grande puede producir varias entregas y una entrega puede agrupar trabajo pequeño que solo tenga sentido junto.

La versión actualmente publicada es **3.0.2**. Se propone mantener la línea **3.x** mientras se incorporan capacidades compatibles y se migra gradualmente a los usuarios. Las nuevas funciones llegan a producción bajo activación controlada; **4.0.0 no es el primer lanzamiento de estos cambios**. Reservar 4.0.0 para la declaración de disponibilidad del conjunto aprobado y, si hace falta, la retirada posterior de compatibilidad antigua, solo cuando esa retirada sea segura y se haya anunciado.

| Entrega propuesta | Alcance que se puede usar en producción | Fases base | Condición para habilitar |
|---|---|---|---|
| **3.1.0** | Landing pública y metadatos en español, conservando intactas las rutas de acceso autenticado | 0.5 | Validar las llamadas a login/registro e invitación, y confirmar que la landing no muestra funciones aún no disponibles |
| **3.2.0** | Fundamentos del sistema visual y primer lote coherente de pantallas representativas | 0.5 | Tokens/componentes compartidos listos; revisar accesibilidad básica, tema claro/oscuro y regresión antes de desplegar el lote |
| **3.3.0** | Siguientes lotes visuales de pantallas principales, sin esperar a rehacer todas las pantallas secundarias | 0.5 | Cada lote de pantallas relacionado pasa revisión responsive, tema claro/oscuro, accesibilidad básica y regresión de navegación |
| **3.4.0** | Modelo aditivo de identidad y membresías, con lectura/escritura compatibles y sin cambiar aún el acceso de todos los usuarios | 1 | Migración de prueba reconciliada; compatibilidad de datos antiguos y nuevos; permisos mínimos probados |
| **3.5.0** | Herramientas de Admin para revisar y corregir membresías/matrículas; activar acceso explícito primero en cursos piloto | 1–2 | UID e historial preservados; lista y rutas de cursos aplican matrícula vigente; plan de vuelta atrás verificado |
| **3.6.0** | Invitaciones de estudiantes con alta/matrícula idempotentes y acceso restringido al curso invitado | 3 | Probar invitación válida, expirada, revocada, reutilizada, correo distinto y reintentos; habilitar por cursos piloto |
| **3.7.0** | Invitaciones docentes por mundo, con espacio privado para crear cursos y sin asignación automática de cursos existentes | 3 | Probar usuarios nuevos/existentes, pertenencia a varios mundos, propiedad exclusiva de cursos, roster e invitaciones estudiantiles; desplegar primero a un grupo controlado |
| **3.8.0** | Configuración de módulos por curso, inicialmente solo para módulos cuya activación y autorización estén completas | 4 | Cursos actuales reciben valores por defecto explícitos; rutas, consultas y escrituras validan el módulo; el historial sigue accesible al desactivarlo |
| **3.9.0** | Catálogo de valores del curso y tablero educativo configurable, manteniendo el historial anterior | 5 | Catálogo y tablas cargados; cálculos validados con ejemplos y bordes; migración conciliada antes de activarse por curso |
| **3.10.0** | Bitácora con valores del curso, asignaciones de actividades y racha por curso | 5 | La audiencia se aplica en consultas y reglas; la tarea no amplía destinatarios; cambios de audiencia preservan historial y entregas |
| **3.11.0** | Termómetro emprendedor en cursos piloto de mundos Emprendimiento | 5 | Cálculo independiente probado, datos mínimos de calibración y fuentes (QR, misiones y racha) verificadas; no alterar presentación educativa |
| **3.12.0** | Teams funcionales por curso, con administración docente y ranking separado | 6 | Probar cupos, cambios de membresía, equipos por curso e integridad de XP histórico antes de abrirlo a más cursos |
| **3.13.0** | Catálogo y marco de instancias de Kairos Gaming, inicialmente sin otorgamiento automático de XP | 7 | Plugins permitidos por catálogo; configuración validada por esquema; permisos y transiciones de estado probados |
| **3.14.0** | Auditoría Competitiva para cursos piloto, con registro de resultados y XP auditable | 8–9 | Completar todos los casos de objeción/resolución; impedir doble puntuación y escrituras de XP/saldos por estudiantes; probar reglas con casos autorizados y rechazados |
| **3.15.0** | Ampliación gradual, reconciliación integral de datos y estabilización del conjunto de capacidades aprobadas | 9–10 | Comparar conteos e historiales, revisar métricas del piloto, ejecutar regresión de los flujos actuales y documentar recuperación operativa |
| **4.0.0** | Lanzamiento mayor del conjunto de v4 que ya haya sido validado y habilitado progresivamente | 11 | Cumplir el criterio de salida de la Fase 11, sincronizar versión/documentación y retirar compatibilidad antigua solo si ya no hay cursos o clientes que dependan de ella |

Las versiones son una **secuencia sugerida**, no un compromiso de publicar por calendario. Antes de iniciar cada entrega se confirma su alcance; si una parte no puede operar de forma segura y útil por sí sola, se agrupa con su dependencia. Si un lote visual o funcional se publica en varias ocasiones, se incrementa la versión correspondiente en cada publicación en producción. Las correcciones sin funcionalidad nueva usan `3.x.y`; los incrementos compatibles con nuevas capacidades usan `3.y.0`; reservar un cambio incompatible para `4.0.0` requiere justificarlo y anunciarlo.

### Puerta de salida común para cada versión de producción

Una fase no se considera publicable solo porque el código esté terminado. Cada entrega debe cumplir y registrar:

1. **Alcance pequeño y verificable:** describir qué cambia para usuarios, qué queda explícitamente fuera y qué cursos/roles recibirán la activación.
2. **Compatibilidad:** desplegar cambios aditivos; probar la aplicación anterior y la nueva contra el esquema durante la transición; conservar los datos históricos.
3. **Autorización real:** las reglas y operaciones de datos aplican rol, curso, matrícula, destinatario y módulo activo; ocultar botones no cuenta como control de acceso.
4. **Validación:** build de producción y pruebas específicas del flujo y sus regresiones; para reglas de Firestore, probar tanto operaciones permitidas como denegadas.
5. **Migración segura:** ejecución idempotente, conteos antes/después, respaldo y recuperación ensayada. No habilitar la migración masiva si falla una conciliación.
6. **Activación progresiva:** primero staging, luego uno o pocos cursos piloto, y ampliar solo si las métricas y la revisión operativa son satisfactorias.
7. **Observabilidad y reversión:** registrar errores relevantes sin exponer datos sensibles, establecer responsable/ventana de monitoreo y saber desactivar la función o volver a la aplicación anterior.
8. **Cierre de versión:** actualizar `package.json`, `PROJECT_INFO`, historial de versiones y notas de publicación en cada release; no dejar el número visible desfasado con lo desplegado.

La reversión de una versión no debe depender de borrar datos nuevos: mantener el esquema anterior legible hasta cerrar la migración y preferir desactivar la función o corregir datos mediante una operación idempotente. Si la entrega no tiene una reversión razonable, reducir su alcance o mantenerla en staging.

## Estrategia de pruebas

El repositorio no declara actualmente un script de tests en `package.json`. Durante el arranque de implementación se elegirá el nivel de prueba adecuado —incluyendo pruebas unitarias de reglas de cálculo, pruebas de integración con Firebase Emulator cuando sea viable y validación de reglas de Firestore— y se añadirán comandos reproducibles.

### Landing, tema visual y salida

- Landing accesible sin autenticación; login y rutas de invitación funcionan desde sus llamadas a la acción.
- Usuario autenticado que visita `/` llega al destino correcto; acceso directo a rutas privadas conserva las restricciones actuales.
- Metadatos en español, título, descripción y favicon correctos.
- Navegación por teclado, foco visible, contraste, etiquetas, errores y movimiento reducido.
- Capturas/manual QA de landing, login y páginas de roles en anchos móvil y escritorio con tema claro y oscuro.
- Regresión visual de botones, tarjetas, formularios, tablas, paneles, menú lateral y modales después de los cambios globales de CSS.
- Verificación del tamaño de bundles antes/después de división de código y carga diferida.
- Coherencia de versión entre paquete, interfaz, historial y documentación para 4.0.0.

### Registro, invitaciones y membresías

- Registro nuevo por invitación, con correo correcto e incorrecto.
- Cuenta existente que acepta invitación a otro curso o mundo y conserva el mismo UID.
- Invitación vencida, revocada, reutilizada, agotada o vinculada a otro correo.
- Reintentos concurrentes sin duplicar membresía ni matrícula.
- Perfil Google incompleto que continúa el flujo por invitación sin escoger mundo.
- Alumno sin invitación y controles que impiden obtener asociación no autorizada.
- Invitación docente válida, vencida, revocada, reutilizada o destinada a otro correo; aceptación sin elevación de rol ni ampliación de alcance.
- Docente existente invitado a otro mundo/categoría que conserva el UID y las membresías previas.
- Verificación de que una invitación y el dashboard resultante aplican la categoría del mundo, sin pedir al docente que la seleccione durante el registro.
- Corrección administrativa de membresías sin pérdida de XP o progreso.
- Restricción de invitaciones y cambios a los cursos/mundos que puede administrar cada docente.

### Módulos y valores por curso

- Combinaciones distintas de módulos habilitados en cursos diferentes.
- Acceso directo a una ruta con un módulo deshabilitado.
- Curso con QR apagado: no se ejecuta la medición de Puntualidad; los datos históricos siguen consultables.
- Creación, edición, orden, desactivación y archivo de valores personalizados.
- Renombrar un valor no altera ni reasigna su historial.
- Comprobación de totales, nivel y nota con casos de borde aprobados.
- Compatibilidad entre valores personalizados y categorías históricas.
- En mundos Educativos se conserva la presentación acordada de soft skills/maestría; en Emprendimiento el mismo dato y cálculo se presentan como Termómetro emprendedor en los dashboards docente y estudiante.
- Pruebas de escala, tramos, valores sin datos, límites y accesibilidad del termómetro; comprobar que una lectura categórica no se presente como precisión continua que el cálculo no ofrece.
- Cambiar la categoría de un mundo no debe ser una operación ordinaria ni alterar permisos, historiales o puntuaciones existentes.

### Teams, Gaming y XP

- Equipos por curso, pertenencias diferentes por curso, cupos y eliminación de membresías.
- Separación de XP personal, XP de Team y XP de soft skills según la política aprobada.
- Cambios de estado del plugin, entregas, revisiones, objeciones, respuestas, resolución y cancelación.
- Reintentos, acciones dobles, concurrencia y resolución repetida sin doble contabilización.
- Casos numéricos de reparto, deducción, redondeo y saldo insuficiente.
- Intentos de estudiante o docente sin autorización de modificar puntos, equipo, plugin o curso ajeno.

### Regresión del sistema

- Rankings global y por curso.
- Registro y aprobación de tareas y misiones.
- Sesiones QR y asistencia.
- Soft skills, rachas, justificaciones e historial.
- Menús y rutas por rol.
- Lectura de datos históricos después de migrar o desactivar módulos.

## Dependencias y orden recomendado

El orden evita construir módulos sobre una identidad o puntuación que después haya que reemplazar. Las entregas a producción se intercalan con el desarrollo; la Fase 10 (migración y despliegue gradual) aplica en cada una, no después de terminar las demás:

1. **Fase 0:** reglas de producto y esquema.
2. **Fase 0.5:** publicar la landing y luego los lotes visuales que pasen su revisión; puede avanzar en paralelo con decisiones de datos ya cerradas.
3. **Fases 1–3:** primero compatibilidad de identidad, luego administración/matrículas y finalmente invitaciones de estudiantes y docentes; publicar cada flujo cuando sea seguro por separado.
4. **Fase 4:** activar módulos por curso solo después de asegurar sus dependencias y sus autorizaciones.
5. **Fase 5:** publicar valores/evaluación, Bitácora/asignaciones/racha y Termómetro como incrementos separados cuando sus datos y fuentes estén listos.
6. **Fase 6:** habilitar Teams por curso antes de las funciones de Gaming que dependen de equipos.
7. **Fases 7–8:** publicar primero la estructura de Gaming y después Auditoría Competitiva en piloto.
8. **Fase 9:** implementar y validar la seguridad y puntuación en paralelo con cada función; la consolidación no sustituye esos controles tempranos.
9. **Fase 10:** ejecutar migración, monitoreo, pruebas de regresión y activación gradual en cada versión de producción.
10. **Fase 11:** mejorar calidad y rendimiento durante todo el recorrido; cerrar con el hito 4.0.0, sin retener las capacidades ya publicadas y estables bajo 3.x.

La seguridad no se posterga hasta el final: cada colección y operación nueva debe contar con sus controles desde que se introduce.

## Revisión general del código y recomendaciones adicionales

La revisión realizada cubrió la estructura de las 127 rutas listadas bajo `src`, los puntos de entrada, rutas, autenticación, estilos globales, versión, registro, cursos, membresías, puntuación, soft skills y reglas de Firestore, junto con build y lint. No es una auditoría exhaustiva línea por línea de cada componente ni una certificación de seguridad; los elementos siguientes son una línea base para priorizar dentro del trabajo 4.0.0.

### Hallazgos y mejoras recomendadas

1. **La experiencia de entrada no explica el producto.** La raíz redirige al dashboard protegido, `/login` es el acceso principal y el `index.html` tiene `lang="en"` y título genérico. La landing resuelve presentación, orientación y SEO básico sin alterar el login existente.
2. **El diseño global ya tiene una base reutilizable.** `index.css` contiene tokens de superficies, colores, texto, sombras, componentes y soporte oscuro. Conviene modernizar esa base, no rehacer todas las páginas. Las reglas automáticas de tema oscuro sobre clases Tailwind requieren regresión visual porque pueden afectar componentes heterogéneos.
3. **El sistema requiere una línea base de calidad.** `npm run build` pasó en esta revisión, mientras `npm run lint` terminó con 51 errores y 10 advertencias. Se recomienda reducirlos por lotes y evitar mezclar limpiezas extensas con la construcción de funcionalidades.
4. **La carga inicial merece atención.** Vite reportó un bundle JavaScript de cerca de 1.84 MB y advirtió sobre chunks grandes y una combinación de importación estática/dinámica de `enrollment.service.ts`. Usar carga diferida por rutas y medir el resultado antes de fijar un objetivo cuantitativo.
5. **La documentación y versión necesitan reconciliación.** El paquete y `PROJECT_INFO` muestran 3.0.2, pero el README muestra insignias y enlaces que parecen corresponder a otra versión o repositorio. La salida 4.0.0 debe actualizar todas las fuentes de versión y la descripción del producto en conjunto.
6. **Las operaciones del cliente y reglas de datos necesitan pruebas.** Firestore es la fuente de datos y varios servicios escriben desde el cliente; los flujos de inscripción, XP, membresías e invitaciones necesitarán pruebas de reglas y validaciones que no dependan solo de la interfaz.
7. **Errores y estados de espera pueden estandarizarse.** El barrido encontró usos de alertas, confirmaciones, recargas completas, registros de consola y tipos `any` en varias pantallas. Priorizar notificaciones accesibles y errores con contexto para los flujos nuevos; después migrar progresivamente los existentes sin cambiar el comportamiento de negocio inadvertidamente.
8. **Asegurar consistencia de experiencia entre roles.** La aplicación tiene áreas distintas para Admin, docente y estudiante, pero capacidades como Teams están ocultas o parcialmente implementadas. Mantener un inventario de funciones por rol/curso ayudará a evitar rutas inaccesibles o controles que solo estén ocultos en el menú.
9. **Preparar pruebas de interfaz críticas.** La aplicación combina formularios largos, temporizadores, QR, operaciones en tiempo real y estados de Firestore. Además de pruebas de lógica y reglas, conviene automatizar los caminos de login, invitación, inscripción, sesión QR, otorgamiento de XP y navegación de módulos.

Estas recomendaciones son mejoras de plataforma y estabilidad; no deben retrasar el alcance principal de la landing ni justificar una reescritura general del frontend.

## Decisiones confirmadas para v4

- Existen mundos Educativos y de Emprendimiento. La categoría se muestra como contexto y la determina el mundo asociado a la membresía; no se elige durante el registro. Cambiar la categoría de un mundo existente será una operación administrativa excepcional. Una misma cuenta puede participar en varios mundos con el mismo rol global; las invitaciones con un rol incompatible se rechazan.
- Admin invita docentes a un mundo específico. Al aceptar, el docente obtiene un espacio privado dentro de ese mundo y puede crear los cursos que necesite allí; no se le asigna automáticamente a cursos existentes. Una misma cuenta puede aceptar invitaciones a varios mundos y mantiene un espacio privado separado en cada uno. Admin puede administrar todos los espacios del mundo.
- Los estudiantes entran mediante invitación individual por correo a un curso específico; pueden invitar el docente propietario del curso o Admin. No hay inscripción directa ni masiva que evite aceptar el enlace. Las invitaciones se comparten por enlace, sin envío automático de correo ni carga masiva en esta primera versión. No hay alta pública: aceptar la invitación crea/reactiva las asociaciones autorizadas y el acceso comienza solo al completarse la aceptación.
- El docente ve y gestiona únicamente estudiantes matriculados en sus cursos; no puede consultar listas de estudiantes del mundo ni matrículas de cursos ajenos. Puede retirar con motivo la matrícula de su curso, con auditoría y sin borrar historial ni afectar otras asociaciones. Admin conserva control global de membresías de mundo y puede intervenir en cualquier matrícula.
- Admin mantiene un catálogo común de al menos diez valores clasificados por nivel/edad; cada docente selecciona los que habilita en su curso y no puede crear otros. Responsabilidad está disponible para misiones y Puntualidad es un valor reservado a QR.
- En evaluación educativa, cada valor tiene una meta y un peso positivo configurados por el docente. Su puntuación es `min(acumulado/meta, 1) × 100`; el resultado es el promedio ponderado 0–100. Admin define tablas comunes de nota y maestría con rangos contiguos sin huecos ni solapamientos y puede aprobar excepciones por curso. Los cambios de metas/pesos se aplican desde su fecha y las evaluaciones históricas conservan la configuración usada.
- El Termómetro emprendedor usa el cálculo aprobado de la Fase 5 y sustituye la presentación de maestría en mundos Emprendimiento, sin reutilizar las tablas educativas. Resiliencia, Iniciativa y Compañerismo son sus valores fijos de Proactividad en v4.
- Los rankings son por curso. Las actividades se asignan al curso completo por defecto y pueden dirigirse a estudiantes o Teams. Las tareas heredan el público de la misión y pueden reducirlo, nunca ampliarlo. Los cambios de audiencia preservan el historial; la membresía vigente del Team gobierna el acceso a actividades asignadas a ese equipo.
- La racha es por curso y se guarda en `user_streaks/{userId}_{courseId}`. Las membresías de Teams también son por curso; estudiantes pueden proponer equipos y solicitar cambios, sujetos a aprobación docente. Hay cupo máximo configurable por curso y cada estudiante solo puede integrar un Team activo por curso.
- En Auditoría Competitiva, el Team auditado y cada integrante activo al inicio de la instancia reciben +300 si no hay objeción fundada o +150 si la hay. La lista de integrantes queda congelada para la instancia. No se descuenta XP previo ni se remunera al auditor. El docente autorizado cierra la instancia y registra el evento inmutable; estudiantes no escriben XP ni saldos. No se usan Cloud Functions para este flujo en v4.
- En otros plugins, la instancia declara cuáles destinos de puntuación están permitidos y si la recompensa afecta ranking personal, ranking de Teams u otro indicador admitido. Los módulos configurables por curso son rankings, QR, soft skills, justificaciones, Teams y Gaming.
- Las objeciones de Auditoría Competitiva requieren motivo y evidencia, admiten una respuesta del equipo auditado y, en caso de desacuerdo, las resuelve el docente. El flujo completo y los casos numéricos constan en la Fase 8.

## Preparación operativa antes de habilitar las funciones

Estas tareas no son decisiones abiertas de producto; son datos y controles que deberán estar cargados o verificados antes de activar las funciones en producción:

1. Admin carga al menos diez valores con identificadores estables y clasificación por nivel/edad.
2. Admin carga las tablas comunes de nota y maestría en escala 0–100, valida que no tengan huecos ni solapamientos y aprueba las excepciones de curso necesarias.
3. Cada curso configura metas y pesos positivos para los valores activos; los pesos se normalizan en el promedio ponderado.
4. Firestore Rules y los servicios verifican membresía, rol, matrícula, módulo activo, destinatarios, cupos y autorización docente en cada operación; el usuario no obtiene acceso por conocer una URL.
5. Antes de migrar, se determinan las categorías de los mundos existentes y se revisan las matrículas explícitas sin conceder acceso por pertenecer solamente a un mundo.
6. Las reglas de puntuación y migración se prueban en emuladores y con eventos idempotentes antes de activar el nuevo flujo por curso.

## Resultado esperado

Al completar el plan, Kairos tendrá mundos Educativos y de Emprendimiento; usuarios incorporados al mundo y rol correctos mediante invitaciones de docentes por mundo y de estudiantes por curso, sin elegir categoría al registrarse y con una identidad reutilizable entre mundos; un espacio privado por docente dentro de cada mundo, con cursos propios y administración global para Admin; rosters limitados a la matrícula de cada curso, con invitaciones por correo y retiros de matrícula auditados sin afectar otros cursos; cursos configurables por el docente; tableros de soft skills/maestría educativa y un Termómetro emprendedor basados en reglas de evaluación coherentes; valores de soft skills propios de cada curso, con Puntualidad reservada al QR; Bitácora vinculada a esos valores y asignable al curso completo o a estudiantes elegidos; misiones y tareas con asignaciones persistidas y aplicadas de forma consistente; una racha alimentada por el valor y las fuentes configurados; módulos activables por curso; Teams funcionales y puntuados por curso; dinámicas de Gaming extensibles cuyo nombre puede personalizarse sin cambiar sus reglas; y controles administrativos, históricos y automatizados para mantener la integridad de los datos y la puntuación.

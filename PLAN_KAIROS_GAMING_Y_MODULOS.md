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
- Para la evaluación educativa, el docente configura un peso positivo y una meta para cada valor activo. Cada valor se normaliza a 0–100 como `min(acumulado/meta, 1) × 100`; la nota es directamente el promedio ponderado y conserva sus decimales. Admin puede configurar la tabla común de maestría en `educational_mastery_tables/educational`, con rangos contiguos en la escala 0–100. Los umbrales iniciales son 0, 51, 70, 85 y 100 para Entropía, Supervivencia, Operativo, Profesional y Leyenda, respectivamente; por tanto, Profesional cubre `85 ≤ nota < 100` y Leyenda corresponde a 100. Cada evaluación conserva una instantánea de la tabla vigente.
- Los valores configurables no reservados reciben XP manual del docente en cantidades de 5, 15 o 25, con motivo obligatorio; ese XP alimenta la evaluación del curso y no altera `users.xp_total` ni los rankings. Las fuentes existentes de Responsabilidad, Puntualidad y Proactividad conservan su comportamiento.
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

**Estado de implementación local — 27 de octubre de 2026 (pendiente de despliegue):** se añadió una sección de administración exclusiva para Admin con búsqueda por nombre, correo y UID; filtros por estado, mundo y curso; perfil, XP, membresías, matrículas y alertas de asociaciones incompletas o repetidas. Admin puede activar/desactivar membresías y matrículas con motivo obligatorio; cada cambio y su registro inmutable de actor, fecha y motivo se escriben juntos. Las operaciones conservan el UID, XP y progreso. En la pantalla docente, el roster ahora se limita a matrículas activas del curso; las invitaciones pendientes se separan de los matriculados y se generan por correo. El docente propietario puede retirar una matrícula de su curso con motivo y auditoría, sin afectar la membresía del mundo ni otros cursos; las altas directas/masivas y la reactivación docente quedan bloqueadas por reglas. Se añadieron pruebas de alcance y auditoría. El roster combina matrículas canónicas y legacy; la consulta collection-group está limitada por reglas a Admin y al docente propietario del curso.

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

**Estado de implementación:** implementación local completada para el alcance de esta fase; pendiente de revisión visual y despliegue. No se desplegó.

- El Termómetro emprendedor usa el XP registrado en los últimos siete días, ponderado 50% Responsabilidad, 20% Puntualidad y 30% Proactividad Disciplinada; esta última distribuye por defecto 40/30/30 entre Resiliencia, Iniciativa y Compañerismo, editable por curso. Requiere registros XP en tres días distintos. Admin define los cortes crecientes de Fría/Tibia/Caliente/Meraki; hasta guardarlos se muestra el XP calibrado sin zona. Las fuentes son los logs existentes de misiones, QR y reconocimientos, sin escrituras diarias de cálculo. El catálogo de doce valores es administrable por Admin; docentes/Admin eligen valores por curso con peso y meta positivos. Responsabilidad es obligatoria y Puntualidad sigue al módulo QR. `course_values` legacy no se reescribe.
- El motor de evaluación educativa normaliza acumulados por meta y calcula el promedio ponderado decimal. El docente puede guardar evaluaciones por estudiante en `courses/{courseId}/educational_evaluations`; cada registro conserva valores, pesos, metas, resultados y tabla de maestría usados. Las categorías sin fuente XP conectada aportan cero; evaluar no modifica XP ni reemplaza la nota histórica.
- Bitácora usa los valores activos del curso y conserva instantáneas de nombre. Las micro-misiones y actividades estándar admiten audiencias por curso o estudiantes seleccionados, publicación en fases y acceso histórico de solo lectura para destinatarios retirados. Las migraciones `migrate:daily-mission-audiences` y `migrate:mission-task-audiences` son de simulación por defecto y se validaron en emulador; no se ejecutaron contra producción.
- Las rachas ya son por curso en `user_streaks/{userId}_{courseId}`. El curso elige el valor de Bitácora que cuenta; QR y entregas estándar también contribuyen. Se fija la elegibilidad de Bitácora al enviar, se conservan escudos e hitos por curso y las reglas vinculan el débito de 100 XP al escudo adquirido en ese curso. Vistas y notificaciones consultan la racha del curso. No se migra la antigua racha global.
- Admin puede editar una cantidad variable de niveles de maestría por XP acumulado de los valores activos del curso. Los niveles iniciales usan 0/300/450/600/750 XP; el primer umbral es 0, los demás crecen y el último rango queda abierto. La nota educativa permanece como puntuación ponderada decimal de 0–100; cada evaluación nueva guarda también XP y una instantánea inmutable de la banda aplicada. Las instantáneas legacy siguen siendo legibles.
- Los valores activos del catálogo que no tienen una fuente de sistema reciben reconocimientos manuales de 5, 15 o 25 XP, con motivo obligatorio e historial docente. El XP queda en el registro del valor y no modifica `users.xp_total` ni rankings. Responsabilidad/Puntualidad mantienen sus fuentes automáticas; los flujos manuales existentes de Innovación, Resiliencia y Proactividad no cambian.

**Validación local del incremento:** `npm run build`, ESLint focalizado de páginas, tipos, utilidades y pruebas, las 34 pruebas unitarias y las 30 pruebas de reglas Firestore terminaron correctamente. `soft-skill.service.ts` conserva un diagnóstico preexistente de parámetro `_stageId` sin uso. La compilación conserva advertencias de tamaño de chunks e importación mixta de `enrollment.service.ts`; no bloquearon el build.

**Estado del Termómetro:** la integración local consulta logs de XP de Responsabilidad/Puntualidad y los tres valores de Proactividad en dashboards de estudiante/docente para mundos Emprendimiento. La edición de pesos por curso y los cortes globales de zona por Admin están disponibles; hasta que Admin guarde los cortes no se muestra zona. No se desplegó.

**Punto de reanudación:** las vistas de estudiante y docente consumen los valores activos del curso y sus acumulados; los cursos legacy sin configuración conservan su presentación anterior y Puntualidad se oculta cuando QR está desactivado. Los reconocimientos nuevos guardan el nombre del valor como snapshot validado por reglas, sin reescribir logs históricos ni modificar XP de ranking. Firestore Rules, el validador de dominio y el editor Admin aceptan de dos a cinco niveles de maestría y validan todos sus elementos. Los fallos del Termómetro se muestran sin impedir cargar el resto de datos en los dashboards. El catálogo, los logs existentes y el cálculo usan el mismo identificador `companierismo`; no se creó XP automático nuevo. No se desplegaron reglas ni se ejecutaron migraciones.

**Pendientes antes del despliegue:**

- Revisar por pantalla ambas vistas con valores personalizados y archivados, cursos legacy y QR apagado, en temas claro y oscuro.
- Antes de producción, revisar los cambios locales y ejecutar las puertas de salida comunes. No desplegar ni ejecutar migraciones sin instrucción explícita.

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

**Reglas vigentes para el cálculo (revisadas por XP):**

- Se suman los XP de los logs relevantes dentro de los últimos **7 días calendario**. El resultado es XP ponderado acumulado, no una nota limitada a 0–100.
- Los bloques mantienen pesos fijos: Responsabilidad 50%, Puntualidad 20% y Proactividad Disciplinada 30%.
- Proactividad siempre usa Resiliencia, Iniciativa y Compañerismo. Cada curso inicia con pesos internos 40/30/30, editables por Docente/Admin, cuya suma debe ser 100%.
- Las mediciones proceden del XP ya registrado por las fuentes activas: entregas/misiones para Responsabilidad, QR para Puntualidad y XP de los valores Resiliencia, Iniciativa y Compañerismo. Compañerismo no requiere una nota manual 0–100; los reconocimientos existentes generan el XP e historial.
- Se requieren registros XP en al menos **3 días distintos** de la ventana para calibrar; antes se muestra `Calibrando Termómetro (x/3 días con XP registrado)...` sin cifra ni zona.
- Las zonas Fría/Tibia/Caliente/Meraki conservan sus nombres. Admin configura sus tres cortes enteros y crecientes en XP; el rango Meraki queda abierto. No hay cortes por defecto: si no existe configuración, el dashboard muestra el XP ponderado calibrado e indica que Admin debe definir las zonas.
- No se crean funciones programadas ni escrituras diarias para calcular el Termómetro; student y teacher dashboards consultan las mismas fuentes y lógica.

**Presentación por categoría:**

- En cursos Educativos, mantener la presentación de soft skills y nivel de maestría definida para ese contexto.
- En cursos de Emprendimiento, presentar el resultado como **Termómetro emprendedor**, con XP ponderado, estado de calibración y zona cuando Admin haya configurado cortes. No presentar el resultado como nivel de maestría.
- La categoría del mundo selecciona la presentación; no cambia por sí sola los permisos, actividades, invitaciones, matrícula ni reglas de puntuación.
- Aplicar la presentación contextual tanto al dashboard docente como al del estudiante, con soporte para teclado, lector de pantalla y móvil.

**Criterio de aceptación:** los cálculos suman XP de la ventana móvil de siete días, aplican ambos niveles de ponderación, esperan tres días con registros y comparten fuente/cálculo entre dashboards docente y estudiante; la zona respeta los cortes configurados por Admin sin convertir el resultado a una escala 0–100.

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

**Estado:** implementación terminada y validada localmente; todavía no activable en producción. Con cuentas sintéticas se verificaron las solicitudes de estudiantes, su aprobación docente, la asignación y retirada de miembros, el contador de cupos, la ruta de gestión desde el curso y los rankings de estudiantes y Teams en ambos temas. La base y el servicio operan por curso; las páginas de estudiante consultan membresías nuevas con fallback de lectura histórica y ya no modifican la pertenencia global. El XP de Team en misiones resuelve la membresía del curso. Las reglas permiten consultar el roster para rankings solo a estudiantes activos matriculados en cursos con el módulo Rankings habilitado; protegen las lecturas de membresías inexistentes necesarias para la asignación docente y exigen que membresías e historial se escriban atómicamente. Las pruebas cubren solicitudes, aprobación/rechazo, asignación/remoción, eventos, cupos, roster de rankings y el cierre de escrituras globales. La reconciliación real no se ha ejecutado: el migrador opera en `dry-run` por defecto y su aplicación sigue condicionada a revisar el resultado, resolver conflictos y desactivar Teams en los cursos afectados.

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

**Estado de implementación local:** completado el catálogo controlado, la habilitación global de Admin, la selección por curso, el flujo de borrador y transiciones, las instantáneas de esquema y el historial inmutable con reglas Firestore. `competitive-audit` acepta por ahora únicamente parámetros vacíos; el flujo funcional de auditoría, participación de Teams y puntuación pertenece a la Fase 8. Validado con build, lint y pruebas locales del emulador; no se desplegó ni se migraron datos.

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

**Estado de implementación local de Fase 8:** completados la asignación Team-auditado/Team-auditor, el congelamiento de integrantes desde membresías canónicas, las entregas, revisiones, objeciones, respuestas y resoluciones docentes, junto con el historial inmutable, recompensas fijas y consulta en rankings de curso. La puntuación registra primero el evento y el estado del participante; después contabiliza de forma atómica la recompensa, el XP del Team y el contador de la instancia, permitiendo reintentar sin duplicar el premio. Verificado con build, ESLint, 40 pruebas unitarias y 43 pruebas de reglas locales; no se desplegó ni se escribieron datos de producción. En esa etapa, `RankingCurso` todavía usaba `users.xp_total` como base global.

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

**Política acordada para el ranking por curso:** se usa únicamente XP atribuible al curso; el saldo global histórico sin atribución fiable permanece en `RankingGlobal`. El XP de Team no se mezcla con el personal.

**Estado local de Fase 9:** añadido `course_xp_ledger` como libro inmutable de deltas personales por curso. Las rutas activas de tareas, misiones diarias, insignias de proactividad, premios manuales de misión y compras de escudos registran sus deltas; las reglas enlazan los cambios de `users.xp_total` con un evento nuevo y verificable. Las recompensas de Auditoría Competitiva generan eventos personales por integrante elegible, y los reintentos pueden completar los eventos del libro sin volver a sumar el XP del Team. `RankingCurso` deja de usar el saldo global como base y combina eventos del libro con fuentes históricas de tarea, proactividad y Gaming que ya identifican curso y estudiante. `RankingGlobal` y `TeamLeaderboard` conservan sus fuentes separadas.

**Reconciliación histórica preparada:** [migrate-daily-mission-course-xp.mjs](./scripts/migrate-daily-mission-course-xp.mjs) proyecta completitudes `approved` y `auto_approved` con XP positivo al libro, conserva el actor y la marca de tiempo disponibles, omite pendientes/rechazadas y las ya representadas, y no modifica `users.xp_total`. La simulación es el modo predeterminado; `--apply` crea eventos deterministas, vuelve a comprobar duplicados y verifica las escrituras. El proyecto `kairos-bcc81` está bloqueado por el script. Se valida en local con `node --test scripts/migrate-daily-mission-course-xp.test.mjs`; para simular contra emulador: `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run migrate:daily-mission-course-xp -- --project demo-kairos-phase1`. No ejecutar `--apply` contra producción; requiere plan de activación y autorización explícita posteriores.

El antiguo método de recompensa por misión que no tenía una prueba de finalización idempotente fue retirado; no reactivarlo sin una fuente verificable. El build y las suites unitarias y de reglas pasan localmente; no se desplegó ni se escribieron datos de producción.

### Fase 10 — Migración, regresión y salida única 4.0.0

**Objetivo:** reconciliar y validar las capacidades aprobadas de v4 sin perder cuentas, matrículas, puntuación ni actividad, y cerrar con una única versión 4.0.0. No se publicarán versiones intermedias 3.x de este trabajo; el historial 3.x existente se conserva como registro histórico.

**Estrategia:**

- Preparar migraciones idempotentes y verificables para usuarios con `world_id`, cursos, `syndicates`, `syndicate_id`, inscripciones, soft skills y XP existentes.
- Ejecutar conteos y reconciliaciones antes y después; guardar respaldo y preparar procedimiento de reversión.
- Mantener compatibilidad de lectura con datos antiguos durante la transición y convertirlos de forma explícita.
- Probar primero en entorno de desarrollo/emuladores y con datos de prueba; después de publicar 4.0.0, activar por grupos de cursos o función controlada.
- Monitorear errores de autorización, duplicados, invitaciones fallidas, inconsistencias de XP y errores de lectura.
- Preparar instrucciones para Admin y docentes antes de activar nuevas pantallas.
- Publicar las capacidades v4 como un único lanzamiento 4.0.0, con controles de activación que permitan habilitarlas gradualmente por curso. No crear versiones intermedias 3.x ni retirar el flujo anterior antes de verificar compatibilidad y recuperación.
- Definir para cada entrega cómo detener la activación, volver a la versión de aplicación anterior y corregir los datos migrados sin borrar historial.

**Criterio de aceptación:** los conteos e historiales afectados concuerdan con el origen; los cursos aún no activados conservan un flujo seguro; las migraciones son idempotentes, verificables y recuperables; build, regresión funcional y revisión visual en temas claro/oscuro pasan antes del único lanzamiento 4.0.0.

**Estado de implementación local de Fase 10:** el paquete y `PROJECT_INFO` identifican el trabajo local como 4.0.0; el historial y las notas finales se completarán al cerrar el alcance, conservando el historial 3.x. En Firestore Emulator se probaron, en orden, la clasificación de mundos y reconciliación de membresías de mundo/curso, seguida de la migración de Teams; ambas secuencias pasaron simulación, aplicación, verificación posterior y reejecución idempotente. Se confirmó que `users.xp_total` y `syndicates.total_xp` no cambiaron. Las migraciones de audiencias de misiones diarias, misiones y tareas también pasaron simulación, aplicación y reejecución, preservando publicaciones en curso y corrigiendo la atribución de curso de tareas según su misión. La migración de XP histórico se probó en emulador y no alteró saldos globales. Los migradores de audiencias usan `--project` explícito, modo simulación por defecto, lecturas paginadas y bloqueo de producción; el migrador de Teams requiere que su migración de membresías de curso ya esté aplicada y Teams desactivado en el curso. El inventario encontró un migrador antiguo de progreso huérfano que infiere destinos por orden y no tiene simulación ni verificación; se excluye de cualquier ejecución hasta definir una correspondencia determinista y segura. `npm test` pasa (56 unitarias y 44 de reglas), el build y ESLint focalizado pasan; `npm run lint` completo sigue con 31 errores y 3 advertencias. Con cuentas y datos sintéticos, los dashboards de Admin, docente y estudiante cargaron correctamente en Firebase Emulator y se revisaron visualmente en tema claro y oscuro; el acceso del estudiante a `/admin/dashboard` lo redirigió a su propio dashboard. En el emulador se ensayó la exportación e importación de un marcador sintético y se verificó su restauración; esto no acredita una recuperación integral de datos reales. El 31 de octubre de 2026, por autorización explícita, se desplegaron únicamente las reglas e índices de Firestore al proyecto `kairos-bcc81` (sin Hosting); las 44 pruebas de reglas pasaron antes del despliegue y Firebase confirmó el despliegue. El compilador de reglas emitió advertencias no bloqueantes de helpers sin uso/nombres y una variable sin uso. No se aplicó ninguna migración de datos en producción. La simulación solicitada de membresías de mundo/curso requiere un JSON de clasificación explícita por `worldId`, que no está en el repositorio ni fue proporcionado; por tanto, tampoco se continuó con Teams, que depende de esas membresías. Pendiente: recibir ese mapa, revisar la simulación antes de cualquier escritura, completar el inventario de datos legacy y una ruta segura para el migrador de progreso huérfano, una recuperación integral en entorno autorizado, notas e historial finales 4.0.0, y aprobación de la ventana de activación. La revisión visual cubrió los dashboards de escritorio, no todas las rutas ni tamaños responsive.

**Actualización de migración de producción (31 de octubre de 2026):** a solicitud del usuario se simuló `migrate-world-memberships.mjs` contra `kairos-bcc81`, sin `--apply`. La consulta confirmó que todos los mundos ya tienen categoría (`worldCategoryUpdates: 0`), por lo que no se requiere el JSON de categorías; no obstante, se detectaron tres membresías de mundo existentes cuyos campos no coinciden con sus perfiles. Un informe mínimo confirmó que en los tres casos el perfil figura activo y la membresía de mundo inactiva; mundos y roles coinciden. El migrador abortó por esos conflictos, con cero escrituras propuestas de membresías de mundo o curso. `firestore:backups:list` y `firestore:backups:schedules:list` no encontraron respaldos ni programación, y la base informa PITR desactivado. El usuario indicó que gestionará un respaldo antes de continuar. En consecuencia, no se aplicó ningún cambio de datos ni se simuló Teams: primero hay que confirmar si las membresías inactivas son intencionales y contar con un respaldo recuperable aprobado. Esta simulación corrige la nota anterior: las categorías ya están asignadas y no se necesita el JSON. Tampoco se deben sortear los bloqueos de producción de las migraciones de audiencias o XP.

El usuario confirmó conservar inactivas las tres membresías discrepantes. Se añadió a `migrate-world-memberships.mjs` una lista de excepciones explícita, validada contra usuario, mundo, rol y estado existente; una excepción no crea matrícula activa de curso y cualquier matrícula legada activa en conflicto detiene la migración. Las 11 pruebas unitarias de este migrador y ESLint focalizado pasaron. La nueva simulación de producción preservando solo esos tres casos reportó 0 cambios de categorías, 0 membresías de mundo o curso por crear, 3 excepciones preservadas y 0 conflictos. La simulación de Teams también reportó 0 membresías propuestas y 0 conflictos. Por tanto, las migraciones de membresías de mundo/curso y Teams no requieren escrituras en el estado actual. No se inició ninguna migración de audiencias o XP, cuyos scripts bloquean explícitamente producción. Sigue pendiente confirmar un respaldo recuperable antes de cualquier futura escritura.

La inspección de solo lectura con los mismos planificadores de migración encontró en producción 45 misiones diarias, 23 misiones y 61 tareas que requieren normalizar audiencia, sin conflictos; la reconciliación histórica propone 350 entradas para `course_xp_ledger` (11.880 XP), no encuentra entradas ya reconciliadas ni conflictos, y no modifica saldos globales. Son propuestas de simulación, no escrituras. Por autorización explícita del usuario se añadieron a los tres scripts de audiencias/XP simulaciones de producción y escritura condicionada a `--apply --confirm-production`; sin ambos flags no escriben. Las pruebas unitarias completas pasan (62/62) y ESLint focalizado pasa. Los tres CLI oficiales volvieron a simular en producción con los mismos conteos y cero conflictos. No se aplicaron porque el usuario aún no tiene listo el respaldo recuperable solicitado.

Esta actualización prevalece sobre el estado local anterior: las categorías de mundos ya estaban asignadas; reglas e índices sí se desplegaron en `kairos-bcc81`; las membresías de mundo/curso y Teams no requieren escrituras; y las propuestas pendientes son las migraciones de audiencias y XP indicadas arriba. A la espera del respaldo, no se ejecutó ningún comando con `--apply`.

**Cierre de migraciones de producción (31 de octubre de 2026):** el usuario decidió continuar sin respaldo y autorizó la ejecución directa en `kairos-bcc81`. Se aplicaron secuencialmente 45 audiencias de misiones diarias; 23 audiencias de misiones y 61 de tareas; y 350 eventos históricos de XP (11.880 XP) en `course_xp_ledger`. Cada migrador volvió a leer los datos y verificó sus escrituras; todos reportaron cero conflictos. La migración de XP confirmó `balancesChanged: false`, por lo que no modificó `users.xp_total`. No se aplicaron cambios de membresías de mundo/curso o Teams, ya que las simulaciones indicaron que no había nada que crear. El proyecto no tenía respaldos ni programación de respaldos y PITR estaba desactivado; la ejecución se hizo sin respaldo por decisión expresa del usuario. Reglas e índices ya se habían desplegado por separado; Hosting no se desplegó ni modificó.

### Fase 11 — Calidad técnica y rendimiento posteriores al lanzamiento

**Objetivo:** continuar estabilizando la experiencia y el rendimiento después de la salida 4.0.0, sin crear versiones intermedias como requisito para cerrar la Fase 10.

**Trabajo:**

- Continuar reduciendo los errores de lint por prioridad; la limpieza general continúa después del lanzamiento.
- Reducir el peso de carga inicial de la aplicación. La línea base medida antes de la división por rutas generó un bundle JavaScript principal de 2.076 MB sin comprimir (532.71 kB gzip) y chunks superiores a 500 kB; priorizar carga diferida de rutas privadas pesadas.
- Resolver o documentar la mezcla de importación estática y dinámica de `enrollment.service.ts` señalada por Vite, después de confirmar si afecta la división de chunks deseada.
- Ampliar gradualmente las pruebas automatizadas reproducibles para reglas de cálculo, flujos críticos, autorizaciones y regresiones.
- Evaluar accesibilidad y responsive: etiquetas y nombres accesibles, errores de formulario, foco y teclado, contraste, navegación móvil y controles de interacción.
- Actualizar datos de compatibilidad de navegadores únicamente dentro del flujo normal de actualización de dependencias, con una revisión de impacto; la compilación observada avisa que Browserslist y Baseline están desactualizados.
- Revisar límites de tamaño y formatos de medios. El logo importado observado ocupa aproximadamente 374 kB y puede optimizarse si las mediciones de rendimiento lo justifican.
- Incorporar métricas de errores y rendimiento apropiadas sin registrar datos sensibles; verificar que la landing no revele información privada ni consuma datos de usuario para renderizar contenido estático.

**Avance local de Fase 11:** se cambiaron las páginas privadas de Admin, docente y estudiante a importación diferida, incluida la carga por ruta de QR Scanner y los paneles de cada rol; `Suspense` muestra un estado accesible mientras se descarga una página. La compilación pasó y genera 106 chunks JavaScript. El chunk de entrada pasó de 2.075,67 kB (532,71 kB gzip) a 901,17 kB (256,78 kB gzip): reducción del 56,6 % sin comprimir y 51,8 % gzip. La única dependencia JavaScript estática inicial medida es ese chunk de entrada. QR Scanner queda diferido y pesa 423,09 kB (111,54 kB gzip). Ya no aparece la advertencia de mezcla de importación estática/dinámica de `enrollment.service.ts`; sigue la advertencia de chunk superior a 500 kB. Se propone como presupuesto de entrada máximo 1.000 kB sin comprimir y 300 kB gzip, que el build actual cumple. `npm run test:unit` pasó (62/62); ESLint focalizado en `App.tsx` pasó. Se retiraron dos errores triviales de lint (un import y una variable de loop sin uso); la auditoría completa actual reporta 29 errores y 3 advertencias. Smoke test del landing en viewport de 390 px: sin overflow horizontal; login conserva etiquetas accesibles de correo y contraseña. No se validaron visualmente todavía todas las rutas privadas ni el responsive por rol.

**Actualización de rendimiento (1 de noviembre de 2026):** se separó la inicialización de Firebase Auth de Firestore, se difirió la consulta del perfil hasta que existe una sesión y se cargan bajo demanda el layout privado y las páginas por ruta. La carga inicial ya no incluye el chunk de Firestore ni las rutas privadas: el chunk de entrada mide 366,90 kB (115,99 kB gzip), frente a 901,17 kB (256,78 kB gzip), una reducción del 59,3 % y 54,8 %, respectivamente. El chunk más grande ahora es QR Scanner, diferido, con 423,44 kB (111,74 kB gzip); el build ya no emite la advertencia de chunk superior a 500 kB. `npm run build`, `npm run test:unit` (62/62) y ESLint focalizado en los módulos cambiados pasan.

**Actualización de lint (1 de noviembre de 2026):** se corrigieron errores de tipos `any`, una expresión condicional usada como sentencia, props/estado/argumentos sin uso y una dependencia faltante en el efecto de gestión de sesiones. El lint completo baja de 29 a 17 errores y de 3 a 2 advertencias; los errores restantes se concentran en scripts de diagnóstico/migración, exportaciones de contextos/componentes y efectos de hooks que requieren una revisión funcional propia. `npm run build` y `npm run test:unit` (62/62) pasan.

**Cierre de la línea base de lint (1 de noviembre de 2026):** se tiparon los datos de scripts sin `any`, se documentaron con supresiones puntuales las exportaciones intencionales que comparten módulos con componentes React y se refactorizaron los hooks de timer, Firestore y paginación para retirar actualizaciones síncronas de estado en efectos. Las restricciones usadas por rankings ahora conservan identidad entre renders, evitando resuscripciones innecesarias. `npm run lint` pasa sin errores ni advertencias; `npm run build` y `npm test` pasan (62 pruebas unitarias y 44 de reglas de Firestore).

**Auditoría pública responsive y de accesibilidad (1 de noviembre de 2026):** se probaron landing, login y registro en anchos de 320, 391, 768 y 1280 px; no se detectó overflow horizontal. En landing y registro hay un único `h1`, las páginas tienen su landmark principal, los controles visibles tienen nombre accesible y en login ambos campos mantienen etiquetas asociadas. La navegación por teclado encontró que el enlace “Saltar al contenido” cambiaba el fragmento pero dejaba el foco en `body`; el destino ahora tiene `tabIndex={-1}` y la prueba confirma foco en `#contenido`. Los errores de autenticación del login ahora usan una alerta viva asertiva. `npm run lint`, `npm run build` y `npm test` pasan (62 unitarias y 44 de reglas). Esta revisión no autenticó cuentas ni cubrió rutas privadas.

**Optimización del logo (1 de noviembre de 2026):** los PNG idénticos de `public` y `src/assets` se redujeron de 1280×1340 y 374.469 bytes cada uno a 512×536 y 83.916 bytes (−77,6 %). Las páginas ahora usan la URL pública única del favicon en vez de importar una segunda copia al bundle; `dist` contiene solo `dist/isotipo.png`, y el login confirmó carga correcta a 80 px. Se mantienen PNG y canal alfa para conservar compatibilidad de favicon y transparencia. `npm run build`, `npm run lint` y `npm test` pasan (62 unitarias y 44 de reglas).

**Auditoría autenticada responsive y de teclado (1 de noviembre de 2026):** con cuentas y datos sintéticos en Firebase Emulators se probaron los dashboards de Admin, docente y estudiante a 320, 390, 768 y 1280 px; no se detectó overflow horizontal del documento. En la navegación móvil se verificó el ciclo de foco con Tab y Mayús+Tab, el cierre con Escape y el retorno del foco al activador. La prueba encontró que antes se podía tabular fuera del menú; ahora, mientras está abierto, la navegación se expone como diálogo modal y el foco queda contenido hasta cerrar. El menú se probó para los tres roles, incluido el menú Admin de 13 controles enfocables. `npm run lint`, `npm run build` y `npm test` pasan (62 pruebas unitarias y 44 de reglas de Firestore). La revisión cubre los dashboards y la navegación, no todas las rutas internas ni una matriz de navegadores.

**Actualización de compatibilidad (1 de noviembre de 2026):** se actualizaron en el lockfile `caniuse-lite` a `1.0.30001820` y `baseline-browser-mapping` a `2.11.34` con `update-browserslist-db`, sin cambiar dependencias directas ni la selección de navegadores objetivo. La revisión de impacto confirmó que el build sigue pasando y ya no muestra avisos de datos Browserslist/Baseline. No se hizo una certificación en motores de navegador distintos.

**Métricas con privacidad (1 de noviembre de 2026):** se añadió captura de Web Vitals (CLS, FCP, INP, LCP y TTFB) y de errores de ejecución/promesas no controladas. Está desactivada cuando `VITE_KAIROS_TELEMETRY_URL` no está configurada; solo admite un endpoint del mismo origen, omite credenciales y referrer, limita errores por carga y no envía mensajes, stack traces, rutas, identificadores ni contenido de usuario. La configuración de ejemplo documenta el endpoint opcional. **No se ha configurado ni implementado un receptor**, así que no hay envío ni almacenamiento de métricas en producción hasta aprobar y habilitar ese endpoint.

**Revalidación responsive pública (1 de noviembre de 2026):** landing, login y registro se comprobaron en Chromium a 320, 391, 768 y 1280 px; no hubo desbordamiento horizontal, cada página expone un `main` y un `h1`, y los controles visibles tienen nombre accesible. La prueba detectó que Login no tenía landmark `main`; se corrigió. Los campos de login mantienen etiquetas asociadas. Esta prueba no sustituye la revisión de todas las rutas autenticadas ni la matriz de navegadores.

**Medición de producción (1 de noviembre de 2026):** auditoría de solo lectura de `https://kairos.merakisys.ia.bo`, sin iniciar sesión ni modificar el hosting. La página pública responde y no solicita datos de Firebase; a 320, 390, 768 y 1280 px no presenta overflow horizontal. En la matriz cada página tuvo un solo `h1` y controles con nombre accesible; login en producción aún no expone landmark `main`, aunque ya se corrigió en el código local. El HTML enviado pesa 677 bytes; los recursos estáticos observados son el bundle JavaScript de entrada de 2.075.667 bytes, CSS de 185.111 bytes y `isotipo.png` de 374.469 bytes. En comparación, el build local actual tiene un chunk de entrada de aproximadamente 367 kB (116 kB gzip) y logo optimizado de 83.916 bytes. La diferencia indica que producción aún no contiene esas mejoras locales; corresponde publicarlas manualmente después de la aprobación habitual. Las mediciones puntuales de red dependen de caché, ubicación y conexión, no representan percentiles reales de usuarios. La web publicada aún no contiene el módulo de métricas y no envía Web Vitals.

**Identidad y login (Fase 11):** se reemplazó el isotipo por la nueva "M" poligonal, recortado y optimizado a 512×512 (~160 kB, antes 811 kB), con favicons nuevos (`favicon.ico`, 32 px, 192 px y `apple-touch-icon`) enlazados en `index.html`. El login se rediseñó con layout dividido, panel de marca con aurora y chips, tarjeta de formulario, soporte de modo oscuro, `prefers-reduced-motion` y `forced-colors`, y el titular "Aprende, avanza y crece." en lugar de "Gestión de tiempo inteligente". Verificado sin overflow a 320/390/768/1440 px, con un solo `main` y un solo `h1`; build, lint y `npm test` pasan. Pendiente de publicación manual en OrangeHost.

**Rediseño "Aurora" del layout autenticado (Fase 11):** los tokens y componentes globales de `src/index.css` adoptan la paleta del nuevo isotipo (degradado verde→azul, `--gradient-brand`) para admin, docente y estudiante: fondo con resplandores suaves, `.card` con radio 1.5rem, borde degradado y elevación al pasar el cursor (sin movimiento con `prefers-reduced-motion`), `.stat-card` con acento superior, y botón primario verde→azul. Sidebar con marca "Kairos by Merakisys", etiqueta de sección por rol, enlace activo con indicador e ícono en degradado y tarjeta de lema; Header con botones de ícono unificados, avatar con anillo y rol visible; Footer compacto con insignia de versión. Sin cambios de lógica ni rutas; build y lint pasan. Pendiente: revisión visual con sesión iniciada en los tres roles.

**Pendiente de Fase 11:** aprobar/implementar el receptor propio y configurar la URL solo cuando su almacenamiento, retención y acceso estén definidos; publicar manualmente las mejoras locales tras revisión; revisar responsive/accesibilidad de las rutas privadas internas restantes y hacer pruebas en navegadores motores/dispositivos acordados. La fase sigue abierta hasta completar y aprobar esos puntos.

**Criterio de aceptación:** mejoras de rendimiento medidas; plan de lint con línea base y errores críticos reducidos; flujos principales cubiertos por pruebas; presupuesto de carga definido; cambios visuales responsive, accesibles y aprobados. Estas mejoras no crean versiones previas a 4.0.0.

## Fase 12: Panel TV del docente (tiempo real)

**Objetivo:** pantalla de proyección para el salón, en `/docente/cursos/:courseId/panel-tv`, sin menú lateral ni cabecera, que muestre en tiempo real qué pasa en la clase del día: equipos, integrantes presentes por QR y XP ganado hoy.

**Análisis del código existente (sin colecciones nuevas en el MVP):**
- Equipos: `syndicates` (por `course_id`) y membresías `course_team_memberships/{uid}/course_teams/{courseId}` (consulta por `collectionGroup` con `course_id`); el docente ya puede leerlas.
- Presencia: `class_sessions` (sesión activa/del día) y `attendance_records` por `session_id` (puntual o tarde); el docente puede listarlas.
- XP del día: `course_xp_ledger` (tareas, misiones, gaming, manuales) y `soft_skills_log` (puntualidad y valores, con `granted_at`). `proactividad` se descuenta del log cuando ya está en el ledger, igual que en `aggregateCourseXPByUser`.
- Tiempo real: el Panel TV usa suscripciones propias para sesiones, asistencia, XP, actividades y gaming. Se requieren índices para `course_xp_ledger` y para la colección de grupo `rewards` (`course_id` + `created_at`).
- Privacidad: el panel muestra nombres de los integrantes que se registraron por QR; solo lo abre el docente del curso y no se publica por enlace.

**Fases:**
1. **MVP lectura en vivo:** lógica pura de tablero con pruebas (`src/utils/tv-panel.ts`), hook con `onSnapshot` (sesión del día, asistencia, ledger, log, equipos, membresías), pantalla TV con equipos, integrantes presentes/ausentes, XP de hoy por equipo y por estudiante, y feed de últimos eventos; botón de pantalla completa y acceso desde el detalle del curso; índice de Firestore.
2. **Experiencia TV:** tipografía grande y alto contraste, animación de XP al llegar (respetando `prefers-reduced-motion`), reloj/estado de la sesión, código QR visible para registrarse, rotación automática de vistas (equipos / ranking del día / feed / QR), modo claro/oscuro.
3. **Gaming y actividades en pantalla:** mostrar la instancia de gaming activa con su estado y el XP otorgado al auditar; actividades/misiones del día con su valor y XP definidos por el docente. Mostrar únicamente actividades generales listas para todo el curso, evitando revelar asignaciones individuales en la pantalla proyectada.
4. **Control del docente y privacidad:** opciones para ocultar nombres completos (solo nombre de pila/iniciales), pausar/congelar la pantalla y elegir qué secciones mostrar; persistidas por curso.
5. **Resumen del día:** al cerrar la sesión, resumen "qué pasó hoy" (asistencia, XP por equipo, mejores momentos) y exportación.
6. **Operación de asistencia:** desde Gestión de sesiones, anular registros QR con motivo y auditoría inmutable; permitir un nuevo escaneo solo mientras la sesión siga activa; corregir a puntual y completar los 5 XP de forma idempotente. Mantener sincronizados XP, estadísticas y contadores, y excluir anulaciones de la asistencia del estudiante y del Panel TV.
7. **Calidad:** pruebas de reglas de lectura, prueba de rendimiento con curso grande (límites de consulta y chunks), accesibilidad y matriz de navegadores/TV.

**Estado:** Fases 1–5 y los controles operativos de asistencia implementados localmente. La Fase 2 agrega QR grande de la sesión activa y código manual; la rotación por equipos/ranking/actividad/retos y gaming está disponible cada 25 segundos, pero inicia pausada para mantener visible el registro. En las vistas de datos el QR permanece fijo a la derecha; en pantallas estrechas pasa arriba y conserva su vista dedicada a tamaño grande. También incluye tema claro/oscuro, animación de XP entrante y respeto de `prefers-reduced-motion`. La Fase 3 muestra actividades diarias generales con valor y XP, gaming activo/actualizado con estado y equipos auditores, y recompensas auditadas del día en tiempo real; no expone misiones asignadas individualmente. La Fase 4 persiste por curso los modos de privacidad (nombre + inicial, iniciales o nombre completo) y las vistas permitidas; la regla limita lectura/escritura al administrador o docente autorizado y rechaza configuraciones inválidas. La vista congela localmente los datos y el reloj de esta pantalla, incluida la sesión/QR capturados, y se reanuda explícitamente; no conserva snapshots al cerrar la pantalla. La Fase 5 abre el resumen al finalizar la sesión, con asistencia puntual/tardía/ausencias, XP diario por equipo y las tres mayores recompensas personales; se puede reabrir y exportar a CSV, aplicando el nivel de privacidad configurado y bloqueando la exportación si alguna suscripción reporta error. Gestión de sesiones conserva los registros anulados en una sección de auditoría, permite reescaneo únicamente con la sesión activa y ofrece completar la puntualidad a 5 XP; las correcciones actualizan en una transacción el registro, el XP, las estadísticas y los contadores. Los anulados no aparecen como presentes en la app del estudiante ni en el Panel TV. Build, ESLint focalizado, 69 pruebas unitarias y 45 pruebas de reglas Firestore pasan. Pendiente: probar las suscripciones con datos en emuladores, revisar visualmente en TV y publicar manualmente reglas e índices antes de usarlo en producción. La Fase 7 de calidad sigue pendiente; no se desplegó.

## Plan de lanzamiento único 4.0.0

**Objetivo:** entregar las capacidades aprobadas como una sola versión 4.0.0, sin crear versiones intermedias 3.x para este ciclo. La implementación, migración de ensayo y validación avanzan por lotes; antes del lanzamiento se conserva el historial anterior, y después la activación funcional puede ampliarse gradualmente por curso.

La salida 4.0.0 requiere build y regresión aprobados, pruebas de reglas con operaciones permitidas y denegadas, simulación de migraciones, conteos reconciliados, respaldo y recuperación ensayada, documentación operativa, revisión por pantalla de temas claro/oscuro y metadatos sincronizados en `package.json`, `PROJECT_INFO`, historial, pie de página y README. El paquete y `PROJECT_INFO` usan 4.0.0 desde el inicio de esta fase; se completan el historial y las notas al cerrar el alcance. No se crean versiones intermedias ni se eliminan registros históricos 3.x.

La activación posterior puede ser gradual por curso sin publicar versiones intermedias. La reversión no debe depender de borrar datos nuevos: mantener el esquema anterior legible y preferir desactivar la función o corregir datos mediante una operación idempotente. No ejecutar migraciones ni despliegues en producción como parte de esta preparación local.

## Estrategia de pruebas

El repositorio dispone de pruebas unitarias mediante `npm run test:unit` y pruebas de reglas con Firebase Emulator mediante `npm run test:rules`. Las migraciones nuevas deben tener una simulación reproducible, pruebas del plan puro, aplicación idempotente y verificación posterior en emulador.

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

El orden evita construir módulos sobre una identidad o puntuación que después haya que reemplazar. Las pruebas, migraciones de ensayo y controles de seguridad acompañan todo el desarrollo; la publicación se concentra en una sola versión 4.0.0:

1. **Fase 0:** reglas de producto y esquema.
2. **Fase 0.5:** terminar la landing y lotes visuales con revisión; pueden avanzar en paralelo con decisiones de datos ya cerradas.
3. **Fases 1–3:** completar compatibilidad de identidad, administración/matrículas e invitaciones de estudiantes y docentes.
4. **Fase 4:** asegurar configuración de módulos por curso, sus dependencias y autorizaciones.
5. **Fase 5:** terminar valores/evaluación, Bitácora/asignaciones/racha y Termómetro con datos y fuentes listos.
6. **Fase 6:** verificar Teams por curso antes de las funciones de Gaming que dependen de equipos.
7. **Fases 7–8:** completar estructura de Gaming y Auditoría Competitiva con regresión; el piloto controlado se activa tras 4.0.0.
8. **Fase 9:** implementar y validar la seguridad y puntuación en paralelo con cada función; la consolidación no sustituye esos controles tempranos.
9. **Fase 10:** completar migraciones, reconciliaciones, pruebas de regresión y puerta de salida; publicar una sola versión 4.0.0 y ampliar luego la activación por curso.
10. **Fase 11:** continuar mejoras de calidad y rendimiento después de 4.0.0, sin crear versiones previas como requisito del lanzamiento.

La seguridad no se posterga hasta el final: cada colección y operación nueva debe contar con sus controles desde que se introduce.

## Revisión general del código y recomendaciones adicionales

La revisión realizada cubrió la estructura de las 127 rutas listadas bajo `src`, los puntos de entrada, rutas, autenticación, estilos globales, versión, registro, cursos, membresías, puntuación, soft skills y reglas de Firestore, junto con build y lint. No es una auditoría exhaustiva línea por línea de cada componente ni una certificación de seguridad; los elementos siguientes son una línea base para priorizar dentro del trabajo 4.0.0.

### Hallazgos y mejoras recomendadas

1. **La experiencia de entrada no explica el producto.** La raíz redirige al dashboard protegido, `/login` es el acceso principal y el `index.html` tiene `lang="en"` y título genérico. La landing resuelve presentación, orientación y SEO básico sin alterar el login existente.
2. **El diseño global ya tiene una base reutilizable.** `index.css` contiene tokens de superficies, colores, texto, sombras, componentes y soporte oscuro. Conviene modernizar esa base, no rehacer todas las páginas. Las reglas automáticas de tema oscuro sobre clases Tailwind requieren regresión visual porque pueden afectar componentes heterogéneos.
3. **El sistema requiere una línea base de calidad.** La última ejecución de `npm run lint` reportó 31 errores y 3 advertencias; deben reducirse por prioridad y sin mezclar limpiezas extensas con la construcción de funcionalidades.
4. **La carga inicial merece atención.** El build actual reporta un bundle JavaScript de 2.07 MB y advierte sobre chunks grandes y una combinación de importación estática/dinámica de `enrollment.service.ts`. Usar carga diferida por rutas y medir el resultado antes de fijar un objetivo cuantitativo.
5. **La documentación y versión necesitan reconciliación.** El código local ya se identifica como 4.0.0; el README conserva insignias o enlaces antiguos/genéricos. La salida actualizará todas las fuentes de versión y la descripción del producto en conjunto, sin agregar versiones intermedias.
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

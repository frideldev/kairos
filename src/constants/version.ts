/**
 * Información del proyecto Kairos
 */
export const PROJECT_INFO = {
  name: 'Kairos',
  currentVersion: '4.2.0',
  developer: 'Fridel Baldiviezo',
  year: 2026,
  description: 'Plataforma Gamificada de Evaluacion del Ser'
};

/**
 * Tipo para las categorías de cambios en las versiones
 */
export type ChangeCategory = 'feature' | 'improvement' | 'fix';

/**
 * Interfaz para los cambios individuales
 */
export interface VersionChange {
  category: ChangeCategory;
  description: string;
  reportedBy?: string; // Persona que reportó el bug o hizo la sugerencia
}

/**
 * Interfaz para las versiones
 */
export interface Version {
  version: string;
  date: string;
  title: string;
  changes: VersionChange[];
}

/**
 * Historial de versiones de Kairos
 * Las versiones más recientes aparecen primero
 */
export const VERSION_HISTORY: Version[] = [
  {
    version: '4.2.0',
    date: '8 de Diciembre, 2026',
    title: 'Arquitectura Cloud Functions v2, Seguridad Transaccional y Rendimiento',
    changes: [
      {
        category: 'fix',
        description: 'Migración del núcleo operativo a 8 Cloud Functions v2 con validación estricta en servidor (reloj oficial para asistencia QR, entregas puntuales, permisos por rol y control de accesos)'
      },
      {
        category: 'improvement',
        description: 'Operaciones atómicas en base de datos: el registro de asistencia, aprobación de misiones, Bitácora del Héroe, Termómetro Emprendedor y rachas por curso se procesan en una sola transacción sin desincronizaciones'
      },
      {
        category: 'feature',
        description: 'Optimización de carga y consumo en la nube mediante caché inteligente con TanStack Query, carga diferida de guardianes y modularización de paneles de monitoreo y misiones'
      },
      {
        category: 'feature',
        description: 'Endurecimiento de reglas de seguridad de Firestore y control de concurrencia para soportar escaneos QR simultáneos en aula'
      }
    ]
  },
  {
    version: '4.1.1',
    date: '16 de Noviembre, 2026',
    title: 'Bug en Invitacion de Matriculacion',
    changes: [
      {
        category: 'fix',
        description: 'Corrección de bug en Invitación de Matriculación: se solucionó un error que impedía a los docentes enviar invitaciones a estudiantes para matricularse en cursos'
      }
    ]
  },
  {
    version: '4.1.0',
    date: '10 de Noviembre, 2026',
    title: 'Importador de CSV para Asertiva, Bug en Misiones',
    changes: [
      {
        category: 'feature',
        description: 'Importador de CSV para Asertiva: permite a docentes subir archivos CSV con respuestas de estudiantes y asignarles XP automáticamente'
      },
      {
        category: 'fix',
        description: 'Corrección de bug en Misiones: se solucionó un error que impedía la correcta visualización de misiones en el dashboard del estudiante'
      }
    ]
  },
  {
    version: '4.0.0',
    date: '31 de Octubre, 2026',
    title: 'Teams por curso, Kairos Gaming y XP atribuible',
    changes: [
      {
        category: 'feature',
        description: 'Los estudiantes pueden pertenecer a Teams distintos en cada curso; docentes gestionan solicitudes, integrantes y cupos, y los rankings muestran los resultados del curso correspondiente'
      },
      {
        category: 'feature',
        description: 'Kairos Gaming incorpora un catálogo controlado de plugins, configuración por curso e instancias con historial auditable de cambios y transiciones'
      },
      {
        category: 'feature',
        description: 'Auditoría Competitiva permite entregas, revisiones, objeciones y resoluciones docentes, con recompensas fijas de XP registradas una sola vez'
      },
      {
        category: 'improvement',
        description: 'El XP personal atribuible a cada curso se registra en un ledger inmutable; los rankings de curso ya no usan el saldo global como sustituto'
      },
      {
        category: 'fix',
        description: 'Las recompensas personales y de Team se aplican de forma idempotente y las reglas de Firestore restringen quién puede registrar puntuaciones y membresías'
      },
      {
        category: 'improvement',
        description: 'Misiones y tareas admiten audiencias por curso o estudiantes seleccionados, conservando el curso de origen y las publicaciones en curso durante la transición'
      },
      {
        category: 'improvement',
        description: 'Se preparan migraciones paginadas, simulables y verificables para membresías, audiencias y XP histórico, con controles explícitos para evitar escrituras accidentales'
      },
      {
        category: 'fix',
        description: 'Se amplían las pruebas de reglas, migraciones y rankings para cubrir permisos, conflictos, reintentos y preservación de XP'
      }
    ]
  },
  {
    version: '3.4.0',
    date: '29 de Octubre, 2026',
    title: 'Módulos configurables por curso y asistencia QR',
    changes: [
      {
        category: 'feature',
        description: 'Docentes y Admin pueden elegir al crear o editar un curso cuáles módulos estarán disponibles: rankings, asistencia QR, soft skills, justificaciones, Teams y Kairos Gaming'
      },
      {
        category: 'improvement',
        description: 'La configuración de módulos se aplica en navegación, dashboards, rutas y acciones principales; Firestore impide nuevas operaciones cuando un módulo está desactivado'
      },
      {
        category: 'fix',
        description: 'Los cursos antiguos sin configuración conservan todos los módulos habilitados y el historial sigue disponible al desactivar un módulo'
      },
      {
        category: 'improvement',
        description: 'Responsabilidad continúa disponible aunque se desactive Soft skills y la puntualidad automática depende de Asistencia QR; Kairos Gaming queda preparado, sin dinámicas ni plugins implementados'
      },
      {
        category: 'improvement',
        description: 'Se agregan pruebas para módulos habilitados y deshabilitados, compatibilidad con cursos antiguos y acceso al historial'
      },
      {
        category: 'fix',
        description: 'La búsqueda de sesiones por QR y código de 6 dígitos se limita a los cursos con matrícula activa para cumplir las reglas de acceso de Firestore'
      },
      {
        category: 'fix',
        description: 'El registro de asistencia valida que la sesión esté activa, pertenezca al curso indicado y tenga habilitado el módulo QR'
      },
      {
        category: 'improvement',
        description: 'El escáner usa un único flujo de cámara y detiene correctamente la lectura al cancelar o salir de la pantalla'
      },
      {
        category: 'fix',
        description: 'Se agregan índices y pruebas para la búsqueda de sesiones, la prevención de duplicados y la creación autorizada de asistencias'
      },
      {
        category: 'improvement',
        description: 'Los errores al validar códigos o comprobar asistencias se muestran sin tratarlos como códigos inválidos ni continuar el registro'
      }
    ]
  },
  {
    version: '3.3.0',
    date: '27 de Octubre, 2026',
    title: 'Administración central de estudiantes e invitaciones para matriculacion',
    changes: [
       {
        category: 'feature',
        description: 'Admin y docentes pueden generar invitaciones individuales con alcance limitado a cursos, vencimiento, revocación y aceptación segura',
      },
      {
        category: 'improvement',
        description: 'Las cuentas nuevas se crean mediante invitación y conservan un único rol global; la aceptación crea las asociaciones autorizadas de forma atómica',
      },
      {
        category: 'fix',
        description: 'Las reglas de Firestore restringen la creación de perfiles y el acceso de docentes a invitaciones y cursos asignados',
      },
      {
        category: 'feature',
        description: 'Nueva sección exclusiva de Admin para buscar estudiantes y gestionar sus membresías por mundo y matrículas por curso',
      },
      {
        category: 'improvement',
        description: 'Los cambios de asociaciones requieren confirmación y motivo, y conservan un historial inmutable con actor y fecha',
      },
      {
        category: 'fix',
        description: 'La gestión de estudiantes conserva UID, XP e historial, y alerta sobre perfiles incompletos y asociaciones repetidas o dudosas',
      },
    ],
  },
  {
    version: '3.2.0',
    date: '26 de Octubre, 2026',
    title: 'Membresías por mundo y acceso a cursos por matrícula',
    changes: [
      {
        category: 'feature',
        description: 'Se incorporan membresías de mundo y relaciones canónicas de matrícula por UID, conservando los registros legados durante la transición',
      },
      {
        category: 'improvement',
        description: 'La vista y el detalle de cursos de estudiante se limitan a cursos con matrícula activa; la aplicación gradual de reglas se controla con un indicador reversible',
      },
      {
        category: 'fix',
        description: 'La migración protegida por simulación valida categorías, membresías y matrículas antes de aplicar cambios',
      },
    ],
  },
  {
    version: '3.1.0',
    date: '24 de Octubre, 2026',
    title: 'Creacion de la Landing Page de Kairos, Mejoras en CSS y Visualizacion de Paginas en Modo Oscuro',
    changes: [
      {
        category: 'feature',
        description: 'Creacion de la Landing Page de Kairos',
      },
     {
        category: 'fix',
        description: 'Correccion de distintas Paginas para mejor visualizacion en Modo Oscuro',
      },
      {
        category: 'fix',
        description: 'Correccion de tablas en vista mobile para mejorar visualizacion de datos para docentes',
      },
    ],
  },
  {
    version: '3.0.2',
    date: '19 de Mayo, 2026',
    title: 'Corregir bug fecha, optimizar tabla de misiones, optimizar bitacora del heroe y mejorar visualización de XP en insignias',
    changes: [
      {
        category: 'improvement',
        description: 'Optimizacion de la bitacora del heroe añadiendo la visualizacion de las misiones del dia anterior junto con sus respuestas',
      },
     {
        category: 'fix',
        description: 'Correccion de zona horaria en misiones diarias de la bitacora del heroe - ahora muestra correctamente las misiones del dia segun la zona horaria local del usuario',
        reportedBy: 'Gabriela Gutierrez'
      },
     {
        category: 'improvement',
        description: 'Optimizacion de la tabla soft skills añadiendo racha por dias',
      },
       {
        category: 'improvement',
        description: 'Optimizacion en Bitacora del Heroe en docente: ahora muestra las respuestas de misiones diarias sin necesidad de hacer clic en cada una, para una visualización más rápida y fluida',
      },
       {
        category: 'fix',
        description: 'Mejora en cantidad de alumnos en monitoreo de progreso, ahora muestra los alumnos activos',
      }
    ],
  },
  {
    version: '3.0.1',
    date: '18 de Mayo, 2026',
    title: 'Corregir bug crítico en Bitácora del Héroe y Asistencia Duplicada en QR',
    changes: [
     {
        category: 'fix',
        description: 'Correccion en la Bitacora del Heroe: No llenaba la respuesta de misiones diarias',
        reportedBy: 'Roberto Medina, Nahuel Fernandez'
      },
     {
        category: 'fix',
        description: 'Correccion en el QR de Asistencia: Evita registros duplicados si un estudiante escanea varias veces (solo se registra la primera vez, las siguientes muestran mensaje de "Asistencia ya registrada")',
      },
       {
        category: 'improvement',
        description: 'Mejora en la Tabla de Soft Skills añadiendo el valor de responsabilidad',
      },
       {
        category: 'improvement',
        description: 'Mejora en la puntuacion de Insignias añadiendo XP Custom Libre en cada valor',
      }
    ],
  },
  {
    version: '3.0.0',
    date: '18 de Mayo, 2026',
    title: 'Incorporacion de Bitacora del Heroe, Mejoras en Ranking y Monitoreo, Modo Oscuro, y Otras Mejoras',
    changes: [
     {
        category: 'feature',
        description: 'Nueva sección "Bitácora del Héroe" en el dashboard del estudiante que muestra misiones diarias, completitud y racha de misiones con sistema de racha',
        reportedBy: 'Roberto Medina, Jafar Baldiviezo , Nahuel Fernandez'
      },
     {
        category: 'feature',
        description: 'Modo Oscuro: Nueva opción de tema oscuro para toda la plataforma, con diseño moderno y elegante',
        reportedBy: 'GAbriela Gutierrez, Sofia Ruiz, Diana Flores'
      },
       {
        category: 'fix',
        description: 'Boton de Registro de QR de Asistencia ahora funciona correctamente para alumnos en vista mobile',
        reportedBy: 'Martin Aguilar, Matias Castro'
      },
      {
        category: 'feature',
        description: 'Escudo de racha: Nueva funcionalidad que permite a los estudiantes comprar y activar escudos para proteger su racha de misiones diarias',
        reportedBy: 'Matias Pacheco, Kendall Basoaldo, Andres Abrego'
      },
       {
        category: 'feature',
        description: 'Creacion de mascotas en el ranking: Los estudiantes pueden elegir una mascota guardián que los representa en el ranking global, con diferentes tipos de guardianes disponibles',
        reportedBy: 'Gabriela Gutierrez, Sofia Ruiz, Diana Flores'
      }
    ],
  },
   {
    version: '2.0.0',
    date: '14 de Marzo, 2026',
    title: 'Mejora en el QR de Asistencia codigo manual, % de Asistencia y Incorporacion de Etapas, Correcciones en Insignias de Soft Skills',
    changes: [
     {
        category: 'feature',
        description: 'Cambio de estructura de QR de asistencia, ahora el docente puede elegir entre generar un QR con token o un código manual de 6 dígitos para que los estudiantes ingresen (ej: 483920)',
      },
     {
        category: 'feature',
        description: 'Cambio de estructura en el curso incluyendo etapas, ahora cada sesión de clase puede estar asociada a una etapa específica del curso (ej: "Etapa 1: Fundamentos", "Etapa 2: Proyectos")',
      },
       {
        category: 'feature',
        description: 'Incorpora el calculo y visualización del porcentaje de asistencia en el dashboard del docente, mostrando el porcentaje de estudiantes que asistieron a cada sesión de clase',
        reportedBy: 'Luciana Arce, Diana'
      },
      {
        category: 'feature',
        description: 'Mejora en el QR de asistencia: inicia de forma automatica al crear la sesión, sin necesidad de hacer clic en "Iniciar Sesión", para mayor simplicidad y rapidez',
        reportedBy: 'Todo el Curso SIS-121 2026'
      },
       {
        category: 'improvement',
        description: '🚀 OPTIMIZACIÓN CRÍTICA: Reducción de lecturas Firestore al reducir la lista de participantes en el ranking a maximo 5 personas',
      },
       {
        category: 'improvement',
        description: '🚀 OPTIMIZACIÓN CRÍTICA: Implementacion de cache para datos de usuarios en el ranking y otras opciones',
      },
    ],
  },
   {
    version: '1.3.4',
    date: '22 de Febrero, 2026',
    title: 'FIX-Mensaje de Error en QR de Asistencia',
    changes: [
      {
        category: 'fix',
        description: 'FIX: Colocar try-catch despues de guardar asistencia para evitar mensaje de error al escanear QR (el registro se realiza correctamente, solo se evita el error en consola)',
      },
     
    ],
  },
  {
    version: '1.3.3',
    date: '14 de Febrero, 2026',
    title: '🔥 HOTFIX CRÍTICO -Sala de Sesion QR con Problemas',
    changes: [
      {
        category: 'fix',
        description: '🔥 FIX CRÍTICO: Corregir funcionamiento de creacion de sala QR',
      },
     
    ],
  },
  {
    version: '1.3.2',
    date: '14 de Febrero, 2026',
    title: '🔥 HOTFIX CRÍTICO - Fix Monitoreo y Debugging Paginación',
    changes: [
      {
        category: 'fix',
        description: '🔥 FIX CRÍTICO: Corregir funcionamiento de paginacion en dashboard docente',
      },
      {
        category: 'fix',
        description: '🔥 FIX CRÍTICO: Eliminado error "Too many disjunctions" en Monitoreo - causado por producto cartesiano en queries con dos cláusulas "in"',
      },
      {
        category: 'fix',
        description: 'Monitoreo: Método getByUserIds() refactorizado - filtrado de mission_id movido a memoria para evitar >30 disjunciones',
      },
      {
        category: 'fix',
        description: '% Completitud ahora se muestra correctamente en Monitoreo (resuelto al corregir queries batch)',
      },
      {
        category: 'improvement',
        description: 'Logging mejorado en AprobacionXP para diagnosticar paginación (muestra total items, páginas, items por página)',
      },
      {
        category: 'improvement',
        description: 'Logging mejorado en Monitoreo para debugging de queries batch (muestra estudiantes × misiones)',
      },
    ],
  },

 
  {    version: '1.3.1',
    date: '13 de Febrero, 2026',
    title: 'Mejoras en Panel de Insignias, Optimización Crítica Firestore - Reducción 85-90% Lecturas',
    changes: [
       {
        category: 'improvement',
        description: '🚀 OPTIMIZACIÓN CRÍTICA: Reducción de lecturas Firestore de 13K a 1.5K diarias (-88% con 27 usuarios)',
      },
      {
        category: 'fix',
        description: 'FIX CRÍTICO: Eliminado progressService.getAll([]) sin filtros en Monitoreo que leía 500-1000 documentos innecesarios',
      },
      {
        category: 'feature',
        description: 'Nuevo método batch: taskService.getByMissionIds() para cargar tareas de múltiples misiones en 1 query (elimina N+1)',
      },
      {
        category: 'feature',
        description: 'Nuevo método batch: progressService.getByUserIds() para cargar progreso de múltiples usuarios filtrado',
      },
      {
        category: 'feature',
        description: '💾 Nuevo: CacheService con TTL y persistencia LocalStorage para reducir queries repetidas (40-60% cache hit)',
      },
      {
        category: 'improvement',
        description: 'Optimización Dashboard Estudiante: Queries paralelas con Promise.all() reduce tiempo de carga 60-70%',
      },
      {
        category: 'improvement',
        description: 'Optimización MisionesList: Batch loading elimina N+1 problem (de 15+ queries a 1-2 queries, -90%)',
      },
      {
        category: 'improvement',
        description: 'Optimización Monitoreo Docente: De 540-1040 lecturas a ~16 lecturas por vista (-97%)',
      },
      {
        category: 'improvement',
        description: 'UserContext ahora usa caché con 15 minutos TTL para perfil de usuario',
      },
      {
        category: 'improvement',
        description: 'Filtros aplicados en Firestore en vez de en memoria (where clauses) reduce documentos leídos 70-80%',
      },
      {
        category: 'improvement',
        description: 'RecompensasMisiones optimizado con batch queries filtradas (-95% lecturas)',
      },
      {
        category: 'improvement',
        description: 'Limpieza de mensajes debug en el panel de QR de estudiantes y la creacion de QR de docentes',
      },
       {
        category: 'fix',
        description: 'FIX VISUAL: Nombres de estudiantes ahora se muestran correctamente y destacados en los cards de insignias',
      },
      {
        category: 'improvement',
        description: 'Mejora visual: Header destacado con degradado en cada card de estudiante para mejor legibilidad',
      },
      {
        category: 'improvement',
        description: 'Limpieza de consola: Eliminados 7 console.log del escáner QR del estudiante para consola más limpia',
      },
      {
        category: 'improvement',
        description: 'Código más limpio: Mantenidos solo console.error para errores críticos en sistema QR',
      },
      {
        category: 'feature',
        description: 'Resiliencia ahora permite otorgar 5 XP (Basico) o 25 XP (Excepcional) segun nivel de superacion',
      },
      {
        category: 'fix',
        description: 'Filtros de insignias ahora funcionan correctamente - filtra estudiantes que tienen la insignia seleccionada',
      },
      {
        category: 'improvement',
        description: 'Limpieza de UI: Eliminado card redundante de "Soft Skills" del dashboard docente (funcionalidad integrada en pesta\u00f1a Insignias)',
      },
    ],
  },
  {    version: '1.3.0',
    date: '11 de Febrero, 2026',
    title: 'Fix Crítico: Contadores y Limpieza de Debug',
    changes: [
      {
        category: 'fix',
        description: 'FIX CRÍTICO: Eliminado try-catch que ocultaba errores de actualización de contadores (late_count, punctual_count, absent_count)',
      },
      {
        category: 'fix',
        description: 'Corrección: Contador "tarde" ahora se actualiza correctamente cuando estudiante escanea después del deadline',
      },
      {
        category: 'fix',
        description: 'Corrección: Contador "ausentes" ahora decrementa correctamente al escanear QR',
      },
      {
        category: 'improvement',
        description: 'Limpieza masiva: Eliminados 100+ console.log de debug en AuthContext, PrivateRoute, SessionManagement, QRScanner, AprobacionXP',
      },
      {
        category: 'improvement',
        description: 'Código más limpio: Mantenidos solo console.error para errores críticos de producción',
      },
      {
        category: 'improvement',
        description: 'Mejor manejo de errores: Errores de Firestore ahora se propagan correctamente sin silenciar',
      },
    ],
  },
  {
    version: '1.2.9',
    date: '10 de Febrero, 2026',
    title: 'Sistema de Tolerancia Flexible y Correcciones QR',
    changes: [
      {
        category: 'feature',
        description: 'Opción de 0 minutos de tolerancia: permite deadline exacto en hora de inicio programada (ej: 10:45 sin gracia)',
      },
      {
        category: 'improvement',
        description: 'Input de hora con incrementos de 1 minuto (step="60") para mayor precisión en configuración',
      },
      {
        category: 'improvement',
        description: 'Etiqueta clarificada: "Tolerancia Adicional" en lugar de "Ventana de Puntualidad"',
      },
      {
        category: 'improvement',
        description: 'Preview mejorado en creación de sesión: muestra hora de inicio y deadline según configuración',
      },
      {
        category: 'fix',
        description: 'QRScanner ya no muestra error cuando el registro es exitoso (aislado incremento de contadores)',
      },
      {
        category: 'fix',
        description: 'Contador "Puntuales" ahora se actualiza correctamente (reglas Firestore permiten actualizar contadores)',
      },
    ]
  },
  {
    version: '1.2.8',
    date: '10 de Febrero, 2026',
    title: 'Sistema QR: Nombres de Estudiantes y Puntualidad Absoluta',
    changes: [ 
       {
        category: 'feature',
        description: 'Sistema de puntualidad absoluta: docentes definen fecha/hora específica de clase con deadline automático para XP',
      },
      {
        category: 'feature',
        description: 'Lista de asistencias mejorada: ahora muestra nombres completos, emails y avatares de estudiantes en lugar de códigos',
      },
      {
        category: 'improvement',
        description: 'Formulario de creación de sesión con preview en tiempo real del deadline de puntualidad',
      },
      {
        category: 'improvement',
        description: 'UI moderna para lista de asistencias con badges visuales, avatares y mejor organización',
      },
      {
        category: 'improvement',
        description: 'Mensajes específicos para estudiantes con hora exacta de deadline (ej: "antes de las 08:15 AM")',
      },
      {
        category: 'improvement',
        description: 'Sistema backward compatible: sesiones antiguas continúan funcionando con lógica relativa',
      },
      {
        category: 'improvement',
        description: 'Performance optimizada: batch fetch de estudiantes en grupos de 10 para clases grandes',
      },
      {
        category: 'fix',
        description: 'Optimización del escáner QR: detección más rápida, consola limpia sin spam de errores',
      },
        {
        category: 'feature',
        description: 'Mejora en el monitoreo de progreso por curso añadiendo tres pestañas, la primera del ranking, la segunda de soft skills y la tercera de progreso de tareas',
      },
    ]
  },
   {
    version: '1.1.7',
    date: '9 de Febrero, 2026',
    title: 'Fix en el QR de Asistencia y Correcciones en Insignias de Soft Skills',
    changes: [
       
       {
        category: 'fix',
        description: 'Mejora y correccion en el QR para creacion de la sesion y el funcionamiento del registro por parte del estudiante',
        reportedBy: 'Nahuel Fernandez'
      },
       {
        category: 'fix',
        description: '🔒 Corrección en el ingreso de XP en las insignias de los soft skills',
      },
      {
        category: 'fix',
        description: '🔒 Corrección en el panel de visualizacion de XP de soft skills para estudiantes',
        reportedBy: 'Gabriela Gutierrez'
      },
    ]
  },
  {
    version: '1.1.6',
    date: '8 de Febrero, 2026',
    title: 'Auditoría de Seguridad y Optimización de Rendimiento',
    changes: [
       {
        category: 'feature',
        description: '🔒 Mejora de interfaz y logica en misiones como en ranking centrando los datos desde el curso inscrito del estudiante',
      },
       {
        category: 'fix',
        description: 'Mejora en sincronizacion de estado de completado en Card de Misiones para Estudiantes',
        reportedBy: 'Gabriela Gutiérrez'
      },
       {
        category: 'feature',
        description: '🔒 Implementación de codigo QR para asistencia, docente genera el QR, Alumnos mediante camara se toma asistencia',
      },
       {
        category: 'feature',
        description: '🔒 Implementacion de calificacion mediante insignias puntualidad, resiliencia e innovacion donde el docente tiene panel para registrarlo en aula y alumnos visualizarlo en dashboard',
      },
      {
        category: 'feature',
        description: '🔒 Implementación de reglas de seguridad Firestore reforzadas',
        reportedBy: 'Herlan Medina (Auditoría de Seguridad)'
      },
      {
        category: 'improvement',
        description: '⚡ Optimización de queries Firestore con filtros server-side - Mejora de rendimiento y seguridad'
      },
      {
        category: 'fix',
        description: '🏆 Corrección de cálculo de XP total - Ahora solo cuenta tareas aprobadas',
        reportedBy: 'Matías Pacheco'
      },
      {
        category: 'fix',
        description: '📊 Sincronización de ranking global con perfil de usuario',
        reportedBy: 'Gabriela Gutiérrez'
      },
      {
        category: 'improvement',
        description: '🔐 Control de acceso granular - Separación de permisos get/list en colecciones críticas'
      },
      {
        category: 'improvement',
        description: '🛡️ Prevención de escalamiento de privilegios - Usuarios no pueden modificar campos protegidos (role, is_active, world_id)'
      },
      {
        category: 'improvement',
        description: '🔍 Protección de PII - Estudiantes no pueden leer datos personales de otros usuarios'
      },
      {
        category: 'feature',
        description: '📚 Documentación completa de seguridad - 9 documentos técnicos sobre implementación y despliegue'
      },
      {
        category: 'improvement',
        description: '🧪 Suite de tests de seguridad - 11 tests automatizados para validar reglas de Firestore'
      },
      {
        category: 'improvement',
        description: '💾 Sistema de backups automáticos - Respaldo antes de cada cambio crítico en reglas'
      }
    ]
  },
  {
    version: '1.0.5',
    date: '3 de Febrero, 2026',
    title: 'Control de Misiones y Sistema de XP Manual',
    changes: [
      {
        category: 'feature',
        description: 'Sistema de misiones secretas - Las misiones marcadas como secretas no son visibles para estudiantes'
      },
      {
        category: 'feature',
        description: 'Control de inscripciones - Los estudiantes solo ven misiones y rankings de cursos en los que están inscritos'
      },
      {
        category: 'feature',
        description: 'Sistema de XP manual para misiones - Los docentes ahora controlan manualmente la asignación de XP por misión completada'
      },
      {
        category: 'improvement',
        description: 'Selector de mundos simplificado - Reemplazo de búsqueda por dropdown en el registro',
        reportedBy: 'Luciano'
      },
      {
        category: 'improvement',
        description: 'XP de tareas automatizado - El XP por tareas aprobadas se otorga automáticamente'
      },
      {
        category: 'fix',
        description: 'Permisos de Firestore - Usuarios no autenticados ahora pueden ver mundos durante el registro'
      },
      {
        category: 'feature',
        description: 'Panel de Recompensas XP - Nueva interfaz para docentes para gestionar XP de misiones por estudiante'
      },
      {
        category: 'feature',
        description: 'Sistema de versiones - Historial de cambios y footer con información del desarrollador'
      }
    ]
  }
  // Próximas versiones se agregarán aquí
];

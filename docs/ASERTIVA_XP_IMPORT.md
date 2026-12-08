# Importación manual de XP desde Asertiva

La pantalla de administración está disponible en `/admin/xp/asertiva`. La carga es manual; no existe integración automática por API.

## Formato del archivo

- CSV UTF-8, separado por comas, con encabezado y una fila por evento.
- El encabezado y el orden son obligatorios:

  ```csv
  event_id,student_id,course_id,xp,occurred_at,source,activity_id
  ```

- `event_id`: identificador estable y único generado por Asertiva.
- `student_id`: UID del documento `users` de Kairos; no se resuelve por correo.
- `course_id`: ID del documento `courses` de Kairos.
- `xp`: entero positivo de 1 a 10.000 por evento.
- `occurred_at`: fecha ISO 8601 UTC, por ejemplo `2026-11-09T12:00:00Z`.
- `source`: debe ser exactamente `asertiva`.
- `activity_id`: ID no vacío que se conserva como referencia externa. Actualmente no se mapea a un catálogo de actividades de Kairos.
- Tamaño máximo: 2 MiB. Máximo 500 filas de eventos por archivo.
- Cada estudiante y curso debe existir y estar activo, y el estudiante debe tener una inscripción activa en ese curso.
- La fecha de inicio UTC se selecciona antes del análisis. Por defecto, el límite mínimo es el día UTC actual, por lo que XP histórico queda fuera. Solo se puede autorizar una fecha anterior configurando explícitamente `VITE_ASERTIVA_XP_IMPORT_FROM` con la fecha acordada.

## Análisis, importación y reintentos

Primero se analiza el archivo y se muestran errores de formato, estudiantes/cursos desconocidos, inscripciones inactivas, filas duplicadas y eventos ya registrados. Solo después se pueden acreditar las filas válidas.

Cada `event_id` se convierte en un ID determinista de la entrada del ledger. Kairos compara también el estudiante, curso, XP, actividad y fecha: una repetición idéntica se informa como `already_imported`; el mismo ID con datos distintos se rechaza como conflicto. Las filas válidas se procesan transaccionalmente y las entradas del ledger son inmutables.

Se persiste un lote con fecha/hora del servidor, administrador, nombre de archivo, fecha de inicio, estado, totales y un resultado por fila. Si la carga se interrumpe, el lote queda `interrupted`; vuelva a analizar el archivo completo con los mismos `event_id`. El informe distingue `imported`, `already_imported` y `rejected`; una fila cuya transacción no pudo confirmarse queda `unverified` en el informe local y debe verificarse mediante un nuevo análisis antes de tomar decisiones.

`occurred_at` conserva la fecha del evento externo. `created_at` conserva la fecha/hora de recepción y registro de Kairos. La regla de Firestore también rechaza eventos anteriores al corte guardado en el lote.

## Prueba segura

Para probar sin afectar producción, configure el proyecto local para usar los emuladores Firebase y `VITE_USE_FIREBASE_EMULATORS=true`. La pantalla indicará que Firestore está en modo emulador. El proyecto dispone de los puertos de Auth y Firestore de emulador en `firebase.json`.

La plantilla descargable contiene IDs ficticios y sirve para revisar el formato; antes de importar en el emulador, deben existir ahí un administrador, el estudiante ficticio, el curso y la inscripción activa correspondientes. Las pruebas automatizadas de parsing están en `scripts/asertiva-xp-import.test.mjs` y las pruebas de reglas/transacción en `scripts/firestore-rules.test.mjs`; se ejecutan con `npm run test:unit` y `npm run test:rules`.

Fuera del emulador, la pantalla requiere escribir `IMPORTAR EN ESTE ENTORNO` antes de acreditar filas. Confirme el proyecto Firebase y la fecha de inicio antes de autorizar una carga.

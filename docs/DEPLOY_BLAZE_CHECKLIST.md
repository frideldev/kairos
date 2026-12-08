# Checklist Pre-Deploy a Producción (Firebase Blaze + Apache/cPanel)

> **Importante:** Este documento sirve como guía de despliegue controlado. No ejecutes `firebase deploy` hasta validar cada paso en orden para mantener el costo en **$0.00/mes** dentro de la capa gratuita de Blaze y evitar interrupciones en el frontend.

---

## 1. Validar región de Firestore y `setGlobalOptions`

1. En **Firebase Console → Firestore Database → Settings**, confirma la región exacta de tu base de datos (por ejemplo, `us-central1`).
2. Verifica que `functions/src/index.ts` tenga la **misma región** y los límites de protección configurados en `setGlobalOptions`:
   - `region: 'us-central1'`
   - `minInstances: 0`
   - `maxInstances: 10`
   - `memory: '256MiB'`
   - `timeoutSeconds: 15` (y `timeoutSeconds: 60` específico en `manageSoftSkills` para importaciones CSV/Excel)
   - `concurrency: 80`

---

## 2. Política de limpieza en Artifact Registry y Presupuesto

1. Activa la limpieza automática de imágenes Docker antiguas para no superar los `0.5 GB` gratuitos:
   ```bash
   firebase functions:artifacts:setpolicy
   ```
   Cuando pregunte los días de retención, ingresa **`1`** (1 día).
2. En **Google Cloud Console → Facturación → Presupuestos y alertas**, crea un presupuesto mensual de **$5 USD** con alertas al **50% ($2.50)**, **80% ($4.00)** y **100% ($5.00)**.

---

## 3. Verificación local obligatoria previa al deploy

Ejecuta las suites locales (100% gratuitas en emulador):

```bash
npx tsc --noEmit
npm run lint
npm run build
npm --prefix functions run build
npm run test:unit
XDG_CONFIG_HOME=/tmp npm run test:rules
XDG_CONFIG_HOME=/tmp npm run test:functions:emulator
XDG_CONFIG_HOME=/tmp npm run test:e2e:emulator
```

---

## 4. Despliegue de Cloud Functions v2

Para la **primera subida**, ejecuta un único despliegue conjunto para evitar 8 builds consecutivos en Cloud Build y publicar las 8 funciones reales de una sola vez:

```bash
firebase deploy --only functions
```

> **Nota sobre el primer despliegue en Blaze:** Si es la primera vez que despliegas Functions v2 en el proyecto, Firebase habilita las APIs (`cloudfunctions`, `cloudbuild`, `run`, `artifactregistry`, `eventarc`) y crea el bucket/repositorio `gcf-artifacts` sobre la marcha. Es normal que algunas funciones fallen en el primer intento por propagación de permisos o creación concurrente del bucket.
>
> - **Reintentar solo las pendientes** (por ejemplo, si ya subieron `manageAttendance` y `manageSyndicates`):
>   ```bash
>   firebase deploy --only functions:manageAccess,functions:manageDailyMissions,functions:manageGamingPlugins,functions:manageMissions,functions:manageSoftSkills,functions:manageStreaks
>   ```
> - **Si persiste el error `artifactregistry.repositories.list` / `gcf-artifacts`:** otorga `roles/artifactregistry.reader` al Service Agent de Cloud Functions (`service-<PROJECT_NUMBER>@gcf-admin-robot.iam.gserviceaccount.com`) desde Cloud Console (IAM) o con `gcloud`:
>   ```bash
>   gcloud projects add-iam-policy-binding kairos-bcc81 \
>     --member="serviceAccount:service-821597114478@gcf-admin-robot.iam.gserviceaccount.com" \
>     --role="roles/artifactregistry.reader"
>   ```

Para **hotfixes futuros**, despliega únicamente la función modificada y así ahorras minutos diarios de Cloud Build:

```bash
firebase deploy --only functions:<nombre>
```

Nombres de las 8 funciones desplegables individualmente:
- `manageAccess`
- `manageAttendance`
- `manageMissions`
- `manageDailyMissions`
- `manageSoftSkills`
- `manageStreaks`
- `manageSyndicates`
- `manageGamingPlugins`

---

## 5. Activación gradual de `VITE_USE_CF_*` en `.env.production`

En `.env.production`, mantén `VITE_USE_FIREBASE_EMULATORS=false` y activa los flags de forma gradual (recomendado por bloques: primero Acceso/Asistencia, luego Misiones/Bitácora, luego Habilidades/Rachas y finalmente Sindicatos/Gaming).

Tras cada cambio en `.env.production`:
1. Compila el frontend de producción:
   ```bash
   npm run build
   ```
2. Sube el contenido de `dist/` a tu hosting **Apache / cPanel**, asegurándote de conservar `public/.htaccess`.
3. Verifica en producción el flujo activado antes de encender el siguiente bloque:
   - `VITE_USE_CF_INVITATIONS=true` (`manageAccess`)
   - `VITE_USE_CF_ATTENDANCE=true` (`manageAttendance`)
   - `VITE_USE_CF_MISSIONS=true` y `VITE_USE_CF_APPROVAL=true` (`manageMissions`)
   - `VITE_USE_CF_DAILY_MISSION=true` (`manageDailyMissions`)
   - `VITE_USE_CF_SOFT_SKILLS=true` y `VITE_USE_CF_ASERTIVA_IMPORT=true` (`manageSoftSkills`)
   - `VITE_USE_CF_STREAKS=true` y `VITE_USE_CF_JUSTIFICATIONS=true` (`manageStreaks`)
   - `VITE_USE_CF_SYNDICATE=true` (`manageSyndicates`)
   - `VITE_USE_CF_GAMING_PLUGINS=true` (`manageGamingPlugins`)

---

## 6. Despliegue final de `firestore.rules`

**Solo después** de confirmar que los 11 flags `VITE_USE_CF_*` están en `true` en producción y operando sin errores, compila y despliega las reglas endurecidas (que bloquean escrituras directas del cliente en colecciones gestionadas por Cloud Functions):

```bash
npm run build:rules
firebase deploy --only firestore:rules
```

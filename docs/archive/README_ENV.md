# Configuración de Entornos - Kairos

## Variables de Entorno

Este proyecto usa variables de entorno para manejar diferentes configuraciones entre desarrollo y producción.

### Archivos de Configuración

1. **`.env`** - Configuración para desarrollo local
2. **`.env.production`** - Configuración para producción
3. **`.env.example`** - Plantilla con todas las variables disponibles

### Variables de Firebase

| Variable | Desarrollo | Producción | Descripción |
|----------|------------|------------|-------------|
| `VITE_FIREBASE_AUTH_DOMAIN` | `localhost` | `kairos.merakisys.com` | Dominio autorizado para autenticación |
| `VITE_FIREBASE_API_KEY` | (igual) | (igual) | API Key de Firebase |
| `VITE_FIREBASE_PROJECT_ID` | (igual) | (igual) | ID del proyecto Firebase |
| `VITE_FIREBASE_STORAGE_BUCKET` | (igual) | (igual) | Bucket de Storage |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | (igual) | (igual) | Sender ID para messaging |
| `VITE_FIREBASE_APP_ID` | (igual) | (igual) | App ID de Firebase |

## Configuración por Entorno

### Desarrollo Local

```bash
# El archivo .env ya está configurado para desarrollo
npm run dev
```

### Producción

```bash
# Asegúrate de que .env.production tenga el dominio correcto
npm run build
npm run preview  # o deploy a tu hosting
```

## Firebase Console - Configuración

### 1. Dominios Autorizados

En [Firebase Console](https://console.firebase.google.com/) → Authentication → Settings → Authorized domains:

- **Desarrollo**: Agregar `localhost`
- **Producción**: Agregar `kairos.merakisys.com`

### 2. Verificación de Dominio (Opcional)

Para funcionalidades avanzadas, verifica la propiedad del dominio en Firebase Hosting, incluso si no usas Firebase Hosting para el deploy.

## Comandos Útiles

```bash
# Desarrollo
npm run dev              # Inicia servidor de desarrollo
npm run env:dev          # Configura entorno de desarrollo

# Producción
npm run build           # Build para producción
npm run build:prod      # Build explícitamente en modo producción
npm run preview         # Preview del build
npm run env:prod        # Configura entorno de producción

# Utilidades
npm run lint            # Ejecuta linter
```

### Cambio Rápido de Entorno

```bash
# Para desarrollo local
npm run env:dev

# Para producción
npm run env:prod
```

Estos comandos copian automáticamente el archivo de configuración correspondiente.

## Notas Importantes

- **Nunca** subas `.env` al repositorio (ya está en `.gitignore`)
- Las variables con prefijo `VITE_` son automáticamente disponibles en el código
- Para desarrollo local, Firebase Auth aceptará cualquier dominio, pero recomendamos usar `localhost`
- Para producción, configura el dominio exacto donde estará desplegada la aplicación
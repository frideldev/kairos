# 🚀 Guía de Despliegue - Kairos

## Preparación para Producción

### 1. Configurar Variables de Entorno

```bash
# Usar configuración de producción
npm run env:prod

# O copiar manualmente
cp .env.production .env
```

Asegúrate de que `.env.production` tenga:
```env
VITE_FIREBASE_AUTH_DOMAIN=kairos-bcc81.firebaseapp.com
VITE_FIREBASE_API_KEY=AIzaSy...
# ... resto de variables
```

### 2. Build de Producción

```bash
npm run build
```

Esto generará la carpeta `dist/` con todos los archivos optimizados.

## Despliegue por Plataforma

### 📦 Apache / Hosting Tradicional

1. **Subir archivos**: Sube todo el contenido de la carpeta `dist/` a tu servidor
2. **Verificar `.htaccess`**: El archivo ya está incluido en `dist/.htaccess`
3. **Configuración del servidor**: Asegúrate de que Apache tenga `mod_rewrite` habilitado

**Estructura en el servidor:**
```
public_html/
├── index.html
├── .htaccess        ← Importante para SPA routing
├── assets/
└── ...
```

### 🌐 Netlify

**Opción A: Drag & Drop**
1. Ve a [app.netlify.com](https://app.netlify.com)
2. Arrastra la carpeta `dist/` al área de deploy
3. El archivo `_redirects` maneja automáticamente el routing

**Opción B: CLI**
```bash
# Instalar Netlify CLI
npm install -g netlify-cli

# Deploy
netlify deploy --prod --dir=dist
```

### ▲ Vercel

**Opción A: Vercel CLI**
```bash
# Instalar Vercel CLI
npm install -g vercel

# Deploy
vercel --prod
```

**Opción B: GitHub Integration**
1. Conecta tu repo en [vercel.com](https://vercel.com)
2. Vercel detectará automáticamente Vite
3. Configuración automática con `vercel.json`

## 🔧 Configuración de Firebase

### Dominios Autorizados

En [Firebase Console](https://console.firebase.google.com):

1. Ve a **Authentication** → **Settings** → **Authorized domains**
2. Agrega tu dominio de producción:
   - `kairos.merakisys.com`
   - O el dominio que uses

## ✅ Verificación Post-Deploy

### 1. Test de Routing
Prueba estas rutas directamente en el navegador:
- `https://tudominio.com/admin/cursos` ← No debe dar 404
- `https://tudominio.com/docente/dashboard`
- `https://tudominio.com/estudiante/misiones`

Si ves 404, revisa la configuración del servidor.

### 2. Test de Autenticación
1. Registra un usuario de prueba
2. Verifica que funcione el login
3. Prueba la navegación entre páginas

### 3. Consola del Navegador
Abre DevTools (F12) y verifica:
- ✅ No hay errores de red (404, 500)
- ✅ Firebase está conectado
- ✅ Los logs de debug aparecen correctamente

## 🐛 Troubleshooting

### Problema: 404 en rutas directas

**Síntoma**: Las rutas funcionan con navegación interna pero dan 404 al acceder directamente

**Solución**:
- **Apache**: Verifica que `.htaccess` esté en la raíz del sitio
- **Netlify**: Verifica que `_redirects` esté en `dist/`
- **Vercel**: Verifica que `vercel.json` esté en la raíz del proyecto

### Problema: Firebase Auth no funciona

**Síntoma**: Errores de autenticación o dominios no autorizados

**Solución**:
1. Ve a Firebase Console
2. Authentication → Settings → Authorized domains
3. Agrega tu dominio de producción

### Problema: Variables de entorno no se cargan

**Síntoma**: La app no conecta con Firebase

**Solución**:
```bash
# Verificar que usaste la configuración correcta
npm run env:prod
npm run build
```

## 📝 Checklist Pre-Deploy

- [ ] Configurar `.env.production` con valores correctos
- [ ] Ejecutar `npm run env:prod`
- [ ] Ejecutar `npm run build`
- [ ] Verificar que `dist/.htaccess` existe (Apache)
- [ ] Verificar que `dist/_redirects` existe (Netlify)
- [ ] Verificar que `vercel.json` existe en raíz (Vercel)
- [ ] Agregar dominio a Firebase Authorized Domains
- [ ] Subir archivos al servidor
- [ ] Probar rutas directas (no solo navegación)
- [ ] Probar login/registro
- [ ] Verificar consola del navegador

## 🔄 Actualizaciones Futuras

Para actualizar la aplicación en producción:

```bash
# 1. Pull del código actualizado
git pull origin main

# 2. Instalar dependencias si hay cambios
npm install

# 3. Build
npm run env:prod
npm run build

# 4. Deploy
# - Apache: Sube dist/ al servidor
# - Netlify: netlify deploy --prod --dir=dist
# - Vercel: vercel --prod
```

---

**¿Necesitas ayuda?** Revisa los logs en la consola del navegador (F12) para obtener información detallada sobre cualquier error.

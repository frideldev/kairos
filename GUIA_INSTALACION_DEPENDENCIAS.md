# 📦 Guía de Instalación de Dependencias - Stack Kairos

Esta guía te permite replicar el stack tecnológico completo del proyecto Kairos en un nuevo proyecto.

---

## 🎯 Stack Tecnológico

### Core
- **React 19.2.0** - Framework UI
- **TypeScript 5.9.3** - Tipado estático
- **Vite 7.2.4** - Build tool y dev server
- **React Router DOM 7.9.6** - Enrutamiento SPA

### Estilos
- **Tailwind CSS 4.1.17** - Framework de utilidades CSS
- **PostCSS 8.5.6** - Procesador CSS
- **Autoprefixer 10.4.22** - Prefijos CSS automáticos

### Backend & Auth
- **Firebase 12.6.0** - Backend as a Service (Auth + Firestore)

### UI & Icons
- **Lucide React 0.554.0** - Librería de íconos moderna

### Linting & Quality
- **ESLint 9.39.1** - Linter de JavaScript/TypeScript
- **TypeScript ESLint 8.46.4** - Reglas ESLint para TypeScript

---

## 🚀 Instalación Paso a Paso

### 1️⃣ Crear Nuevo Proyecto con Vite

```bash
# Crear proyecto con React + TypeScript
npm create vite@latest nombre-proyecto -- --template react-ts

# Entrar al directorio
cd nombre-proyecto

# Eliminar dependencias base (las reinstalaremos con versiones específicas)
rm -rf node_modules package-lock.json
```

### 2️⃣ Instalar Dependencias de Producción

```bash
npm install \
  react@^19.2.0 \
  react-dom@^19.2.0 \
  react-router-dom@^7.9.6 \
  firebase@^12.6.0 \
  lucide-react@^0.554.0
```

**Descripción:**
- `react` + `react-dom` - Librería principal
- `react-router-dom` - Navegación y rutas
- `firebase` - Autenticación y base de datos
- `lucide-react` - Íconos modernos (alternativa a Font Awesome)

### 3️⃣ Instalar Dependencias de Desarrollo

```bash
npm install -D \
  vite@^7.2.4 \
  typescript@~5.9.3 \
  @vitejs/plugin-react@^5.1.1 \
  @types/react@^19.2.5 \
  @types/react-dom@^19.2.3 \
  @types/node@^24.10.1
```

**Descripción:**
- `vite` - Build tool y servidor de desarrollo
- `typescript` - Compilador TypeScript
- `@vitejs/plugin-react` - Plugin de React para Vite
- `@types/*` - Definiciones de tipos para TypeScript

### 4️⃣ Instalar Tailwind CSS

```bash
npm install -D \
  tailwindcss@^4.1.17 \
  postcss@^8.5.6 \
  autoprefixer@^10.4.22 \
  @tailwindcss/postcss@^4.1.17
```

**Descripción:**
- `tailwindcss` - Framework CSS de utilidades
- `postcss` - Procesador CSS
- `autoprefixer` - Añade prefijos de navegadores automáticamente
- `@tailwindcss/postcss` - Plugin PostCSS para Tailwind v4

### 5️⃣ Instalar ESLint y Linters

```bash
npm install -D \
  eslint@^9.39.1 \
  @eslint/js@^9.39.1 \
  typescript-eslint@^8.46.4 \
  eslint-plugin-react-hooks@^7.0.1 \
  eslint-plugin-react-refresh@^0.4.24 \
  globals@^16.5.0
```

**Descripción:**
- `eslint` - Linter principal
- `@eslint/js` - Configuración base de ESLint
- `typescript-eslint` - ESLint para TypeScript
- `eslint-plugin-react-hooks` - Reglas para hooks de React
- `eslint-plugin-react-refresh` - Reglas para Fast Refresh
- `globals` - Variables globales del navegador

---

## ⚙️ Configuración de Archivos

> **⚠️ IMPORTANTE**: Tailwind CSS v4 cambió completamente la forma de configuración. 
> **Ya NO se usa `tailwind.config.js`**. Toda la configuración se hace directamente en el archivo CSS usando `@theme`.

### 📄 `src/index.css` (Configuración completa de Tailwind v4)

```css
@import "tailwindcss";

@theme {
  /* Kairos Primary Color - Verde */
  --color-primary-50: #e6faf2;
  --color-primary-100: #c2f4df;
  --color-primary-200: #9eeecb;
  --color-primary-300: #7ae8b8;
  --color-primary-400: #56e2a4;
  --color-primary-500: #26d07c;
  --color-primary-600: #1fb668;
  --color-primary-700: #189c54;
  --color-primary-800: #118240;
  --color-primary-900: #0a682c;

  /* Kairos Secondary Color - Azul */
  --color-secondary-50: #e6f2f9;
  --color-secondary-100: #b3d9ef;
  --color-secondary-200: #80c0e5;
  --color-secondary-300: #4da7db;
  --color-secondary-400: #1a8ed1;
  --color-secondary-500: #005b90;
  --color-secondary-600: #004c79;
  --color-secondary-700: #003d62;
  --color-secondary-800: #002e4b;
  --color-secondary-900: #001f34;
}

/* Keyframes personalizados */
@keyframes slideUp {
  0% {
    opacity: 0;
    transform: translateY(20px);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes fadeIn {
  0% {
    opacity: 0;
  }
  100% {
    opacity: 1;
  }
}

@keyframes pulse-slow {
  0%, 100% {
    opacity: 0.3;
  }
  50% {
    opacity: 0.5;
  }
}

/* Estilos base personalizados */
@layer base {
  * {
    border-color: theme('colors.gray.200');
  }

  body {
    @apply bg-gradient-to-br from-primary-50 via-gray-50 to-secondary-50 text-gray-900 antialiased;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', sans-serif;
  }

  h1, h2, h3, h4, h5, h6 {
    @apply font-semibold text-gray-900;
  }
}

/* Componentes reutilizables */
@layer components {
  /* Botones */
  .btn-primary {
    background: linear-gradient(135deg, #26d07c 0%, #1fb668 100%);
    @apply text-white font-semibold px-6 py-3 rounded-xl shadow-[0_4px_20px_-2px_rgba(38,208,124,0.3)] hover:shadow-[0_6px_24px_-2px_rgba(38,208,124,0.4)] hover:scale-105 active:scale-95 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100;
  }
  
  .btn-secondary {
    background: linear-gradient(135deg, #005b90 0%, #003d62 100%);
    @apply text-white font-semibold px-5 py-2.5 rounded-lg shadow-[0_4px_20px_-2px_rgba(0,91,144,0.3)] hover:shadow-[0_6px_24px_-2px_rgba(0,91,144,0.4)] hover:scale-105 active:scale-95 transition-all duration-200;
  }

  .btn-ghost {
    @apply text-secondary-600 hover:text-secondary-700 hover:bg-secondary-50 font-semibold px-5 py-2.5 rounded-lg transition-all duration-200;
  }

  /* Inputs */
  .input-field {
    @apply w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-white/50 backdrop-blur-sm focus:border-primary-500 focus:bg-white focus:ring-4 focus:ring-primary-500/10 transition-all duration-200 outline-none disabled:opacity-50 disabled:cursor-not-allowed;
  }

  .input-with-icon {
    @apply pl-10;
  }

  /* Cards */
  .card {
    animation: slideUp 0.4s ease-out;
    @apply bg-white/80 backdrop-blur-xl rounded-2xl shadow-[0_2px_15px_-3px_rgba(0,0,0,0.07),0_10px_20px_-2px_rgba(0,0,0,0.04)] border border-white/20 p-8 hover:shadow-[0_4px_20px_-3px_rgba(0,0,0,0.1),0_12px_24px_-2px_rgba(0,0,0,0.06)] transition-shadow duration-300;
  }

  .card-lg {
    animation: slideUp 0.4s ease-out;
    @apply bg-white/80 backdrop-blur-xl rounded-3xl shadow-[0_2px_15px_-3px_rgba(0,0,0,0.07),0_10px_20px_-2px_rgba(0,0,0,0.04)] border border-white/20 p-10;
  }

  /* Badges */
  .badge {
    @apply inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold;
  }

  .badge-primary {
    background: linear-gradient(135deg, #26d07c 0%, #1fb668 100%);
    @apply text-white shadow-[0_4px_20px_-2px_rgba(38,208,124,0.3)];
  }

  .badge-secondary {
    background: linear-gradient(135deg, #005b90 0%, #003d62 100%);
    @apply text-white shadow-[0_4px_20px_-2px_rgba(0,91,144,0.3)];
  }

  .badge-success {
    @apply bg-primary-500 text-white;
  }

  /* Loading */
  .spinner {
    @apply animate-spin h-5 w-5 border-2 border-white/30 border-t-white rounded-full;
  }

  /* Navbar */
  .navbar {
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    background-color: rgba(255, 255, 255, 0.9);
    border: 1px solid rgba(255, 255, 255, 0.2);
    @apply shadow-[0_2px_15px_-3px_rgba(0,0,0,0.07),0_10px_20px_-2px_rgba(0,0,0,0.04)] sticky top-0 z-50;
  }

  /* Icon containers */
  .icon-wrapper {
    @apply rounded-xl flex items-center justify-center transition-colors duration-300;
  }

  .icon-wrapper-primary {
    @apply bg-primary-100 text-primary-600 group-hover:bg-primary-500 group-hover:text-white;
  }

  .icon-wrapper-secondary {
    @apply bg-secondary-100 text-secondary-600 group-hover:bg-secondary-500 group-hover:text-white;
  }

  /* Animations */
  .animate-fade-in {
    animation: fadeIn 0.5s ease-out;
  }

  .animate-slide-up {
    animation: slideUp 0.4s ease-out;
  }

  .animate-pulse-slow {
    animation: pulse-slow 3s ease-in-out infinite;
  }

  /* Gradient backgrounds */
  .bg-gradient-soft {
    @apply bg-gradient-to-br from-primary-50 via-gray-50 to-secondary-50;
  }
}
```

### 📄 `postcss.config.js`

```javascript
export default {
  plugins: {
    '@tailwindcss/postcss': {},
    autoprefixer: {},
  },
};
```

> **Nota**: En Tailwind v4, el plugin `@tailwindcss/postcss` reemplaza al antiguo `tailwindcss` en PostCSS.

### 📄 `tsconfig.json`

```json
{
  "files": [],
  "references": [
    { "path": "./tsconfig.app.json" },
    { "path": "./tsconfig.node.json" }
  ]
}
```

### 📄 `tsconfig.app.json`

```json
{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.app.tsbuildinfo",
    "target": "ES2022",
    "useDefineForClassFields": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "types": ["vite/client"],
    "skipLibCheck": true,

    /* Bundler mode */
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "moduleDetection": "force",
    "noEmit": true,
    "jsx": "react-jsx",

    /* Linting */
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "erasableSyntaxOnly": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedSideEffectImports": true
  },
  "include": ["src"]
}
```

### 📄 `tsconfig.node.json`

```json
{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.node.tsbuildinfo",
    "target": "ES2022",
    "lib": ["ES2022"],
    "module": "ESNext",
    "skipLibCheck": true,

    /* Bundler mode */
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "moduleDetection": "force",
    "noEmit": true,

    /* Linting */
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["vite.config.ts"]
}
```

### 📄 `vite.config.ts`

```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
})
```

> **Nota sobre Tailwind v4**: 
> - ❌ **NO crear** `tailwind.config.js` (ya no se usa en v4)
> - ✅ **Toda la configuración** va en `src/index.css` usando `@theme`
> - ✅ Los colores se definen como CSS variables: `--color-primary-500`
> - ✅ Se usan directamente en clases: `bg-primary-500`, `text-secondary-600`

### 📄 `eslint.config.js`

```javascript
import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
  },
])
```

---

## 🎨 Cómo Usar los Colores Personalizados (Tailwind v4)

### Definición en CSS (ya incluido en index.css)

```css
@theme {
  --color-primary-500: #26d07c;
  --color-primary-600: #1fb668;
  /* ... más colores */
}
```

### Uso en Componentes

```tsx
// Colores sólidos
<div className="bg-primary-500 text-white">
  Background verde primary
</div>

// Hover states
<button className="bg-primary-500 hover:bg-primary-600">
  Botón con hover
</button>

// Gradientes
<div className="bg-linear-to-r from-primary-500 to-primary-600">
  Gradiente primary
</div>

// Con transparencia
<div className="bg-primary-500/50">
  50% de opacidad
</div>

// Borders
<div className="border-2 border-primary-500">
  Borde primary
</div>

// Text colors
<p className="text-secondary-600">
  Texto azul secondary
</p>

// Clases personalizadas (definidas en index.css)
<button className="btn-primary">
  Botón estilizado con gradiente
</button>

<div className="card">
  Card con estilos predefinidos
</div>
```

### Diferencia con Tailwind v3

```javascript
// ❌ ANTES (Tailwind v3): tailwind.config.js
export default {
  theme: {
    extend: {
      colors: {
        primary: {
          500: '#26d07c'
        }
      }
    }
  }
}

// ✅ AHORA (Tailwind v4): src/index.css
@theme {
  --color-primary-500: #26d07c;
}
```

---

### 📄 `src/index.css` - Estructura Completa

Ya incluido arriba, pero aquí está la estructura:

```
1. @import "tailwindcss"           → Importa Tailwind v4
2. @theme { ... }                  → Define colores personalizados
3. @keyframes { ... }              → Animaciones personalizadas
4. @layer base { ... }             → Estilos base globales
5. @layer components { ... }       → Componentes reutilizables
```

---

## 🔥 Configuración de Firebase

### 1. Crear archivo de configuración

```typescript
// src/config/firebase.ts
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, collection, serverTimestamp as fsServerTimestamp } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// Helper para serverTimestamp
export const serverTimestamp = fsServerTimestamp;

// Collections helpers
export const usersCollection = collection(db, 'users');
export const worldsCollection = collection(db, 'worlds');
// ... añade más colecciones según necesites
```

### 2. Variables de entorno

Crear archivo `.env`:

```env
VITE_FIREBASE_API_KEY=tu_api_key
VITE_FIREBASE_AUTH_DOMAIN=tu_proyecto.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=tu_proyecto_id
VITE_FIREBASE_STORAGE_BUCKET=tu_proyecto.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=tu_sender_id
VITE_FIREBASE_APP_ID=tu_app_id
```

---

## 📝 Scripts del package.json

Añade estos scripts a tu `package.json`:

```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "build:prod": "tsc -b && vite build --mode production",
    "lint": "eslint .",
    "preview": "vite preview"
  }
}
```

---

## ✅ Verificación de Instalación

### 1. Verificar que todo esté instalado

```bash
npm list --depth=0
```

Deberías ver todas las dependencias listadas arriba.

### 2. Ejecutar el proyecto

```bash
npm run dev
```

Deberías ver:

```
VITE v7.2.4  ready in XXX ms

➜  Local:   http://localhost:5173/
➜  Network: use --host to expose
➜  press h + enter to show help
```

### 2. Verificar que Tailwind funciona

En tu componente principal (`src/App.tsx`), añade:

```tsx
<div className="bg-primary-500 text-white p-4 rounded-lg">
  ¡Tailwind v4 funciona! 🎉
</div>

<button className="btn-primary">
  Botón con clase personalizada
</button>
```

Si ves el fondo verde y el botón estilizado, Tailwind está funcionando correctamente.

Si ves el fondo verde y el botón estilizado, Tailwind está funcionando correctamente.

### 3. Verificar TypeScript

```bash
npm run build
```

No debería haber errores de compilación.

### 4. Verificar ESLint

```bash
npm run lint
```

---

## 🎨 Paleta de Colores Personalizada (Tailwind v4)

### Cómo se Definen (en src/index.css)

```css
@theme {
  /* Primary - Verde */
  --color-primary-500: #26d07c;
  --color-primary-600: #1fb668;
  
  /* Secondary - Azul */
  --color-secondary-500: #005b90;
  --color-secondary-600: #004c79;
}
```

### Colores Disponibles

#### Primary (Verde) - `#26d07c`
- `primary-50` a `primary-900` - Escala completa de verdes
- Principal: `primary-500` (#26d07c)
- Hover: `primary-600` (#1fb668)

#### Secondary (Azul) - `#005b90`
- `secondary-50` a `secondary-900` - Escala completa de azules
- Principal: `secondary-500` (#005b90)
- Hover: `secondary-600` (#004c79)

### Ejemplos de Uso

```tsx
// Background sólido
<button className="bg-primary-500 hover:bg-primary-600 text-white">
  Botón Primary
</button>

// Gradientes
<div className="bg-linear-to-r from-primary-50 to-primary-100">
  Gradiente suave
</div>

<div className="bg-linear-to-r from-primary-500 to-primary-600">
  Gradiente intenso
</div>

// Con transparencia
<div className="bg-primary-500/20">
  20% de opacidad
</div>

// Clases personalizadas (ya incluidas en index.css)
<button className="btn-primary">Botón con gradiente automático</button>
<div className="card">Card estilizada con glassmorphism</div>
<input className="input-field" placeholder="Input estilizado" />
<span className="badge badge-primary">Badge con sombra</span>
```

### 🎯 Ventajas de Tailwind v4 sobre v3

✅ **Configuración en CSS**: Ya no necesitas `tailwind.config.js`  
✅ **Más rápido**: Procesamiento hasta 10x más rápido  
✅ **CSS Variables nativas**: Puedes usar `--color-primary-500` directamente  
✅ **Mejor IntelliSense**: Autocompletado más preciso en VSCode  
✅ **Más simple**: Menos archivos de configuración

---

## 🔧 Estructura de Carpetas Recomendada

```
src/
├── assets/          # Imágenes, fuentes, etc.
├── components/      # Componentes reutilizables
│   ├── Layout/
│   └── UI/
├── config/          # Configuraciones (Firebase, etc.)
├── contexts/        # React Contexts
├── hooks/           # Custom hooks
├── pages/           # Páginas principales
│   ├── Admin/
│   ├── Docente/
│   └── Estudiante/
├── services/        # Servicios (API calls, Firebase)
├── types/           # TypeScript types
├── utils/           # Funciones auxiliares
├── App.tsx
├── main.tsx
└── index.css
```

---

## 📚 Recursos Adicionales

### Documentación Oficial

- **React**: https://react.dev/
- **TypeScript**: https://www.typescriptlang.org/docs/
- **Vite**: https://vitejs.dev/
- **Tailwind CSS**: https://tailwindcss.com/docs
- **Firebase**: https://firebase.google.com/docs
- **React Router**: https://reactrouter.com/
- **Lucide Icons**: https://lucide.dev/

### Comandos Útiles

```bash
# Instalar todas las dependencias
npm install

# Ejecutar en desarrollo
npm run dev

# Build para producción
npm run build

# Preview del build
npm run preview

# Linter
npm run lint

# Verificar versiones
npm list --depth=0
```

---

## 🚨 Troubleshooting

### Error: "Cannot find module 'vite'"
```bash
rm -rf node_modules package-lock.json
npm install
```

### Error de ESLint
```bash
npm install -D eslint@^9.39.1
```

### Error de Tailwind CSS
Verifica que:
- `postcss.config.js` existe en la raíz
- `src/index.css` tiene `@import "tailwindcss";` al inicio
- **NO existe** `tailwind.config.js` (ya no se usa en v4)

### Error de Firebase
Verifica que las variables de entorno en `.env` estén correctamente configuradas.

---

## ✨ Instalación Rápida (Todo en Uno)

Si quieres instalar todo de una vez:

```bash
# Crear proyecto
npm create vite@latest mi-proyecto -- --template react-ts
cd mi-proyecto

# Instalar todas las dependencias
npm install \
  react@^19.2.0 \
  react-dom@^19.2.0 \
  react-router-dom@^7.9.6 \
  firebase@^12.6.0 \
  lucide-react@^0.554.0

npm install -D \
  vite@^7.2.4 \
  typescript@~5.9.3 \
  @vitejs/plugin-react@^5.1.1 \
  @types/react@^19.2.5 \
  @types/react-dom@^19.2.3 \
  @types/node@^24.10.1 \
  tailwindcss@^4.1.17 \
  postcss@^8.5.6 \
  autoprefixer@^10.4.22 \
  @tailwindcss/postcss@^4.1.17 \
  eslint@^9.39.1 \
  @eslint/js@^9.39.1 \
  typescript-eslint@^8.46.4 \
  eslint-plugin-react-hooks@^7.0.1 \
  eslint-plugin-react-refresh@^0.4.24 \
  globals@^16.5.0

# Iniciar desarrollo
npm run dev
```

---

**¡Listo!** 🎉 Ya tienes el mismo stack tecnológico que Kairos. 

Ahora solo necesitas copiar los archivos de configuración listados arriba y comenzar a desarrollar.

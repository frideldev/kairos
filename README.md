<div align="center">
  <img src="src/assets/kairos-logo.svg" alt="Kairos Logo" width="120" height="120">
  
  # 🎓 Kairos
  ### Sistema de Gestión Educativa Gamificado
  
  [![Version](https://img.shields.io/badge/version-1.1.6-blue.svg)](https://github.com/yourusername/kairos)
  [![License](https://img.shields.io/badge/license-Proprietary-red.svg)]()
  [![React](https://img.shields.io/badge/React-19.2-61DAFB?logo=react)](https://react.dev/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript)](https://www.typescriptlang.org/)
  [![Firebase](https://img.shields.io/badge/Firebase-Powered-FFA611?logo=firebase)](https://firebase.google.com/)
  
  <p align="center">
    <strong>Transforma la educación con gamificación inteligente</strong>
    <br />
    Sistema integral para gestión de cursos, misiones, tareas y progreso estudiantil
  </p>
  
  [🌐 Demo en Vivo](https://kairos.merakisys.com) · [📖 Documentación](./docs) · [🐛 Reportar Bug](https://github.com/yourusername/kairos/issues)
</div>

---

## 📋 Tabla de Contenidos

- [Acerca del Proyecto](#-acerca-del-proyecto)
- [Características Principales](#-características-principales)
- [Tecnologías](#-tecnologías)
- [Arquitectura del Sistema](#-arquitectura-del-sistema)
- [Roles de Usuario](#-roles-de-usuario)
- [Instalación](#-instalación)
- [Configuración](#-configuración)
- [Desarrollo](#-desarrollo)
- [Despliegue](#-despliegue)
- [Historial de Versiones](#-historial-de-versiones)
- [Estructura del Proyecto](#-estructura-del-proyecto)
- [Seguridad](#-seguridad)
- [Contribuir](#-contribuir)
- [Licencia](#-licencia)
- [Contacto](#-contacto)

---

## 🎯 Acerca del Proyecto

**Kairos** es un sistema de gestión educativa de última generación que combina la metodología tradicional de enseñanza con mecánicas de gamificación para crear una experiencia de aprendizaje envolvente y motivadora.

### ¿Qué hace especial a Kairos?

- **🎮 Gamificación Avanzada**: Sistema de XP, logros, rankings y recompensas que mantienen a los estudiantes motivados
- **🗺️ Mundos Personalizables**: Cada institución puede crear su propio "mundo" con identidad única
- **⚡ Modo Adrenalina**: Sistema de tiempo dinámico que recompensa el trabajo consistente
- **🏆 Rankings y Sindicatos**: Competencia sana entre estudiantes con tablas de clasificación en tiempo real
- **🎯 Misiones y Tareas**: Sistema estructurado de asignaciones con seguimiento detallado
- **🔐 Control Granular**: Docentes tienen control total sobre XP, aprobaciones y visibilidad de contenido

---

## ✨ Características Principales

### Para Estudiantes 🎓

<details>
<summary><strong>Ver todas las características de estudiantes</strong></summary>

- ✅ **Dashboard Personalizado**
  - Vista general de cursos activos
  - Misiones pendientes y en progreso
  - Progreso de XP y nivel
  - Próximas tareas por vencer

- ✅ **Sistema de Misiones**
  - Misiones públicas y secretas
  - Múltiples tareas por misión
  - Progreso visual con barras de avance
  - Evidencias con imágenes y archivos

- ✅ **Modo Adrenalina** ⚡
  - Temporizador dinámico de 48 horas
  - Multiplicadores de XP por velocidad
  - Alertas visuales de tiempo restante
  - Sistema de recompensas por constancia

- ✅ **Rankings y Competencia**
  - Ranking por curso
  - Tabla de líderes global
  - Sistema de sindicatos (equipos)
  - Badges y logros desbloqueables

- ✅ **Gestión de Inscripciones**
  - Inscripción a cursos disponibles
  - Solo ve misiones de cursos inscritos
  - Control de acceso basado en inscripción

</details>

### Para Docentes 👨‍🏫

<details>
<summary><strong>Ver todas las características de docentes</strong></summary>

- ✅ **Gestión de Cursos**
  - Crear y editar cursos
  - Establecer cupos y códigos de acceso
  - Configurar visibilidad (público/privado)

- ✅ **Sistema de Misiones Avanzado**
  - Crear misiones públicas o secretas
  - Configurar múltiples tareas por misión
  - Establecer XP fijo por tarea
  - Control manual de XP de misión

- ✅ **Panel de Recompensas XP** 🎁
  - Ver estudiantes que completaron misiones
  - Asignar XP de misión manualmente
  - Historial de recompensas otorgadas
  - Búsqueda y filtrado de estudiantes

- ✅ **Aprobación de Tareas**
  - Revisar evidencias enviadas
  - Aprobar/rechazar tareas
  - XP de tarea se otorga automáticamente
  - Feedback a estudiantes

- ✅ **Gestión de Inscripciones**
  - Ver lista de estudiantes inscritos
  - Aceptar/rechazar inscripciones
  - Control de cupos disponibles

- ✅ **Monitoreo de Progreso**
  - Ver progreso individual de estudiantes
  - Rankings del curso
  - Estadísticas de completitud

</details>

### Para Administradores 👑

<details>
<summary><strong>Ver todas las características de administradores</strong></summary>

- ✅ **Gestión de Usuarios**
  - Crear y editar usuarios
  - Asignar roles (estudiante/docente/admin)
  - Aprobar cuentas de docentes
  - Gestionar permisos

- ✅ **Gestión de Mundos** 🌍
  - Crear mundos/instituciones
  - Configurar información institucional
  - Activar/desactivar mundos
  - Asignar usuarios a mundos

- ✅ **Gestión de Cursos Global**
  - Ver todos los cursos del sistema
  - Editar cualquier curso
  - Gestionar inscripciones
  - Estadísticas globales

- ✅ **Configuración del Sistema**
  - Parámetros de gamificación
  - Reglas de XP y niveles
  - Configuración de badges
  - Mantenimiento general

</details>

---

## 🛠️ Tecnologías

### Frontend

| Tecnología | Versión | Propósito |
|------------|---------|-----------|
| [React](https://react.dev/) | 19.2.0 | Framework UI principal |
| [TypeScript](https://www.typescriptlang.org/) | 5.7.3 | Tipado estático y seguridad |
| [Vite](https://vitejs.dev/) | 7.2.4 | Build tool y dev server |
| [Tailwind CSS](https://tailwindcss.com/) | 4.1.17 | Framework de estilos utility-first |
| [React Router](https://reactrouter.com/) | 7.9.6 | Routing y navegación |
| [Lucide React](https://lucide.dev/) | Latest | Iconografía moderna |

### Backend & Infraestructura

| Servicio | Propósito |
|----------|-----------|
| [Firebase Authentication](https://firebase.google.com/products/auth) | Autenticación segura (Email/Password + Google) |
| [Cloud Firestore](https://firebase.google.com/products/firestore) | Base de datos NoSQL en tiempo real |
| [Firebase Storage](https://firebase.google.com/products/storage) | Almacenamiento de archivos y evidencias |
| [Firebase Hosting](https://firebase.google.com/products/hosting) | Hosting con CDN global |

### Herramientas de Desarrollo

- **ESLint**: Linting y estándares de código
- **Git**: Control de versiones
- **Firebase CLI**: Despliegue y configuración
- **VS Code**: IDE recomendado

---

## 🏗️ Arquitectura del Sistema

```mermaid
graph TB
    A[Cliente React] --> B[Firebase Auth]
    A --> C[Firestore Database]
    A --> D[Firebase Storage]
    
    B --> E[Email/Password]
    B --> F[Google Sign-In]
    
    C --> G[Users Collection]
    C --> H[Courses Collection]
    C --> I[Missions Collection]
    C --> J[Progress Collection]
    C --> K[Enrollments Collection]
    
    subgraph "Roles"
        L[Admin]
        M[Docente]
        N[Estudiante]
    end
    
    B --> L
    B --> M
    B --> N
```

### Flujo de Datos

1. **Autenticación**: Usuario se autentica con Firebase Auth
2. **Autorización**: Sistema verifica rol y permisos
3. **Lectura/Escritura**: Operaciones CRUD protegidas por reglas de Firestore
4. **Tiempo Real**: Actualizaciones instantáneas con listeners de Firestore
5. **Almacenamiento**: Archivos se suben a Firebase Storage con URLs seguras

---

## 👥 Roles de Usuario

### 🎓 Estudiante
- Inscribirse en cursos
- Ver y completar misiones
- Subir evidencias de tareas
- Participar en rankings
- Ganar XP y badges
- Consultar su progreso

### 👨‍🏫 Docente
- Crear y gestionar cursos
- Crear misiones y tareas
- Aprobar evidencias
- Asignar XP manualmente
- Gestionar inscripciones
- Ver progreso de estudiantes

### 👑 Administrador
- Control total del sistema
- Gestión de usuarios y roles
- Gestión de mundos
- Aprobar cuentas de docentes
- Configuración global
- Acceso a todas las funciones

---

## 🚀 Instalación

### Prerrequisitos

```bash
# Node.js 18 o superior
node --version

# npm o yarn
npm --version

# Git
git --version

# Firebase CLI (opcional, para despliegue)
npm install -g firebase-tools
```

### Pasos de Instalación

1. **Clonar el repositorio**

```bash
git clone https://github.com/yourusername/kairos.git
cd kairos
```

2. **Instalar dependencias**

```bash
npm install
```

3. **Configurar variables de entorno**

```bash
# Copiar el archivo de ejemplo
cp .env.example .env

# Editar .env con tus credenciales de Firebase
nano .env
```

4. **Configurar Firebase**

Crea un proyecto en [Firebase Console](https://console.firebase.google.com/) y obtén las credenciales:

```env
VITE_FIREBASE_API_KEY=tu_api_key
VITE_FIREBASE_AUTH_DOMAIN=tu_auth_domain
VITE_FIREBASE_PROJECT_ID=tu_project_id
VITE_FIREBASE_STORAGE_BUCKET=tu_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=tu_sender_id
VITE_FIREBASE_APP_ID=tu_app_id
```

5. **Iniciar servidor de desarrollo**

```bash
npm run dev
```

Abre [http://localhost:5173](http://localhost:5173) en tu navegador.

---

## ⚙️ Configuración

### Estructura de Variables de Entorno

El proyecto soporta múltiples entornos:

- `.env.development` - Desarrollo local
- `.env.production` - Producción

**Scripts de configuración:**

```bash
# Configurar para desarrollo
npm run env:dev

# Configurar para producción
npm run env:prod
```

📖 Ver [README_ENV.md](./README_ENV.md) para detalles completos.

### Configuración de Firebase

#### 1. Autenticación

Habilita los siguientes métodos en Firebase Console:
- ✅ Email/Password
- ✅ Google Sign-In

#### 2. Firestore Database

Crea una base de datos Firestore y despliega las reglas:

```bash
firebase deploy --only firestore:rules
```

#### 3. Storage

Configura Firebase Storage para evidencias y archivos.

---

## 💻 Desarrollo

### Scripts Disponibles

```bash
# Desarrollo
npm run dev              # Inicia servidor de desarrollo
npm run build            # Build para producción
npm run preview          # Preview del build

# Calidad de Código
npm run lint             # Ejecuta ESLint

# Firebase
npm run env:dev          # Configura entorno desarrollo
npm run env:prod         # Configura entorno producción
```

### Convenciones de Código

- **TypeScript**: Uso obligatorio de tipos
- **Componentes**: PascalCase (ej: `UserDashboard.tsx`)
- **Hooks**: camelCase con prefijo `use` (ej: `useAuth.ts`)
- **Servicios**: camelCase con sufijo `.service` (ej: `user.service.ts`)
- **Tipos**: PascalCase con sufijo `Types` (ej: `user.types.ts`)

### Estructura de Componentes

```typescript
// Imports
import { useState } from 'react';
import { ComponentProps } from './types';

// Component
export const Component = ({ prop1, prop2 }: ComponentProps) => {
  // Hooks
  const [state, setState] = useState<Type>(initialValue);
  
  // Effects & Handlers
  useEffect(() => {
    // Effect logic
  }, [dependencies]);
  
  const handleAction = () => {
    // Handler logic
  };
  
  // Render
  return (
    <div>
      {/* JSX */}
    </div>
  );
};
```

---

## 🚀 Despliegue

### Despliegue en Firebase Hosting

```bash
# Build del proyecto
npm run build

# Login en Firebase
firebase login

# Desplegar
firebase deploy
```

### Despliegue en Vercel

El proyecto incluye `vercel.json` configurado:

```bash
# Instalar Vercel CLI
npm i -g vercel

# Desplegar
vercel
```

### Despliegue en Netlify

El archivo `public/_redirects` está configurado para Netlify:

1. Conecta tu repositorio a Netlify
2. Configura el build command: `npm run build`
3. Configura el publish directory: `dist`

### Configuración de Servidor

- **Apache**: Usa `public/.htaccess`
- **Nginx**: Configuración en el README de despliegue
- **Vercel**: Usa `vercel.json`
- **Netlify**: Usa `public/_redirects`

📖 Ver [DEPLOY.md](./DEPLOY.md) para guías detalladas de despliegue.

---

## 📚 Historial de Versiones

### 🎉 v1.1.6 - *Actual* (8 de Febrero, 2026)

**🔒 Auditoría de Seguridad y Optimización de Rendimiento**

#### 🛡️ Auditoría de Seguridad Profesional

**Pentesting realizado por:** Herlan Medina  
**Metodología:** OWASP Top 10, análisis de permisos Firestore, pruebas de escalamiento de privilegios

#### 🌟 Nuevas Funcionalidades

- **🔐 Sistema de Seguridad Firestore Reforzado**: Implementación completa de reglas de seguridad basadas en roles y ownership
- **📚 Documentación Técnica de Seguridad**: 9 documentos completos sobre implementación, deployment y rollback
- **🧪 Suite de Tests de Seguridad**: 11 tests automatizados para validar reglas de Firestore
- **💾 Sistema de Backups Automatizado**: Respaldo automático antes de cambios críticos

#### ⚡ Optimizaciones de Rendimiento

- **Query Optimization**: Todas las queries ahora usan filtros server-side en lugar de filtrado en cliente
- **Reducción de Transferencia de Datos**: Solo se transfieren documentos autorizados
- **Mejora de Escalabilidad**: Rendimiento constante independiente del número total de usuarios

#### 🔧 Correcciones Críticas

- **✅ Cálculo de XP Total**: Ahora solo cuenta tareas aprobadas (Reportado por: **Matías Villarroel**)
- **✅ Sincronización de Rankings**: Ranking global ahora coincide con perfil de usuario (Reportado por: **Gabriela Gutiérrez**)
- **✅ Prevención de Escalamiento de Privilegios**: Usuarios no pueden modificar `role`, `is_active`, `world_id`
- **✅ Protección de PII**: Estudiantes no pueden leer datos personales de otros usuarios
- **✅ Control de Acceso Granular**: Separación de permisos `get`/`list` en colecciones críticas

#### 🔒 Vulnerabilidades Corregidas

| Vulnerabilidad | Severidad | Estado |
|----------------|-----------|--------|
| Escalamiento de privilegios | 🔴 Crítica | ✅ Corregida |
| Fuga de información personal (PII) | 🔴 Crítica | ✅ Corregida |
| Lectura cross-user de progreso | 🟠 Alta | ✅ Corregida |
| Modificación no autorizada de contenido | 🟠 Alta | ✅ Corregida |

---

### v1.0.5 (3 de Febrero, 2026)

**Control de Misiones y Sistema de XP Manual**

#### 🌟 Nuevas Funcionalidades

- **Misiones Secretas**: Sistema de misiones ocultas que solo los docentes pueden ver y activar
- **Control por Inscripción**: Los estudiantes solo ven misiones y rankings de cursos donde están inscritos
- **XP Manual para Misiones**: Los docentes controlan manualmente cuándo otorgar el XP de misión completada
- **Panel de Recompensas XP**: Nueva interfaz para docentes para gestionar recompensas de misiones
- **Sistema de Versiones**: Footer y modal con historial completo de cambios

#### ✅ Mejoras

- **Selector de Mundos Simplificado**: Dropdown en lugar de búsqueda en el registro (Implementado por: **Luciano**)
- **XP de Tareas Automatizado**: XP por tareas aprobadas se otorga automáticamente
- **UI del Dashboard**: Mejoras visuales y de rendimiento

#### 🔧 Correcciones

- **Permisos de Firestore**: Usuarios no autenticados pueden ver mundos durante registro
- **Filtrado de Misiones**: Corrección en la visualización de misiones según estado de inscripción

<details>
<summary><strong>📜 Ver versiones anteriores</strong></summary>

### v1.0.4 (Enero 2026)
- Sistema de badges y logros
- Mejoras en rankings
- Optimización de consultas Firestore

### v1.0.3 (Diciembre 2025)
- Modo Adrenalina implementado
- Sistema de sindicatos
- Notificaciones en tiempo real

### v1.0.2 (Noviembre 2025)
- Sistema de misiones y tareas
- Subida de evidencias
- Progreso visual de misiones

### v1.0.1 (Octubre 2025)
- Dashboard de estudiantes
- Sistema de inscripciones
- Rankings básicos

### v1.0.0 (Septiembre 2025)
- Lanzamiento inicial
- Autenticación básica
- Gestión de cursos

</details>

📖 Ver historial completo en la aplicación (clic en número de versión en el footer)

---

## 📁 Estructura del Proyecto

```
kairos/
├── 📱 public/                    # Archivos públicos
│   ├── _redirects               # Configuración Netlify
│   └── .htaccess                # Configuración Apache
│
├── 🔧 scripts/                   # Scripts de utilidad
│   ├── createAdmin.ts           # Crear usuario admin
│   ├── deploy-firestore-rules.sh # Desplegar reglas
│   └── debug*.ts                # Scripts de debugging
│
├── 💻 src/
│   ├── 🎨 assets/               # Imágenes, logos, SVG
│   │
│   ├── 🧩 components/           # Componentes reutilizables
│   │   ├── Layout/              # Layout principal
│   │   │   ├── Header.tsx       # Barra superior
│   │   │   ├── Sidebar.tsx      # Menú lateral
│   │   │   ├── Footer.tsx       # Footer con versión
│   │   │   └── VersionHistoryModal.tsx
│   │   ├── AdrenalineTimer.tsx  # Temporizador de adrenalina
│   │   ├── BadgeComponents.tsx  # Badges y logros
│   │   ├── NotificationPanel.tsx # Panel de notificaciones
│   │   └── PrivateRoute.tsx     # Rutas protegidas
│   │
│   ├── ⚙️ config/                # Configuración
│   │   └── firebase.ts          # Configuración Firebase
│   │
│   ├── 🔄 contexts/              # React Context
│   │   ├── AuthContext.tsx      # Contexto de autenticación
│   │   ├── UserContext.tsx      # Contexto de usuario
│   │   ├── WorldContext.tsx     # Contexto de mundo
│   │   └── NotificationContext.tsx
│   │
│   ├── 🪝 hooks/                 # Custom Hooks
│   │   ├── useAuth.ts           # Hook de autenticación
│   │   ├── useFirestore.ts      # Hook de Firestore
│   │   ├── useAdrenalineTimer.ts # Hook de adrenalina
│   │   └── useRankings.ts       # Hook de rankings
│   │
│   ├── 📄 pages/                 # Páginas principales
│   │   ├── Admin/               # Páginas de admin
│   │   │   ├── Dashboard.tsx
│   │   │   ├── CoursesList.tsx
│   │   │   ├── UsersList.tsx
│   │   │   └── WorldsList.tsx
│   │   │
│   │   ├── Docente/             # Páginas de docente
│   │   │   ├── Dashboard.tsx
│   │   │   ├── CursoDetail.tsx
│   │   │   ├── AprobacionXP.tsx
│   │   │   └── RecompensasMisiones.tsx
│   │   │
│   │   ├── Estudiante/          # Páginas de estudiante
│   │   │   ├── Dashboard.tsx
│   │   │   ├── MisionesList.tsx
│   │   │   ├── MisionDetail.tsx
│   │   │   ├── CursosDisponibles.tsx
│   │   │   └── RankingCurso.tsx
│   │   │
│   │   ├── Login.tsx            # Página de login
│   │   ├── Register.tsx         # Página de registro
│   │   ├── CompleteProfile.tsx  # Completar perfil
│   │   └── PendingApproval.tsx  # Aprobación pendiente
│   │
│   ├── 🔌 services/              # Servicios de API
│   │   ├── user.service.ts      # Gestión de usuarios
│   │   ├── course.service.ts    # Gestión de cursos
│   │   ├── mission.service.ts   # Gestión de misiones
│   │   ├── task.service.ts      # Gestión de tareas
│   │   ├── progress.service.ts  # Gestión de progreso
│   │   ├── enrollment.service.ts # Gestión de inscripciones
│   │   └── world.service.ts     # Gestión de mundos
│   │
│   ├── 📝 types/                 # Definiciones de TypeScript
│   │   ├── user.types.ts
│   │   ├── course.types.ts
│   │   ├── mission.types.ts
│   │   ├── task.types.ts
│   │   ├── progress.types.ts
│   │   └── world.types.ts
│   │
│   ├── 🛠️ utils/                 # Utilidades
│   │   └── debugApprovals.ts
│   │
│   ├── 📊 constants/             # Constantes
│   │   └── version.ts           # Información de versiones
│   │
│   ├── App.tsx                  # Componente principal
│   ├── main.tsx                 # Punto de entrada
│   └── index.css                # Estilos globales
│
├── 📝 Documentación
│   ├── README.md                # Este archivo
│   ├── README_ENV.md            # Configuración de entornos
│   ├── DEPLOY.md                # Guía de despliegue
│   ├── SISTEMA_VERSIONES.md     # Sistema de versiones
│   ├── FIRESTORE_SECURITY_RULES.md
│   └── ANALISIS_*.md            # Análisis técnicos
│
├── ⚙️ Configuración
│   ├── package.json             # Dependencias
│   ├── tsconfig.json            # Configuración TypeScript
│   ├── vite.config.ts           # Configuración Vite
│   ├── tailwind.config.js       # Configuración Tailwind
│   ├── firebase.json            # Configuración Firebase
│   ├── firestore.rules          # Reglas de Firestore
│   └── vercel.json              # Configuración Vercel
│
└── .env                         # Variables de entorno (no commiteado)
```

---

## 🔐 Seguridad

### 🛡️ Auditoría de Seguridad Profesional

**Kairos v1.1.6** ha pasado por una auditoría de seguridad profesional realizada por **Herlan Medina** siguiendo estándares OWASP Top 10 y mejores prácticas de Firebase Security.

#### Vulnerabilidades Identificadas y Corregidas

| # | Vulnerabilidad | Severidad | Impacto | Estado |
|---|----------------|-----------|---------|--------|
| 1 | Escalamiento de privilegios | 🔴 **Crítica** | Estudiantes podían cambiar su role a admin | ✅ **Corregida** |
| 2 | Fuga de información personal (PII) | 🔴 **Crítica** | Lectura no autorizada de datos de otros usuarios | ✅ **Corregida** |
| 3 | Lectura cross-user de progreso | 🟠 **Alta** | Acceso a progreso de otros estudiantes | ✅ **Corregida** |
| 4 | Modificación de contenido público | 🟠 **Alta** | Usuarios podían modificar worlds | ✅ **Corregida** |

### 🔒 Arquitectura de Seguridad

#### Reglas de Firestore

El sistema implementa reglas de seguridad de múltiples capas:

**1. Control de Acceso Basado en Roles (RBAC)**
```javascript
// Funciones helper para verificación de roles
function isAdmin() {
  return request.auth != null && 
         get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
}

function isDocente() {
  return request.auth != null && 
         get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'docente';
}
```

**2. Ownership Validation**
```javascript
// Usuarios solo pueden acceder a sus propios datos
match /users/{userId} {
  allow get: if request.auth.uid == userId || isAdmin() || isDocente();
}

match /progress/{progressId} {
  allow list: if request.auth != null && 
                 resource.data.user_id == request.auth.uid;
}
```

**3. Protección de Campos Sensibles**
```javascript
// Whitelist de campos editables por usuarios
function onlyUpdatingFields(allowedFields) {
  return request.resource.data.diff(resource.data)
           .affectedKeys().hasOnly(allowedFields);
}

// Blacklist de campos protegidos
function notUpdatingProtectedFields(protectedFields) {
  return !request.resource.data.diff(resource.data)
            .affectedKeys().hasAny(protectedFields);
}
```

#### Seguridad por Colección

| Colección | Read | Create | Update | Delete |
|-----------|------|--------|--------|--------|
| **users** | Own + Admin/Docente | Self + Admin | Self (limited) + Admin | Admin only |
| **progress** | Own + Admin/Docente | Self | Self + Admin/Docente | Admin/Docente |
| **enrollments** | Own + Admin/Docente | Self | Admin/Docente | Admin/Docente |
| **courses** | Enrolled + Admin/Docente | Admin/Docente | Admin/Docente | Admin |
| **missions** | Enrolled + Non-secret | Admin/Docente | Admin/Docente | Admin/Docente |
| **worlds** | Public | Admin | Admin | Admin |

### 🧪 Testing de Seguridad

El proyecto incluye una suite completa de tests automatizados:

```bash
# Ejecutar tests de seguridad
./scripts/test-firestore-rules.sh
```

**Tests incluidos:**
- ✅ Usuario lee su propio documento
- ✅ Usuario NO puede leer otros usuarios
- ✅ Usuario NO puede cambiar su role
- ✅ Usuario NO puede modificar campos protegidos
- ✅ Usuario NO puede listar progreso de otros
- ✅ Usuario NO puede otorgarse badges
- ✅ Queries filtradas funcionan correctamente
- ✅ Permisos de admin/docente funcionan
- ✅ (11 tests en total)

### 📚 Documentación de Seguridad

El proyecto incluye documentación exhaustiva sobre seguridad:

- 📖 [ANALISIS_SEGURIDAD_KAIROS.md](./ANALISIS_SEGURIDAD_KAIROS.md) - Análisis completo de vulnerabilidades
- 📖 [PLAN_SEGURIDAD_FIRESTORE.md](./PLAN_SEGURIDAD_FIRESTORE.md) - Plan de remediación
- 📖 [GUIA_DEPLOYMENT_SEGURO.md](./GUIA_DEPLOYMENT_SEGURO.md) - Guía de despliegue seguro
- 📖 [FIRESTORE_SECURITY_RULES.md](./FIRESTORE_SECURITY_RULES.md) - Documentación de reglas
- 📖 [CHECKLIST_DEPLOYMENT.md](./CHECKLIST_DEPLOYMENT.md) - Checklist pre-deployment

### 🛡️ Mejores Prácticas Implementadas

- ✅ **Principio de Menor Privilegio**: Usuarios solo tienen acceso a lo mínimo necesario
- ✅ **Defense in Depth**: Múltiples capas de seguridad
- ✅ **Separation of Duties**: Separación entre `get` y `list` operations
- ✅ **Input Validation**: Validación en reglas de Firestore
- ✅ **Audit Trail**: Timestamps en todas las operaciones
- ✅ **Automatic Backups**: Sistema de respaldo antes de cambios críticos
- ✅ **Rollback Capability**: Scripts de rollback automático
- ✅ **Secure by Default**: Deny-by-default approach

### 🔒 Variables de Entorno Seguras

```bash
# ❌ NUNCA commitear estas variables
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=your-app-id

# ✅ Usar en .env.local (no commiteado)
# ✅ Variables de producción en Orange Host / servidor
```

### 🚨 Reporte de Vulnerabilidades

Si encuentras una vulnerabilidad de seguridad:

1. **NO** abras un issue público
2. Envía un email a: **security@merakisys.com**
3. Incluye detalles técnicos y pasos para reproducir
4. Recibirás respuesta en 48 horas

---

## 🎨 Personalización

### Paleta de Colores

```javascript
// tailwind.config.js
module.exports = {
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#e6f9f0',
          100: '#b3efd4',
          500: '#26d07c',  // Verde principal
          600: '#1fb76a',
          700: '#189e58',
        },
        secondary: {
          50: '#e6f0f6',
          100: '#b3d4e3',
          500: '#005b90',  // Azul principal
          600: '#004d7a',
          700: '#003f64',
        }
      }
    }
  }
}
```

### Configuración de Gamificación

Los parámetros de XP, niveles y recompensas están configurables:

```typescript
// src/config/gamification.ts
export const GAMIFICATION_CONFIG = {
  xpPerTask: 100,           // XP base por tarea
  adrenalineMultiplier: 2,  // Multiplicador modo adrenalina
  levelThreshold: 1000,     // XP para subir de nivel
  // ...más configuraciones
};
```

---

## 🤝 Contribuir

Las contribuciones son lo que hacen que la comunidad de código abierto sea un lugar increíble para aprender, inspirar y crear.

### Cómo Contribuir

1. **Fork el proyecto**
2. **Crea tu rama de feature** (`git checkout -b feature/AmazingFeature`)
3. **Commit tus cambios** (`git commit -m 'Add: Amazing Feature'`)
4. **Push a la rama** (`git push origin feature/AmazingFeature`)
5. **Abre un Pull Request**

### Estándares de Código

- ✅ Usar TypeScript con tipado estricto
- ✅ Seguir las convenciones de nomenclatura
- ✅ Comentar código complejo
- ✅ Escribir commits descriptivos
- ✅ Actualizar documentación si es necesario

---

## 📄 Licencia

Copyright © 2026 **Fridel Baldiviezo**. Todos los derechos reservados.

Este proyecto es **software propietario**. No está permitido copiar, modificar, distribuir o usar este código sin autorización explícita del autor.

---

## 👨‍💻 Contacto

**Fridel Baldiviezo** - Desarrollador Principal

- 🌐 Website: [merakisys.com](https://merakisys.com)
- 📧 Email: contacto@merakisys.com
- 💼 LinkedIn: [linkedin.com/in/fridel-baldiviezo](https://linkedin.com/in/fridel-baldiviezo)

**Link del Proyecto**: [https://github.com/yourusername/kairos](https://github.com/yourusername/kairos)

---

## 🙏 Agradecimientos

- [React](https://react.dev/) - Por el increíble framework
- [Firebase](https://firebase.google.com/) - Por la infraestructura robusta
- [Tailwind CSS](https://tailwindcss.com/) - Por el sistema de diseño flexible
- [Lucide Icons](https://lucide.dev/) - Por los iconos hermosos
- Comunidad de desarrolladores por el apoyo continuo

---

<div align="center">
  <p><strong>Desarrollado con ❤️ para transformar la educación</strong></p>
  <p>
    <a href="#-kairos">Volver arriba ↑</a>
  </p>
</div>

# Sistema de Versiones de Kairos

## Estructura Implementada

El sistema de versiones de Kairos está diseñado para ser fácil de mantener y actualizar.

### Componentes

1. **Footer** (`src/components/Layout/Footer.tsx`)
   - Muestra información del copyright, versión actual y desarrollador
   - Aparece en todas las vistas de usuarios autenticados (estudiantes, docentes, admin)
   - No aparece en las páginas de login o registro
   - Al hacer clic en el número de versión, se abre el modal de historial

2. **VersionHistoryModal** (`src/components/Layout/VersionHistoryModal.tsx`)
   - Modal con el historial completo de versiones
   - Muestra cada versión con su fecha, título y lista de cambios
   - Los cambios están categorizados visualmente:
     - 🌟 **Nueva Funcionalidad** (verde): Nuevas características
     - ✓ **Mejora** (azul): Mejoras a funcionalidades existentes
     - 🔀 **Corrección** (naranja): Bugs corregidos o fixes

3. **Constantes de Versión** (`src/constants/version.ts`)
   - Archivo centralizado con toda la información de versiones
   - Fácil de actualizar cuando se lance una nueva versión

## Cómo Agregar una Nueva Versión

### Paso 1: Actualizar la versión actual

En el archivo `src/constants/version.ts`, actualiza el número de versión:

```typescript
export const PROJECT_INFO = {
  name: 'Kairos',
  currentVersion: '1.1.6', // Versión actual
  developer: 'Fridel Baldiviezo',
  year: 2026,
  description: 'Sistema de Gestión Educativa'
};
```

### Paso 2: Agregar la nueva versión al historial

En el mismo archivo, agrega la nueva versión al inicio del array `VERSION_HISTORY`:

```typescript
export const VERSION_HISTORY: Version[] = [
  {
    version: '1.0.6', // Nueva versión
    date: '15 de Marzo, 2026', // Fecha de lanzamiento
    title: 'Título Descriptivo de la Versión',
    changes: [
      {
        category: 'feature', // o 'improvement' o 'fix'
        description: 'Descripción del cambio'
      },
      {
        category: 'improvement',
        description: 'Otro cambio'
      }
      // ... más cambios
    ]
  },
  // Las versiones anteriores permanecen aquí
  {
    version: '1.0.5',
    // ...
  }
];
```

### Categorías de Cambios

- **`feature`**: Nueva funcionalidad que antes no existía
- **`improvement`**: Mejora a una funcionalidad existente
- **`fix`**: Corrección de errores o problemas

### Ejemplo Completo

```typescript
export const VERSION_HISTORY: Version[] = [
  {
    version: '1.0.6',
    date: '15 de Marzo, 2026',
    title: 'Mejoras en el Sistema de Ranking',
    changes: [
      {
        category: 'feature',
        description: 'Ranking global que muestra los mejores estudiantes de todos los cursos'
      },
      {
        category: 'improvement',
        description: 'Optimización de carga de datos en el dashboard de estudiantes'
      },
      {
        category: 'fix',
        description: 'Corrección en el cálculo de XP acumulado cuando se eliminan tareas'
      }
    ]
  },
  {
    version: '1.0.5',
    date: '3 de Febrero, 2026',
    // ...
  }
];
```

## Ubicación Visual

### Footer
El footer aparece en la parte inferior de todas las páginas para usuarios autenticados:

```
© 2026 Kairos • v1.0.5 • Desarrollado por Fridel Baldiviezo • Todos los derechos reservados
```

### Modal de Versiones
Al hacer clic en el número de versión (v1.0.5), se abre un modal elegante con:
- Header con gradiente morado
- Lista de todas las versiones
- Cada versión muestra:
  - Badge con el número de versión
  - Fecha de lanzamiento
  - Título descriptivo
  - Lista de cambios con iconos de categoría
- Footer con información del desarrollador

## Diseño UI/UX

**Decisiones de diseño:**
- **Footer persistente**: Siempre visible pero discreto, no interrumpe la experiencia
- **Modal en lugar de página**: Acceso rápido sin navegar fuera del contexto actual
- **Categorización visual**: Colores e iconos diferentes para cada tipo de cambio
- **Orden cronológico**: Versiones más recientes primero
- **Animaciones sutiles**: Entrada suave del modal, hover effects en las tarjetas

**Accesibilidad:**
- Botón de versión con title/tooltip
- Modal se puede cerrar con X o haciendo clic en el backdrop
- Colores con buen contraste
- Estructura semántica HTML

## Ventajas del Sistema

1. **Centralizado**: Toda la información en un solo archivo
2. **Fácil de actualizar**: Solo editar `version.ts`
3. **Automático**: Los cambios se reflejan en footer y modal automáticamente
4. **Escalable**: Soporta infinitas versiones sin cambios en los componentes
5. **Profesional**: Da credibilidad y transparencia al proyecto
6. **TypeScript**: Validación de tipos para prevenir errores

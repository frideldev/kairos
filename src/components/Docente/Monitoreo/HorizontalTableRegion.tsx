import type { ReactNode } from 'react';

export function HorizontalTableRegion({
  label,
  minWidth,
  children,
}: {
  label: string;
  minWidth: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="px-4 pb-2 text-xs text-gray-500 sm:hidden">
        Desliza horizontalmente para ver todas las columnas.
      </p>
      <div
        role="region"
        aria-label={label}
        tabIndex={0}
        className="max-w-full overflow-x-auto overscroll-x-contain focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        <div style={{ minWidth }}>{children}</div>
      </div>
    </div>
  );
}

import { useState, useMemo, useCallback } from 'react';

interface UsePaginationResult<T> {
  currentItems: T[];
  currentPage: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
  totalItems: number;
  goToPage: (page: number) => void;
  nextPage: () => void;
  prevPage: () => void;
  hasNextPage: boolean;
  hasPrevPage: boolean;
  resetPage: () => void;
}

/**
 * Hook reutilizable para paginación
 * @param items - Array de items a paginar
 * @param itemsPerPage - Número de items por página (default: 10)
 * @returns Objeto con items paginados y funciones de control
 */
export function usePagination<T>(
  items: T[],
  itemsPerPage = 10
): UsePaginationResult<T> {
  const [currentPage, setCurrentPage] = useState(1);
  
  const totalPages = Math.ceil(items.length / itemsPerPage);

  if (currentPage > totalPages && totalPages > 0) {
    setCurrentPage(totalPages);
  }

  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  
  const currentItems = useMemo(() => {
    return items.slice(startIndex, endIndex);
  }, [items, startIndex, endIndex]);
  
  // ✅ FIX: Usar useCallback para memorizar funciones
  const goToPage = useCallback((page: number) => {
    const validPage = Math.max(1, Math.min(page, totalPages));
    setCurrentPage(validPage);
  }, [totalPages]);
  
  const nextPage = useCallback(() => {
    setCurrentPage(prev => (prev < totalPages ? prev + 1 : prev));
  }, [totalPages]);
  
  const prevPage = useCallback(() => {
    setCurrentPage(prev => (prev > 1 ? prev - 1 : prev));
  }, []);
  
  const resetPage = useCallback(() => {
    setCurrentPage(1);
  }, []);
  
  return {
    currentItems,
    currentPage,
    totalPages,
    startIndex,
    endIndex: Math.min(endIndex, items.length),
    totalItems: items.length,
    goToPage,
    nextPage,
    prevPage,
    hasNextPage: currentPage < totalPages,
    hasPrevPage: currentPage > 1,
    resetPage
  };
}

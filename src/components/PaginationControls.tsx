import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationControlsProps {
  currentPage: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
  totalItems: number;
  onPrevious: () => void;
  onNext: () => void;
  hasPrevPage: boolean;
  hasNextPage: boolean;
}

export default function PaginationControls({
  currentPage,
  totalPages,
  startIndex,
  endIndex,
  totalItems,
  onPrevious,
  onNext,
  hasPrevPage,
  hasNextPage
}: PaginationControlsProps) {
  if (totalPages <= 1) return null;
  
  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 bg-gray-50 border-t border-gray-200 rounded-b-xl">
      <p className="text-sm text-gray-600">
        Mostrando <span className="font-semibold">{startIndex + 1}</span>-
        <span className="font-semibold">{endIndex}</span> de{' '}
        <span className="font-semibold">{totalItems}</span>
        {totalItems === 1 ? ' resultado' : ' resultados'}
      </p>
      
      <div className="flex items-center gap-2">
        <button
          onClick={onPrevious}
          disabled={!hasPrevPage}
          className="px-4 py-2 bg-gray-600 hover:bg-gray-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg transition-colors flex items-center gap-2 font-medium"
          aria-label="Página anterior"
        >
          <ChevronLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Anterior</span>
        </button>
        
        <span className="px-4 py-2 bg-white border border-gray-300 text-gray-900 rounded-lg font-medium min-w-[100px] text-center">
          Página {currentPage} de {totalPages}
        </span>
        
        <button
          onClick={onNext}
          disabled={!hasNextPage}
          className="px-4 py-2 bg-gray-600 hover:bg-gray-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg transition-colors flex items-center gap-2 font-medium"
          aria-label="Página siguiente"
        >
          <span className="hidden sm:inline">Siguiente</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

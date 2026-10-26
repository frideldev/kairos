import { Info } from 'lucide-react';
import { PROJECT_INFO } from '../../constants/version';

interface FooterProps {
  onVersionClick: () => void;
}

const Footer = ({ onVersionClick }: FooterProps) => {
  return (
    <footer className="bg-white/80 dark:bg-[#0a0d16]/95 backdrop-blur-sm border-t border-gray-200 px-6 py-3 text-center">
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-gray-600 dark:text-gray-400">
        <span>© {PROJECT_INFO.year} {PROJECT_INFO.name}</span>
        <span className="text-gray-400 dark:text-gray-600">•</span>
        <button
          onClick={onVersionClick}
          className="inline-flex items-center gap-1 font-semibold text-primary-600 hover:text-primary-700 transition-colors hover:underline"
          title="Ver historial de versiones"
        >
          <Info className="h-3 w-3" />
          v{PROJECT_INFO.currentVersion}
        </button>
        <span className="text-gray-400 dark:text-gray-600">•</span>
        <span>Desarrollado por <span className="font-semibold text-gray-700 dark:text-gray-300">{PROJECT_INFO.developer}</span></span>
        <span className="text-gray-400 dark:text-gray-600">•</span>
        <span className="text-gray-500 dark:text-gray-500">Todos los derechos reservados</span>
      </div>
    </footer>
  );
};

export default Footer;

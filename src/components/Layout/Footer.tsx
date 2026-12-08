import { Info } from 'lucide-react';
import { PROJECT_INFO } from '../../constants/version';

interface FooterProps {
  onVersionClick: () => void;
}

const Footer = ({ onVersionClick }: FooterProps) => {
  return (
    <footer className="shell-footer px-4 sm:px-6 py-2.5">
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
        <span>© {PROJECT_INFO.year} {PROJECT_INFO.name}</span>
        <button
          onClick={onVersionClick}
          className="inline-flex items-center gap-1 rounded-full border border-primary-500/30 bg-primary-500/10 px-2.5 py-0.5 font-semibold text-primary-700 dark:text-primary-300 transition-colors hover:bg-primary-500/20"
          title="Ver historial de versiones"
        >
          <Info className="h-3 w-3" aria-hidden="true" />
          v{PROJECT_INFO.currentVersion}
        </button>
        <span>
          Desarrollado por <span className="font-semibold" style={{ color: 'var(--text-base)' }}>{PROJECT_INFO.developer}</span>
        </span>
        <span style={{ color: 'var(--text-muted)' }}>Todos los derechos reservados</span>
      </div>
    </footer>
  );
};

export default Footer;

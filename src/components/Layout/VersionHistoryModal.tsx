import { X, GitBranch, CheckCircle, Sparkles, User } from 'lucide-react';
import { PROJECT_INFO, VERSION_HISTORY, type ChangeCategory } from '../../constants/version';

interface VersionHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const categoryConfig: Record<ChangeCategory, {
  icon: typeof Sparkles;
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
}> = {
  feature: {
    icon: Sparkles,
    label: 'Nueva Funcionalidad',
    color: 'text-green-600',
    bgColor: 'bg-green-50',
    borderColor: 'border-green-200'
  },
  improvement: {
    icon: CheckCircle,
    label: 'Mejora',
    color: 'text-blue-600',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-200'
  },
  fix: {
    icon: GitBranch,
    label: 'Corrección',
    color: 'text-orange-600',
    bgColor: 'bg-orange-50',
    borderColor: 'border-orange-200'
  }
};

const VersionHistoryModal = ({ isOpen, onClose }: VersionHistoryModalProps) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      
      {/* Modal */}
      <div className="flex min-h-full items-center justify-center p-4">
        <div className="relative w-full max-w-3xl bg-white dark:bg-[#141828] rounded-2xl shadow-2xl transform transition-all animate-slide-up">
          {/* Header */}
          <div className="sticky top-0 z-10 bg-linear-to-r from-primary-500 to-secondary-500 text-white px-6 py-5 rounded-t-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <GitBranch className="h-6 w-6" />
                <div>
                  <h2 className="text-2xl font-bold">Historial de Versiones</h2>
                  <p className="text-white/90 text-sm mt-0.5">{PROJECT_INFO.name} - {PROJECT_INFO.description}</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 hover:bg-white/20 rounded-lg transition-colors"
                aria-label="Cerrar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="px-6 py-6 max-h-[calc(100vh-200px)] overflow-y-auto">
            {VERSION_HISTORY.map((version, index) => (
              <div key={version.version} className={index > 0 ? 'mt-8' : ''}>
                {/* Version Header */}
                <div className="flex items-center gap-3 mb-4">
                  <div className="bg-linear-to-br from-primary-500 to-secondary-500 text-white px-4 py-1.5 rounded-full font-bold text-sm shadow-lg">
                    v{version.version}
                  </div>
                  <div className="text-gray-500 text-sm">{version.date}</div>
                </div>

                <h3 className="text-xl font-bold text-gray-800 mb-4">{version.title}</h3>

                {/* Changes List */}
                <div className="space-y-3">
                  {version.changes.map((change, changeIndex) => {
                    const config = categoryConfig[change.category];
                    const Icon = config.icon;
                    
                    return (
                      <div 
                        key={changeIndex}
                        className={`flex gap-3 p-4 rounded-xl border-2 ${config.bgColor} ${config.borderColor} transition-all hover:shadow-md`}
                      >
                        <div className={`shrink-0 ${config.color} mt-0.5`}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <div className={`text-xs font-semibold ${config.color} uppercase tracking-wide`}>
                              {config.label}
                            </div>
                            {change.reportedBy && (
                              <div className="flex items-center gap-1.5 bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 px-2.5 py-1 rounded-full">
                                <User className="h-3 w-3 text-purple-600" />
                                <span className="text-xs font-medium text-purple-700">
                                  {change.reportedBy}
                                </span>
                              </div>
                            )}
                          </div>
                          <p className="text-gray-700 text-sm leading-relaxed">
                            {change.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="border-t border-gray-200 px-6 py-4 bg-gray-50 dark:bg-[#0f1320] rounded-b-2xl">
            <div className="text-center text-sm text-gray-600">
              <p className="font-semibold">Desarrollado con ❤️ por {PROJECT_INFO.developer}</p>
              <p className="text-xs text-gray-500 mt-1">© {PROJECT_INFO.year} {PROJECT_INFO.name}. Todos los derechos reservados.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VersionHistoryModal;

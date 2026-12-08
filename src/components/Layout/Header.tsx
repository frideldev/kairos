import { Menu, LogOut, Bell, Sun, Moon, ChevronDown, User } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useNavigate, Link } from 'react-router-dom';
import { useNotifications } from '../../contexts/NotificationContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useRef, useState, useEffect } from 'react';

interface HeaderProps {
  onMenuClick: () => void;
  isMenuOpen: boolean;
  onNotificationClick?: () => void;
}

const Header = ({ onMenuClick, isMenuOpen, onNotificationClick }: HeaderProps) => {
  const { user, userRole, logout } = useAuth();
  const navigate = useNavigate();
  const { unreadCount } = useNotifications();
  const { isDark, toggleTheme } = useTheme();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const handleLogout = async () => {
    setIsUserMenuOpen(false);
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      console.error('Error al cerrar sesión:', error);
    }
  };

  // Cerrar al hacer click fuera
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsUserMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    if (isUserMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscape);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isUserMenuOpen]);

  const roleLabel =
    userRole === 'admin' ? 'Administrador' :
    userRole === 'docente' ? 'Docente' : 'Estudiante';

  const profilePath =
    userRole === 'admin' ? '/admin/dashboard' :
    userRole === 'docente' ? '/docente/dashboard' : '/estudiante/perfil';

  return (
    <header className="navbar h-16 px-4 sm:px-6 flex items-center justify-between">
      <button
        onClick={onMenuClick}
        id="kairos-menu-toggle"
        className="lg:hidden shell-icon-btn"
        aria-label="Abrir menú de navegación"
        aria-expanded={isMenuOpen}
        aria-controls="kairos-sidebar"
      >
        <Menu className="w-6 h-6" />
      </button>

      <div className="flex-1" />

      <div className="flex items-center gap-1.5">
        {/* Theme toggle */}
        <button
          onClick={toggleTheme}
          title={isDark ? 'Modo claro' : 'Modo oscuro'}
          aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
          aria-pressed={isDark}
          className="shell-icon-btn"
        >
          {isDark
            ? <Sun className="w-5 h-5 text-amber-400" />
            : <Moon className="w-5 h-5" />
          }
        </button>

        {/* Notifications */}
        <button
          onClick={onNotificationClick}
          aria-label={unreadCount > 0 ? `Notificaciones, ${unreadCount} sin leer` : 'Notificaciones'}
          className="shell-icon-btn relative"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 bg-red-500 text-white text-[0.65rem] font-bold rounded-full flex items-center justify-center ring-2 ring-white dark:ring-[#0a0d16]">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        {/* User menu */}
        <div ref={menuRef} className="relative ml-1">
          <button
            ref={menuButtonRef}
            onClick={() => setIsUserMenuOpen((prev) => !prev)}
            aria-label="Menú de usuario"
            aria-expanded={isUserMenuOpen}
            aria-haspopup={true}
            className="flex items-center gap-2.5 pl-1.5 pr-2.5 py-1 rounded-2xl border border-transparent hover:border-(--border-base) hover:bg-(--surface-hover) transition-colors"
          >
            {/* Avatar */}
            <div className="shell-avatar w-8 h-8 text-sm">
              {user?.email?.charAt(0).toUpperCase() ?? '?'}
            </div>
            {/* Name (hidden on small screens) */}
            <span className="hidden sm:flex flex-col items-start leading-tight">
              <span className="text-sm font-semibold max-w-28 truncate" style={{ color: 'var(--text-base)' }}>
                {user?.displayName || user?.email?.split('@')[0] || 'Usuario'}
              </span>
              <span className="text-[0.68rem]" style={{ color: 'var(--text-muted)' }}>{roleLabel}</span>
            </span>
            <ChevronDown
              className={`hidden sm:block w-4 h-4 text-gray-500 transition-transform duration-200 ${isUserMenuOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {/* Dropdown */}
          {isUserMenuOpen && (
            <div className="absolute right-0 top-full mt-2 w-64 bg-white dark:bg-[#0d1117] border border-gray-200 dark:border-[#1e2535] rounded-3xl shadow-2xl z-50 overflow-hidden">
              {/* User info header */}
              <div className="px-4 py-4 border-b border-gray-100 dark:border-[#1e2535] bg-linear-to-br from-primary-500/10 to-secondary-400/10">
                <div className="flex items-center gap-3">
                  <div className="shell-avatar w-10 h-10">
                    {user?.email?.charAt(0).toUpperCase() ?? '?'}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">
                      {user?.displayName || 'Usuario'}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{user?.email}</p>
                    {userRole && (
                      <span className="inline-block mt-1 px-2 py-0.5 bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-400 text-xs rounded-full">
                        {roleLabel}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="p-1.5">
                <Link
                  to={profilePath}
                  onClick={() => setIsUserMenuOpen(false)}
                  className="flex items-center gap-2.5 w-full px-3 py-2 text-sm text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                >
                  <User className="w-4 h-4" />
                  Mi perfil
                </Link>
                <div className="my-1 h-px bg-gray-100 dark:bg-[#1e2535]" />
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2.5 w-full px-3 py-2 text-sm text-red-500 dark:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors font-medium"
                >
                  <LogOut className="w-4 h-4" />
                  Cerrar sesión
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;

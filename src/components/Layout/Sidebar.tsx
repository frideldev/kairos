import { Link, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { courseService } from '../../services/course.service';
import { DEFAULT_COURSE_MODULES, isCourseModuleEnabled } from '../../constants/courseModules';
import type { CourseModules } from '../../types/course.types';
import { 
  Home, 
  Globe, 
  Users, 
  BookOpen, 
  Target, 
  Trophy,
  Clock,
  Flame,
  Shield,
  GraduationCap,
  MailPlus,
  QrCode,
  Tags,
  Thermometer,
  Puzzle,
  FileUp
} from 'lucide-react';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const Sidebar = ({ isOpen, onClose }: SidebarProps) => {
  const location = useLocation();
  const { user, isAdmin, isDocente, isEstudiante } = useAuth();
  const [availableModules, setAvailableModules] =
    useState<CourseModules>(DEFAULT_COURSE_MODULES);

  useEffect(() => {
    let active = true;
    const loadModules = async () => {
      if (isAdmin) {
        setAvailableModules(DEFAULT_COURSE_MODULES);
        return;
      }
      if (!user || (!isDocente && !isEstudiante)) {
        setAvailableModules({
          rankings: false,
          qrAttendance: false,
          softSkills: false,
          justifications: false,
          teams: false,
          gaming: false
        });
        return;
      }

      try {
        const courses = isDocente
          ? await courseService.getByDocenteId(user.uid)
          : await courseService.getEnrolledByUserId(user.uid);
        if (!active) return;
        setAvailableModules({
          rankings: courses.some(course => isCourseModuleEnabled(course.modules, 'rankings')),
          qrAttendance: courses.some(course => isCourseModuleEnabled(course.modules, 'qrAttendance')),
          softSkills: courses.some(course => isCourseModuleEnabled(course.modules, 'softSkills')),
          justifications: courses.some(course => isCourseModuleEnabled(course.modules, 'justifications')),
          teams: courses.some(course => isCourseModuleEnabled(course.modules, 'teams')),
          gaming: courses.some(course => isCourseModuleEnabled(course.modules, 'gaming'))
        });
      } catch (error) {
        console.error('Error loading course modules for navigation:', error);
        if (active) {
          setAvailableModules({
            rankings: false,
            qrAttendance: false,
            softSkills: false,
            justifications: false,
            teams: false,
            gaming: false
          });
        }
      }
    };

    void loadModules();
    return () => { active = false; };
  }, [isAdmin, isDocente, isEstudiante, user]);

  const isActive = (path: string) => {
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  useEffect(() => {
    if (isOpen) {
      document.querySelector<HTMLAnchorElement>('#kairos-sidebar a')?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        document.getElementById('kairos-menu-toggle')?.focus();
        return;
      }

      if (event.key !== 'Tab') return;

      const sidebar = document.getElementById('kairos-sidebar');
      const focusableElements = sidebar?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusableElements?.length) return;

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Menú dinámico según el rol
  const getMenuItems = () => {
    if (isAdmin) {
      return [
        { title: 'Dashboard', icon: Home, path: '/admin/dashboard' },
        { title: 'Mundos', icon: Globe, path: '/admin/worlds' },
        { title: 'Docentes', icon: Users, path: '/admin/docentes' },
        { title: 'Estudiantes', icon: GraduationCap, path: '/admin/estudiantes' },
        { title: 'Invitaciones', icon: MailPlus, path: '/admin/invitaciones' },
        { title: 'Cursos', icon: BookOpen, path: '/admin/cursos' },
        { title: 'Valores', icon: Tags, path: '/admin/valores' },
        { title: 'Evaluación', icon: GraduationCap, path: '/admin/evaluacion' },
        { title: 'Termómetro', icon: Thermometer, path: '/admin/termometro' },
        { title: 'Kairos Gaming', icon: Puzzle, path: '/admin/gaming/plugins' },
        { title: 'Importar XP Asertiva', icon: FileUp, path: '/admin/xp/asertiva' },
        { title: 'Pendientes', icon: Clock, path: '/admin/docentes-pendientes' },
      ];
    }
    
    if (isDocente) {
      return [
        { title: 'Dashboard', icon: Home, path: '/docente/dashboard' },
        { title: 'Cursos', icon: BookOpen, path: '/docente/cursos' },
        { title: 'Invitaciones', icon: MailPlus, path: '/docente/invitaciones' },
        { title: 'Misiones', icon: Target, path: '/docente/misiones' },
      ];
    }
    
    if (isEstudiante) {
      return [
        { title: 'Dashboard', icon: Home, path: '/estudiante/dashboard' },
        { title: 'Cursos', icon: BookOpen, path: '/estudiante/cursos' },
        { title: 'Misiones', icon: Target, path: '/estudiante/misiones' },
        { title: 'Rankings', icon: Trophy, path: '/estudiante/ranking', module: 'rankings' as const },
        { title: 'Asistencia QR', icon: QrCode, path: '/estudiante/qr-scanner', module: 'qrAttendance' as const },
        { title: 'Bitácora', icon: Flame, path: '/estudiante/bitacora' },
        { title: 'Justificaciones', icon: Shield, path: '/estudiante/mis-justificaciones', module: 'justifications' as const },
        { title: 'Teams', icon: Users, path: '/estudiante/sindicatos', module: 'teams' as const },
        // { title: 'Badges', icon: Award, path: '/estudiante/badges' },
      ];
    }
    
    // Default fallback
    return [
      { title: 'Dashboard', icon: Home, path: '/dashboard' },
    ];
  };

  const menuItems = getMenuItems();
  const sectionLabel = isAdmin ? 'Administración' : isDocente ? 'Docente' : isEstudiante ? 'Estudiante' : 'Menú';

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <button
          className="fixed inset-0 z-40 block bg-black/50 lg:hidden"
          onClick={onClose}
          aria-label="Cerrar menú de navegación"
        />
      )}

      {/* Sidebar */}
      <aside
        id="kairos-sidebar"
        role={isOpen ? 'dialog' : undefined}
        aria-modal={isOpen ? true : undefined}
        aria-label="Navegación principal"
        className={`
          fixed top-0 left-0 z-50 flex h-dvh w-64 flex-col
          shell-sidebar
          transform transition-transform duration-300 ease-in-out
          ${isOpen ? 'visible' : 'invisible lg:visible'}
          lg:translate-x-0 lg:static lg:z-auto
          ${isOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        {/* Logo */}
        <div className="flex items-center justify-between h-16 px-4">
          <Link to="/dashboard" className="shell-brand" aria-label="Kairos, ir al inicio">
            <span className="shell-brand-mark">
              <img src="/isotipo.png" alt="" className="w-7 h-7 object-contain" />
            </span>
            <span className="flex flex-col">
              <span className="shell-brand-name">Kairos</span>
              <span className="text-[0.65rem] font-medium" style={{ color: 'var(--text-muted)' }}>by Merakisys</span>
            </span>
          </Link>
          <button
            onClick={onClose}
            aria-label="Cerrar menú de navegación"
            className="lg:hidden shell-icon-btn">
            <svg aria-hidden="true" className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Navigation */}
        <nav aria-label="Secciones" className="flex-1 overflow-y-auto px-4 py-3 space-y-1">
          <p className="shell-nav-label" aria-hidden="true">{sectionLabel}</p>
          {menuItems.filter(item => item.module === undefined || availableModules[item.module]).map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={onClose}
                aria-current={isActive(item.path) ? 'page' : undefined}
                className="shell-link"
              >
                <span className="shell-link-icon">
                  <Icon aria-hidden="true" className="w-[1.15rem] h-[1.15rem]" />
                </span>
                <span>{item.title}</span>
              </Link>
            );
          })}
        </nav>

        <div className="shell-role-card">
          <p className="text-xs font-bold" style={{ color: 'var(--text-base)' }}>Aprende, avanza y crece</p>
          <p className="text-[0.7rem] mt-0.5" style={{ color: 'var(--text-secondary)' }}>Espacio de {sectionLabel.toLowerCase()}</p>
        </div>

      </aside>
    </>
  );
};

export default Sidebar;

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
  QrCode
} from 'lucide-react';
import logo from '../../assets/isotipo.png';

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

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        document.getElementById('kairos-menu-toggle')?.focus();
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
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
        aria-label="Navegación principal"
        className={`
          fixed top-0 left-0 z-50 flex h-dvh w-64 flex-col
          bg-white dark:bg-[#0d1117] border-r border-gray-200 dark:border-[#1e2535]
          transform transition-transform duration-300 ease-in-out
          ${isOpen ? 'visible' : 'invisible lg:visible'}
          lg:translate-x-0 lg:static lg:z-auto
          ${isOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        {/* Logo */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-gray-200 dark:border-[#1e2535]">
          <Link to="/dashboard" className="flex items-center space-x-3">
            <img src={logo} alt="Kairos" className="w-8 h-8" />
            <span className="text-xl font-bold bg-linear-to-r from-primary-500 to-secondary-500 bg-clip-text text-transparent">
              Kairos
            </span>
          </Link>
          <button
            onClick={onClose}
            aria-label="Cerrar menú de navegación"
            className="lg:hidden p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 text-gray-600 dark:text-gray-400">
            <svg aria-hidden="true" className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Navigation */}
        <nav aria-label="Secciones" className="flex-1 overflow-y-auto p-4 space-y-1">
          {menuItems.filter(item => item.module === undefined || availableModules[item.module]).map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={onClose}
                aria-current={isActive(item.path) ? 'page' : undefined}
                className={`
                  flex items-center space-x-3 px-4 py-3 rounded-xl font-medium
                  transition-all duration-200
                  ${
                    isActive(item.path)
                      ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400 shadow-sm'
                      : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/5'
                  }
                `}
              >
                <Icon aria-hidden="true" className="w-5 h-5" />
                <span>{item.title}</span>
              </Link>
            );
          })}
        </nav>

      </aside>
    </>
  );
};

export default Sidebar;

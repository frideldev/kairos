import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { courseService } from '../../services/course.service';
import { isCourseModuleEnabled } from '../../constants/courseModules';
import type { CourseModules } from '../../types/course.types';
import { useAuth } from '../../hooks/useAuth';

interface CourseModuleGateProps {
  module: keyof CourseModules;
  children: ReactNode;
}

interface ModuleAccessResult {
  module: keyof CourseModules;
  courseId?: string;
  userId?: string;
  isAdmin: boolean;
  isDocente: boolean;
  allowed: boolean;
}

export default function CourseModuleGate({
  module,
  children
}: CourseModuleGateProps) {
  const { user, isAdmin, isDocente } = useAuth();
  const params = useParams();
  const courseId = params.courseId ?? params.id;
  const userId = user?.uid;
  const [accessResult, setAccessResult] = useState<ModuleAccessResult | null>(null);

  useEffect(() => {
    let active = true;
    const checkAccess = async (): Promise<boolean> => {
      if (isAdmin) {
        return true;
      }
      if (!user) {
        return false;
      }

      try {
        const courses = courseId
          ? [await courseService.getById(courseId)]
          : isDocente
            ? await courseService.getByDocenteId(user.uid)
            : await courseService.getEnrolledByUserId(user.uid);
        return courses.some(course =>
          course !== null && isCourseModuleEnabled(course.modules, module)
        );
      } catch (error) {
        console.error(`Error checking course module "${module}":`, error);
        return false;
      }
    };

    void checkAccess().then(allowed => {
      if (active) {
        setAccessResult({
          module,
          courseId,
          userId,
          isAdmin,
          isDocente,
          allowed
        });
      }
    });
    return () => { active = false; };
  }, [courseId, isAdmin, isDocente, module, user, userId]);

  const resultMatchesCurrentAccess =
    accessResult?.module === module &&
    accessResult.courseId === courseId &&
    accessResult.userId === userId &&
    accessResult.isAdmin === isAdmin &&
    accessResult.isDocente === isDocente;
  const allowed = resultMatchesCurrentAccess ? accessResult.allowed : null;

  if (allowed === null) {
    return (
      <div className="flex min-h-48 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary-500" />
      </div>
    );
  }

  if (!allowed) return <Navigate to="/dashboard" replace />;
  return children;
}

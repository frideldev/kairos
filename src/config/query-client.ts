import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      gcTime: 1000 * 60 * 30,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export const queryKeys = {
  worlds: {
    all: ['worlds'] as const,
    active: ['worlds', 'active'] as const,
    detail: (worldId: string) => ['worlds', worldId] as const,
  },
  courses: {
    all: ['courses'] as const,
    byWorld: (worldId: string) => ['courses', 'world', worldId] as const,
    byTeacher: (teacherId: string) => ['courses', 'teacher', teacherId] as const,
    detail: (courseId: string) => ['courses', courseId] as const,
    stages: (courseId: string) => ['courses', courseId, 'stages'] as const,
    valueSettings: (courseId: string) => ['courses', courseId, 'valueSettings'] as const,
  },
  missions: {
    all: ['missions'] as const,
    byCourse: (courseId: string) => ['missions', 'course', courseId] as const,
    detail: (missionId: string) => ['missions', missionId] as const,
    tasks: (missionId: string) => ['missions', missionId, 'tasks'] as const,
    dailyByCourse: (courseId: string) => ['dailyMissions', 'course', courseId] as const,
  },
  rankings: {
    global: (worldId: string) => ['rankings', 'global', worldId] as const,
    course: (courseId: string) => ['rankings', 'course', courseId] as const,
  },
  users: {
    all: ['users'] as const,
    byWorld: (worldId: string) => ['users', 'world', worldId] as const,
    detail: (userId: string) => ['users', userId] as const,
  },
  catalogs: {
    values: ['catalogs', 'values'] as const,
    badges: ['catalogs', 'badges'] as const,
  },
  streaks: {
    course: (studentId: string, courseId: string) =>
      ['streaks', studentId, courseId] as const,
  },
} as const;

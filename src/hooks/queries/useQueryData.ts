import { useQuery, type QueryKey } from '@tanstack/react-query';
import { queryClient, queryKeys } from '../../config/query-client';
import { worldService } from '../../services/world.service';
import { courseService } from '../../services/course.service';
import { stageService } from '../../services/stage.service';
import { missionService } from '../../services/mission.service';
import { userService } from '../../services/user.service';
import { valueCatalogService } from '../../services/value-catalog.service';
import { badgeService } from '../../services/badge.service';

export const QUERY_STALE_TIME = {
  RANKING: 90_000,
  CONTENT: 300_000,
} as const;

export function fetchWithQueryCache<T>(
  queryKey: QueryKey,
  staleTime: number,
  queryFn: () => Promise<T>
): Promise<T> {
  return queryClient.fetchQuery({
    queryKey,
    queryFn,
    staleTime,
  });
}

export function useWorldsQuery() {
  return useQuery({
    queryKey: queryKeys.worlds.all,
    queryFn: () => worldService.getAll(),
  });
}

export function useCourseQuery(courseId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.courses.detail(courseId ?? ''),
    queryFn: () => courseService.getById(courseId!),
    enabled: Boolean(courseId),
  });
}

export function useCourseStagesQuery(courseId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.courses.stages(courseId ?? ''),
    queryFn: () => stageService.getByCourseIdWithStatus(courseId!),
    enabled: Boolean(courseId),
  });
}

export function useCourseMissionsQuery(courseId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.missions.byCourse(courseId ?? ''),
    queryFn: () => missionService.getByCourseId(courseId!),
    enabled: Boolean(courseId),
  });
}

export function useStudentsByWorldQuery(worldId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.rankings.global(worldId ?? ''),
    queryFn: () => userService.getByRole(worldId!, 'estudiante'),
    enabled: Boolean(worldId),
    staleTime: QUERY_STALE_TIME.RANKING,
  });
}

export function useValueCatalogQuery() {
  return useQuery({
    queryKey: queryKeys.catalogs.values,
    queryFn: () => valueCatalogService.getAll(),
  });
}

export function useBadgesQuery() {
  return useQuery({
    queryKey: queryKeys.catalogs.badges,
    queryFn: () => badgeService.getAll(),
  });
}

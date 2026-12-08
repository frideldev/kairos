import { useMutation, useQueryClient } from '@tanstack/react-query';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../../config/firebase-functions';
import { queryKeys } from '../../config/query-client';

function useCallableCfMutation<TInput extends Record<string, unknown>, TOutput = unknown>(
  functionName: string,
  invalidateKeys: readonly (readonly string[])[]
) {
  const qc = useQueryClient();

  return useMutation<TOutput, Error, TInput>({
    mutationFn: async (payload: TInput) => {
      const fn = httpsCallable<TInput, TOutput>(functions, functionName);
      const result = await fn(payload);
      return result.data;
    },
    onSuccess: async () => {
      await Promise.all(
        invalidateKeys.map((key) => qc.invalidateQueries({ queryKey: key }))
      );
    },
  });
}

export function useManageAttendanceMutation() {
  return useCallableCfMutation('manageAttendance', [
    ['rankings'],
    ['streaks'],
    queryKeys.users.all,
  ]);
}

export function useManageMissionsMutation() {
  return useCallableCfMutation('manageMissions', [
    queryKeys.missions.all,
    ['rankings'],
    ['streaks'],
    queryKeys.users.all,
  ]);
}

export function useManageDailyMissionsMutation() {
  return useCallableCfMutation('manageDailyMissions', [
    ['dailyMissions'],
    ['rankings'],
    ['streaks'],
    queryKeys.users.all,
  ]);
}

export function useManageSoftSkillsMutation() {
  return useCallableCfMutation('manageSoftSkills', [
    ['rankings'],
    queryKeys.users.all,
    queryKeys.catalogs.badges,
  ]);
}

export function useManageSyndicatesMutation() {
  return useCallableCfMutation('manageSyndicates', [
    queryKeys.courses.all,
    queryKeys.users.all,
  ]);
}

export function useManageStreaksMutation() {
  return useCallableCfMutation('manageStreaks', [
    ['streaks'],
    queryKeys.users.all,
  ]);
}

export function useManageAccessMutation() {
  return useCallableCfMutation('manageAccess', [
    queryKeys.users.all,
    queryKeys.worlds.all,
    queryKeys.courses.all,
  ]);
}

export function useManageGamingPluginsMutation() {
  return useCallableCfMutation('manageGamingPlugins', [
    queryKeys.courses.all,
    ['rankings'],
    queryKeys.users.all,
  ]);
}

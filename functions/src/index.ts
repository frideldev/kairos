import { setGlobalOptions } from 'firebase-functions/v2';

const FUNCTIONS_REGION = process.env.KAIROS_FUNCTIONS_REGION || 'us-central1';

setGlobalOptions({
  region: FUNCTIONS_REGION,
  minInstances: 0,
  maxInstances: 10,
  memory: '256MiB',
  timeoutSeconds: 15,
  concurrency: 80
});

export { manageAttendance } from './attendance/manageAttendance';
export { manageMissions } from './missions/manageMissions';
export { manageDailyMissions } from './daily-missions/manageDailyMissions';
export { manageSoftSkills } from './soft-skills/manageSoftSkills';
export { manageSyndicates } from './syndicates/manageSyndicates';
export { manageStreaks } from './streaks/manageStreaks';
export { manageAccess } from './access/manageAccess';
export { manageGamingPlugins } from './gaming/manageGamingPlugins';

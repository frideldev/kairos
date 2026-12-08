export const FEATURE_FLAGS = {
  USE_CF_ATTENDANCE: import.meta.env.VITE_USE_CF_ATTENDANCE === 'true',
  USE_CF_MISSIONS: import.meta.env.VITE_USE_CF_MISSIONS === 'true',
  USE_CF_APPROVAL: import.meta.env.VITE_USE_CF_APPROVAL === 'true',
  USE_CF_DAILY_MISSION: import.meta.env.VITE_USE_CF_DAILY_MISSION === 'true',
  USE_CF_SOFT_SKILLS: import.meta.env.VITE_USE_CF_SOFT_SKILLS === 'true',
  USE_CF_ASERTIVA_IMPORT: import.meta.env.VITE_USE_CF_ASERTIVA_IMPORT === 'true',
  USE_CF_SYNDICATE: import.meta.env.VITE_USE_CF_SYNDICATE === 'true',
  USE_CF_STREAKS: import.meta.env.VITE_USE_CF_STREAKS === 'true',
  USE_CF_JUSTIFICATIONS: import.meta.env.VITE_USE_CF_JUSTIFICATIONS === 'true',
  USE_CF_GAMING_PLUGINS: import.meta.env.VITE_USE_CF_GAMING_PLUGINS === 'true',
  USE_CF_INVITATIONS: import.meta.env.VITE_USE_CF_INVITATIONS === 'true',
} as const;

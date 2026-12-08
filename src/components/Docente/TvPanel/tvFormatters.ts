export const formatTvTime = (ms: number) =>
  new Date(ms).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' });

export const formatTvXP = (xp: number) => `${xp > 0 ? '+' : ''}${xp} XP`;

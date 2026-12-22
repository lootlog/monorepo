export const patrolAgeMinutes = (now: number, stamp: number) =>
  Math.floor(Math.max(0, now - stamp) / 60000);

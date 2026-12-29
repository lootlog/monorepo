export const CACHE_TTL = {
  USER_GUILDS: 600,
  MAX_STALE_CACHE_AGE: 900,
} as const;

export function getUserGuildsCacheKey(
  discordId: string,
  userId: string,
): string {
  return `user-guilds:${discordId}:${userId}`;
}

const storageKey = (userId: string) => `lootlog:user:${userId}:last-guild`;

const legacyStorageKey = (userId: string) =>
  `lootlog:user:${userId}:last-organization`;

export const rememberGuild = (userId: string, guildId: string) => {
  try {
    const key = storageKey(userId);

    if (localStorage.getItem(key) !== guildId) {
      localStorage.setItem(key, guildId);
      localStorage.removeItem(legacyStorageKey(userId));
    }
  } catch {}
};

export const getLastGuild = (userId: string): string | null => {
  try {
    const current = localStorage.getItem(storageKey(userId));
    const guildId = current ?? localStorage.getItem(legacyStorageKey(userId));

    if (!guildId || !/^\d+$/.test(guildId)) return null;

    if (current === null) rememberGuild(userId, guildId);

    return guildId;
  } catch {
    return null;
  }
};

export const rememberPersonalPanel = (userId: string) => {
  try {
    localStorage.removeItem(legacyStorageKey(userId));
    localStorage.removeItem(storageKey(userId));
  } catch {}
};

export const forgetLastGuild = (userId: string, guildId: string) => {
  if (getLastGuild(userId) === guildId) rememberPersonalPanel(userId);
};

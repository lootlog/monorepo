const REJECTION_TTL_MS = 60_000;

const MAX_REJECTIONS = 64;

type Rejection = {
  readonly scope: string;
  readonly rarities: readonly string[];
  readonly until: number;
};

let revisions = new Map<string, number>();

let rejections: Rejection[] = [];

export const resetLootRejections = (guildIds: readonly string[] = []) => {
  revisions = new Map(guildIds.map((id) => [id, 0]));
  rejections = [];
};

export const invalidateLootRejections = (guildId: string) => {
  const revision = revisions.get(guildId);

  if (revision !== undefined) revisions.set(guildId, revision + 1);
};

export const checkLootRejection = (
  guildIds: readonly string[],
  describeLoot: () => {
    accountId: string;
    characterId: string;
    npcTypes: readonly string[];
    rarities: readonly string[];
  },
) => {
  const session = revisions;
  const versions = guildIds.map((id) => session.get(id));

  if (versions.includes(undefined)) return { rejected: false } as const;

  const { accountId, characterId, npcTypes, rarities } = describeLoot();

  const key = JSON.stringify([
    accountId,
    characterId,
    npcTypes,
    guildIds,
    versions,
  ]);

  const now = Date.now();

  if (
    rejections.some(
      (entry) =>
        entry.until > now &&
        entry.scope === key &&
        rarities.every((rarity) => entry.rarities.includes(rarity)),
    )
  )
    return { rejected: true } as const;

  const remember = () => {
    if (
      session !== revisions ||
      guildIds.some((id, index) => session.get(id) !== versions[index])
    )
      return;

    rejections = [
      ...rejections
        .filter((entry) => entry.until > now)
        .slice(1 - MAX_REJECTIONS),
      { scope: key, rarities, until: now + REJECTION_TTL_MS },
    ];
  };

  return { rejected: false, remember } as const;
};

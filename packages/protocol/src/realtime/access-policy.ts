import { getNpcTypeRoutingTier } from "@lootlog/schema/npc-routing";
import { NpcTypeSchema } from "@lootlog/schema/npc-type";
import { Capability, CapabilitySchema } from "@lootlog/schema/permissions";
import { Schema, SchemaGetter } from "effect";

const LevelRange = Schema.Struct({ from: Schema.Int, to: Schema.Int });

const AREAS = [
  "timers",
  "chat",
  "notifications",
  "presence",
  "reservations",
  "loots",
  "events",
  "organization",
] as const;

const AccessPolicyArea = Schema.Literals(AREAS);

type AccessPolicyArea = typeof AccessPolicyArea.Type;

const isCapability = Schema.is(CapabilitySchema);

const KnownCapabilities = Schema.Array(Schema.String).pipe(
  Schema.decodeTo(Schema.Array(CapabilitySchema), {
    decode: SchemaGetter.transform((permissions) =>
      permissions.filter(isCapability),
    ),
    encode: SchemaGetter.transform((permissions) => permissions),
  }),
);

const CapabilityGrant = Schema.Struct({
  permission: CapabilitySchema,
  ranges: Schema.Array(LevelRange),
});

type CapabilityGrant = typeof CapabilityGrant.Type;

const KnownCapabilityGrants = Schema.Array(
  Schema.Struct({
    permission: Schema.String,
    ranges: Schema.Array(LevelRange),
  }),
).pipe(
  Schema.decodeTo(Schema.Array(CapabilityGrant), {
    decode: SchemaGetter.transform((grants) =>
      grants.filter((grant): grant is CapabilityGrant =>
        isCapability(grant.permission),
      ),
    ),
    encode: SchemaGetter.transform((grants) => grants),
  }),
);

export const OrganizationAccessPolicy = Schema.Struct({
  organizationId: Schema.NonEmptyString,
  owner: Schema.Boolean,
  permissions: KnownCapabilities,
  grants: KnownCapabilityGrants,
});

export type OrganizationAccessPolicy = typeof OrganizationAccessPolicy.Type;

export const AccessPolicySnapshot = Schema.Struct({
  version: Schema.NonEmptyString,
  organizations: Schema.Array(OrganizationAccessPolicy),
});

export type AccessPolicySnapshot = typeof AccessPolicySnapshot.Type;

export const isAccessPolicySnapshot = Schema.is(AccessPolicySnapshot);

export const AccessPolicyChange = Schema.Struct({
  organizationId: Schema.NonEmptyString,
  areas: Schema.Array(AccessPolicyArea),
  restricted: Schema.Boolean,
  expanded: Schema.Boolean,
});

export type AccessPolicyChange = typeof AccessPolicyChange.Type;

type Range = typeof LevelRange.Type;

type GuildPolicy = {
  readonly guild: { readonly id: string; readonly ownerId: string };
  readonly roles: readonly {
    readonly permissions: readonly Capability[];
    readonly lvlRangeFrom: number;
    readonly lvlRangeTo: number;
  }[];
};

const NPC_PERMISSIONS = {
  timers: [
    Capability.LOOTLOG_TIMERS_READ,
    Capability.LOOTLOG_TIMERS_HEROES_READ,
    Capability.LOOTLOG_TIMERS_TITANS_READ,
  ],
  chat: [
    Capability.LOOTLOG_CHAT_READ,
    Capability.LOOTLOG_CHAT_HEROES_READ,
    Capability.LOOTLOG_CHAT_TITANS_READ,
  ],
  notifications: [
    Capability.LOOTLOG_NOTIFICATIONS_READ,
    Capability.LOOTLOG_NOTIFICATIONS_HEROES_READ,
    Capability.LOOTLOG_NOTIFICATIONS_TITANS_READ,
  ],
  loots: [
    Capability.LOOTLOG_LOOTS_READ,
    Capability.LOOTLOG_LOOTS_HEROES_READ,
    Capability.LOOTLOG_LOOTS_TITANS_READ,
  ],
} as const;

const RANGE_PERMISSIONS = [
  ...Object.values(NPC_PERMISSIONS).flat(),
  Capability.LOOTLOG_HERO_SIGHTINGS_READ,
];

const LOOT_RANGE_PERMISSIONS = new Set<Capability>(NPC_PERMISSIONS.loots);

const ALL_PERMISSIONS = Object.values(Capability).sort();

const isNpcType = Schema.is(NpcTypeSchema);

const mergeRanges = (ranges: Range[]): Range[] => {
  const merged: Array<{ from: number; to: number }> = [];

  for (const range of ranges.sort((a, b) => a.from - b.from || a.to - b.to)) {
    if (range.from > range.to) continue;
    const last = merged[merged.length - 1];

    if (last && range.from <= last.to) last.to = Math.max(last.to, range.to);
    else merged.push({ ...range });
  }

  return merged;
};

export const createAccessPolicySnapshot = (
  guilds: readonly GuildPolicy[],
  discordId: string,
): AccessPolicySnapshot => {
  const organizations = guilds
    .map(({ guild, roles }): OrganizationAccessPolicy => {
      const owner = guild.ownerId === discordId;
      const explicit = new Set(roles.flatMap((role) => role.permissions));
      const administrator = owner || explicit.has(Capability.ADMIN);

      const permissions = administrator
        ? ALL_PERMISSIONS.filter(
            (permission) => owner || permission !== Capability.OWNER,
          )
        : [...explicit].sort();

      const grants = RANGE_PERMISSIONS.flatMap((permission) => {
        const bypass =
          owner || (administrator && !LOOT_RANGE_PERMISSIONS.has(permission));

        const ranges = bypass
          ? [{ from: 0, to: Number.MAX_SAFE_INTEGER }]
          : mergeRanges(
              roles
                .filter(
                  (role) =>
                    role.permissions.includes(permission) &&
                    (!LOOT_RANGE_PERMISSIONS.has(permission) ||
                      role.permissions.includes(Capability.LOOTLOG_LOOTS_READ)),
                )
                .map((role) => ({
                  from: role.lvlRangeFrom,
                  to: role.lvlRangeTo,
                })),
            );

        return ranges.length > 0 ? [{ permission, ranges }] : [];
      }).sort((a, b) => a.permission.localeCompare(b.permission));

      return { organizationId: guild.id, owner, permissions, grants };
    })
    .sort((a, b) => a.organizationId.localeCompare(b.organizationId));

  return { version: JSON.stringify(organizations), organizations };
};

const permissionArea = (permission: Capability): AccessPolicyArea => {
  if (
    permission.startsWith("LOOTLOG_TIMERS_") ||
    permission.startsWith("LOOTLOG_HERO_SIGHTINGS_")
  )
    return "timers";

  if (permission.startsWith("LOOTLOG_CHAT_")) return "chat";

  if (permission.startsWith("LOOTLOG_NOTIFICATIONS_")) return "notifications";

  if (permission.startsWith("LOOTLOG_LOOTS_")) return "loots";

  if (permission.startsWith("LOOTLOG_RESERVATIONS_")) return "reservations";

  if (permission.startsWith("LOOTLOG_EVENTS_")) return "events";

  if (
    permission === Capability.LOOTLOG_ONLINE_PLAYERS_READ ||
    permission === Capability.LOOTLOG_PRESENCE_LOCATION_READ
  )
    return "presence";

  return "organization";
};

const includesArea = (
  target: OrganizationAccessPolicy,
  source: OrganizationAccessPolicy,
  area: AccessPolicyArea,
): boolean =>
  source.permissions
    .filter((permission) => permissionArea(permission) === area)
    .every((permission) => target.permissions.includes(permission)) &&
  source.grants
    .filter(({ permission }) => permissionArea(permission) === area)
    .every(({ permission, ranges }) => {
      const targetRanges =
        target.grants.find((grant) => grant.permission === permission)
          ?.ranges ?? [];

      return ranges.every((range) =>
        targetRanges.some(
          (candidate) =>
            candidate.from <= range.from && candidate.to >= range.to,
        ),
      );
    });

export const diffAccessPolicies = (
  previous: AccessPolicySnapshot,
  next: AccessPolicySnapshot,
): AccessPolicyChange[] => {
  if (previous.version === next.version) return [];

  const before = new Map(
    previous.organizations.map((organization) => [
      organization.organizationId,
      organization,
    ]),
  );

  const after = new Map(
    next.organizations.map((organization) => [
      organization.organizationId,
      organization,
    ]),
  );

  const changes: AccessPolicyChange[] = [];

  for (const organizationId of new Set([...before.keys(), ...after.keys()])) {
    const oldPolicy = before.get(organizationId);
    const newPolicy = after.get(organizationId);

    if (!oldPolicy || !newPolicy) {
      changes.push({
        organizationId,
        areas: [...AREAS],
        restricted: !newPolicy,
        expanded: !oldPolicy,
      });
      continue;
    }

    for (const area of AREAS) {
      const restricted = !includesArea(newPolicy, oldPolicy, area);
      const expanded = !includesArea(oldPolicy, newPolicy, area);

      if (restricted || expanded)
        changes.push({ organizationId, areas: [area], restricted, expanded });
    }
  }

  return changes;
};

const grantCoversLevel = (
  organization: OrganizationAccessPolicy,
  permission: Capability,
  lvl: number,
): boolean =>
  organization.grants
    .find((grant) => grant.permission === permission)
    ?.ranges.some(({ from, to }) => from <= lvl && to >= lvl) ?? false;

export const canReadPolicyNpc = (
  organization: OrganizationAccessPolicy,
  area: "timers" | "chat" | "notifications",
  npc: { readonly type: string; readonly lvl: number } | null,
): boolean => {
  if (area === "timers" && npc === null) return false;

  if (npc && (!Number.isFinite(npc.lvl) || npc.lvl < 0 || !isNpcType(npc.type)))
    return false;

  if (organization.owner || organization.permissions.includes(Capability.ADMIN))
    return true;
  const [base, heroes, titans] = NPC_PERMISSIONS[area];

  if (!organization.permissions.includes(base)) return false;

  if (npc === null) return true;

  if (!isNpcType(npc.type)) return false;
  const permission = { base, heroes, titans }[getNpcTypeRoutingTier(npc.type)];

  return grantCoversLevel(organization, permission, npc.lvl);
};

export const canReadPolicyHeroSighting = (
  organization: OrganizationAccessPolicy,
  heroLvl: number,
): boolean =>
  Number.isFinite(heroLvl) &&
  heroLvl >= 0 &&
  (organization.owner ||
    organization.permissions.includes(Capability.ADMIN) ||
    grantCoversLevel(
      organization,
      Capability.LOOTLOG_HERO_SIGHTINGS_READ,
      heroLvl,
    ));

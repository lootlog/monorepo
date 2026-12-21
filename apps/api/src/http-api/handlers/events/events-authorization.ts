import { canViewEventHero } from "@lootlog/domain/event-hero-visibility";
import type { ForwardAuthIdentity } from "#src/runtime/auth/forward-auth-identity";
import type { ReauthenticationRequired } from "@lootlog/protocol/http/errors";
import type {
  guildTable,
  memberTable,
  roleTable,
} from "#src/database/drizzle/organization.schema";
import {
  getEffectiveCapabilities,
  AccessRequirement,
  type AccessPolicy,
} from "@lootlog/domain/access-policy";
import {
  Capability,
  type Capability as PermissionValue,
} from "@lootlog/schema/permissions";
import { Context, Schema, type Effect } from "effect";
import { TaggedError as TaggedErrorClass } from "effect/Schema";

type Guild = typeof guildTable.$inferSelect;

type Member = typeof memberTable.$inferSelect;

type Role = typeof roleTable.$inferSelect;

export interface AuthorizedEventCaller {
  readonly discordId: string;
  readonly userId: string;
  readonly guild: Guild;
  readonly member: Member;
  readonly accessPolicy: AccessPolicy;
  readonly roles: ReadonlyArray<Role>;
}

export class EventsAccessDenied extends TaggedErrorClass<
  EventsAccessDenied,
  { readonly brand: unique symbol }
>()("EventsAccessDenied", {
  status: Schema.Literals([401, 403]),
  code: Schema.String,
}) {}

export class EventsNotFound extends TaggedErrorClass<
  EventsNotFound,
  { readonly brand: unique symbol }
>()("EventsNotFound", { status: Schema.Literal(404), code: Schema.String }) {}

export interface EventAuthorizationRequirement {
  readonly guildId: string;
  readonly capabilities: ReadonlyArray<PermissionValue>;
  readonly mode: "all" | "any";
}

export class EventsAuthorization extends Context.Service<
  EventsAuthorization,
  {
    readonly requireGuild: (
      requirement: EventAuthorizationRequirement,
    ) => Effect.Effect<
      AuthorizedEventCaller,
      EventsAccessDenied | EventsNotFound | ReauthenticationRequired,
      ForwardAuthIdentity
    >;
  }
>()("@lootlog/api/http-api/events/authorization") {}

const read = {
  capabilities: AccessRequirement.READ_EVENTS,
  mode: "any",
} as const;

const write = {
  capabilities: [Capability.LOOTLOG_EVENTS_WRITE],
  mode: "all",
} as const;

const manage = {
  capabilities: AccessRequirement.MANAGE_EVENTS,
  mode: "any",
} as const;

const assignments = {
  capabilities: AccessRequirement.MANAGE_EVENT_ASSIGNMENTS,
  mode: "any",
} as const;

const windows = {
  capabilities: AccessRequirement.MANAGE_EVENT_WINDOWS,
  mode: "any",
} as const;

const settle = {
  capabilities: AccessRequirement.SETTLE_EVENT_WINDOWS,
  mode: "any",
} as const;

const points = {
  capabilities: AccessRequirement.MANAGE_EVENT_POINTS,
  mode: "any",
} as const;

const scoring = {
  capabilities: AccessRequirement.MANAGE_EVENT_SCORING,
  mode: "any",
} as const;

const remove = {
  capabilities: AccessRequirement.DELETE_EVENTS,
  mode: "any",
} as const;

const scoringFields = new Set([
  "scoringMode",
  "scoringRules",
  "basePointsPerKill",
  "rulebookMarkdown",
  "firstSpawnPoints",
  "applyScoringToWindowId",
  "applyScoringToWindowIds",
  "pointsMultiplier",
  "firstSpawnEligibility",
]);

export const isScoringField = (key: string) => scoringFields.has(key);

export function canConfigureTargets(
  caller: AuthorizedEventCaller,
  targets: readonly { npcLvl?: number | null }[],
) {
  const capabilities = getEffectiveCapabilities(caller.accessPolicy);
  const canScore = caller.accessPolicy.allowsAny(scoring.capabilities);

  return targets.every(
    (target) =>
      canViewEventHero(
        { npcLvl: target.npcLvl ?? null },
        caller.roles,
        capabilities,
      ) &&
      (canScore || !Object.keys(target).some(isScoringField)),
  );
}

export const eventRequirements = {
  read,
  write,
  manage,
  assignments,
  windows,
  settle,
  points,
  scoring,
  remove,
};

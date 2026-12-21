import type { Effect } from "effect";
import type {
  BasicPresence,
  PresenceWithLocation,
  PresenceConfidence,
  PresencePlatform,
  PresenceCharacter,
  SubscriptionScope,
} from "@lootlog/protocol/realtime";
import type { NpcPresenceNpc } from "@lootlog/schema/npc-presence";
import type { ApiKeyAccess } from "@lootlog/schema/api-key-access";
import type { UserGuildData } from "#src/guilds/guild";

export interface AuthenticatedIdentity {
  readonly discordId: string;
  readonly userId: string;
  apiKeyAccess?: ApiKeyAccess;
  apiKeyLeaseExpiresAt?: number;
}

export interface AirTagScope {
  readonly guildId: string;
  readonly world: string;
  readonly mapId: number;
  readonly subscription: SubscriptionScope;
}

export interface NpcPresenceState {
  readonly world: string;
  readonly characterId: string;
  readonly organizationIds: readonly string[];
  readonly npcs: ReadonlyMap<number, NpcPresenceNpc>;
  readonly map: string | undefined;
}

export interface SessionData extends AuthenticatedIdentity {
  readonly connectionId: string;
  readonly platform: typeof PresencePlatform.Type;
  readonly userAgent?: string;
  joined: boolean;
  closing?: boolean;
  guilds: UserGuildData[];
  subscriptions: Map<string, SubscriptionScope>;
  airTagScopes: AirTagScope[];
  airTagBatchesSentAt?: number[];
  airTagReported?: boolean;
  npcPresence?: NpcPresenceState;
  patrolRequestsSentAt?: number[];
  patrolLeases?: Map<string, { until: number; release: Effect.Effect<void> }>;
  activityOrganizationIds?: string[];
  character?: typeof PresenceCharacter.Type;
  characterAuras?: boolean;
  killStats?: boolean;
  bingo?: boolean;
  features?: readonly string[];
  confidence: typeof PresenceConfidence.Type;
  presence?: BasicPresence & {
    readonly location?: PresenceWithLocation["location"];
  };
}

export type GatewaySocket = Pick<
  Bun.ServerWebSocket<SessionData>,
  "data" | "send" | "close" | "getBufferedAmount"
>;

export const hasValidApiKeyLease = (
  session: AuthenticatedIdentity,
  now?: number,
): boolean => {
  if (session.apiKeyAccess === undefined) return true;
  const checkedAt = now ?? Date.now();

  return (
    session.apiKeyLeaseExpiresAt !== undefined &&
    session.apiKeyLeaseExpiresAt > checkedAt &&
    (session.apiKeyAccess.expiresAt === null ||
      Date.parse(session.apiKeyAccess.expiresAt) > checkedAt)
  );
};

import {
  diffAccessPolicies,
  type AccessPolicyChange,
  type AccessPolicySnapshot,
} from "@lootlog/protocol/realtime/access-policy";
import {
  RealtimeEventListeners,
  unwrapOrganizationEvent,
} from "@lootlog/client/realtime/event-listeners";
import {
  BINGO_FEATURE,
  EVENT_PATROL_FEATURE,
  type PatrolRequest,
  HERO_SIGHTING_CAPABILITIES_FEATURE,
  LOOT_DRAW_CAPABILITY_FEATURE,
  KILL_STATS_FEATURE,
  type ServerEventPayload,
} from "@lootlog/protocol/realtime";
import { GATEWAY_SOCKET_PATH, GATEWAY_URL } from "@/config/gateway";
import {
  isOrganizationAccessDenied,
  RealtimeClient,
  type BasicPresence,
  type PresenceWithLocation,
  type ServerEvent,
} from "@lootlog/client/realtime";
import type { GamePresenceUpdatePayload } from "@/lib/game-presence";
import type { MemberWebPresenceUpdatePayload } from "@/lib/web-presence";

const toPlayerPresence = (
  presence: BasicPresence | PresenceWithLocation,
): PlayerPresence | undefined => {
  if (!presence.character) return undefined;
  const location = "location" in presence ? presence.location : undefined;

  return {
    ...presence.character,
    userId: presence.userId,
    margonemAccountVerified: presence.confidence === "verified",
    dropDestroyLevel: location?.dropDestroyLevel,
    mapId: location?.mapId,
    x: location?.x,
    y: location?.y,
    mapName: location?.map,
    isAfk: presence.isAfk,
    updatedAt: presence.lastSeen,
    sessionId: presence.sessionId,
  };
};

export interface PlayerPresence {
  userId?: string;
  world: string;
  name: string;
  characterId: string;
  accountId: string;
  icon: string;
  lvl: number;
  prof: string;
  margonemAccountVerified?: boolean;
  dropDestroyLevel?: number;
  mapId?: number;
  x?: number;
  y?: number;
  mapName?: string;
  isAfk: boolean;
  updatedAt: number;
  sessionId: string;
}

type ForbiddenPresence = {
  status: "forbidden";
  code: "ONLINE_PLAYERS_ACCESS_DENIED";
};

export type OrganizationPresenceResponse =
  | {
      status: "success";
      players: Record<string, PlayerPresence[]>;
      sessions: Record<string, { sessionId: string }[]>;
    }
  | ForbiddenPresence
  | { status: "unavailable" };

const groupPresence = <TValue>(
  presences: ReadonlyArray<BasicPresence | PresenceWithLocation>,
  platform: "game" | "web-app",
  toValue: (
    presence: BasicPresence | PresenceWithLocation,
  ) => TValue | undefined,
) => {
  const grouped: Record<string, TValue[]> = {};

  for (const presence of presences) {
    if (presence.platform !== platform) continue;
    const value = toValue(presence);

    if (!value) continue;
    (grouped[presence.discordId ?? presence.userId] ??= []).push(value);
  }

  return grouped;
};

type ConsumedEventType =
  | "session.joined"
  | "permissions.updated"
  | "presence.delta";

export type GatewayJoin = {
  readonly guildIds: readonly string[];
  readonly accessPolicyChanges: readonly AccessPolicyChange[];
  readonly recover: boolean;
};

export type GatewayAccessUpdate = {
  readonly organizationIds: readonly string[];
  readonly accessPolicyChanges?: readonly AccessPolicyChange[];
};

export type GatewayClientEvents = {
  readonly [
    Type in Exclude<ServerEvent["type"], ConsumedEventType>
  ]: ServerEventPayload<Type>;
} & {
  readonly connect: undefined;
  readonly disconnect: undefined;
  readonly join: GatewayJoin;
  readonly "access.updated": GatewayAccessUpdate;
  readonly "game-presence.changed": GamePresenceUpdatePayload;
  readonly "web-presence.changed": MemberWebPresenceUpdatePayload;
};

export type GatewayClientEvent = keyof GatewayClientEvents;

type GatewayClientListener<Event extends GatewayClientEvent> = (
  payload: GatewayClientEvents[Event],
) => void;

const FRESH_JOIN_WINDOW_MS = 2_000;

export class GatewayClient {
  private readonly realtime = new RealtimeClient({
    url: GATEWAY_URL,
    path: GATEWAY_SOCKET_PATH || "/ws",
  });
  private readonly listeners =
    new RealtimeEventListeners<GatewayClientEvents>();
  private wasConnected = false;
  private accessPolicy: AccessPolicySnapshot | undefined;
  private hasJoined = false;
  private firstConnectAt: number | undefined;

  constructor() {
    this.realtime.setReconnectHandler(async () => {});
    this.realtime.subscribe((event) => this.handleServerEvent(event));
    this.realtime.subscribeState((state) => {
      const connected =
        state === "connected" || state === "joining" || state === "ready";

      if (connected === this.wasConnected) return;
      this.wasConnected = connected;
      this.listeners.emit(connected ? "connect" : "disconnect", undefined);
    });
  }

  get connected(): boolean {
    return this.wasConnected;
  }

  connect(): void {
    this.firstConnectAt ??= Date.now();
    this.realtime.connect();
  }

  disconnect(): void {
    this.realtime.disconnect();
  }

  on<Event extends GatewayClientEvent>(
    event: Event,
    listener: GatewayClientListener<Event>,
  ): this {
    this.listeners.add(event, listener);

    return this;
  }

  off<Event extends GatewayClientEvent>(
    event: Event,
    listener: GatewayClientListener<Event>,
  ): this {
    this.listeners.delete(event, listener);

    return this;
  }

  removeAllListeners(): void {
    this.listeners.clear();
  }

  join(): void {
    void this.realtime
      .join({
        features: [
          KILL_STATS_FEATURE,
          HERO_SIGHTING_CAPABILITIES_FEATURE,
          LOOT_DRAW_CAPABILITY_FEATURE,
          BINGO_FEATURE,
          EVENT_PATROL_FEATURE,
        ],
      })
      .catch(() => undefined);
  }

  patrolSnapshot(input: Omit<typeof PatrolRequest.Type, "action" | "points">) {
    return this.realtime.request("event.patrol", {
      ...input,
      action: "snapshot",
      points: [],
    });
  }
  async fetchPresence(guildId: string): Promise<OrganizationPresenceResponse> {
    try {
      const { presences } = await this.realtime.request("presence.fetch", {
        organizationId: guildId,
        delivery: "response",
      });

      return {
        status: "success",
        players: groupPresence(presences, "game", toPlayerPresence),
        sessions: groupPresence(presences, "web-app", (presence) => ({
          sessionId: presence.sessionId,
        })),
      };
    } catch (error) {
      if (isOrganizationAccessDenied(error))
        return { status: "forbidden", code: "ONLINE_PLAYERS_ACCESS_DENIED" };

      return { status: "unavailable" };
    }
  }

  private updateAccessPolicy(next: AccessPolicySnapshot) {
    const previous = this.accessPolicy;
    this.accessPolicy = next;

    return previous && diffAccessPolicies(previous, next);
  }

  private handleServerEvent(event: ServerEvent): void {
    if (event.type === "session.joined") {
      const recover =
        this.hasJoined ||
        this.firstConnectAt === undefined ||
        Date.now() - this.firstConnectAt > FRESH_JOIN_WINDOW_MS;

      const accessPolicyChanges =
        this.updateAccessPolicy(event.data.accessPolicy) ?? [];

      this.hasJoined = true;

      if (event.data.organizationIds.length > 0) {
        void this.realtime
          .request("presence.publish", {
            organizationIds: [...event.data.organizationIds],
            isAfk: false,
          })
          .catch(() => undefined);
      }

      this.listeners.emit("join", {
        guildIds: [...event.data.organizationIds],
        accessPolicyChanges,
        recover,
      } satisfies GatewayJoin);

      return;
    }

    if (event.type === "permissions.updated") {
      const accessPolicyChanges = this.updateAccessPolicy(
        event.data.accessPolicy,
      );

      if (event.data.organizationIds.length > 0) {
        void this.realtime
          .request("presence.publish", {
            organizationIds: [...event.data.organizationIds],
            isAfk: false,
          })
          .catch(() => undefined);
      }

      this.listeners.emit("access.updated", {
        organizationIds: [...event.data.organizationIds],
        accessPolicyChanges,
      } satisfies GatewayAccessUpdate);

      return;
    }

    if (event.type === "presence.delta") {
      for (const change of event.data.changes) {
        if (change.action === "upsert") {
          this.dispatchPresence(event.data.organizationId, change.presence);
        } else {
          this.dispatchPresenceRemoval(
            event.data.organizationId,
            change.discordId ?? change.userId,
            change.sessionId,
          );
        }
      }

      return;
    }

    this.listeners.emit(event.type, unwrapOrganizationEvent(event));
  }

  private dispatchPresence(
    guildId: string,
    presence: BasicPresence | PresenceWithLocation,
  ): void {
    const base = {
      guildId,
      discordId: presence.discordId ?? presence.userId,
      sessionId: presence.sessionId,
      status: presence.status,
    };

    if (presence.platform === "web-app") {
      this.listeners.emit(
        "web-presence.changed",
        base satisfies MemberWebPresenceUpdatePayload,
      );

      return;
    }

    this.listeners.emit("game-presence.changed", {
      ...base,
      player: toPlayerPresence(presence),
    } satisfies GamePresenceUpdatePayload);
  }

  private dispatchPresenceRemoval(
    guildId: string,
    discordId: string,
    sessionId: string,
  ): void {
    const payload = {
      guildId,
      discordId,
      sessionId,
      status: "offline",
    } as const;

    this.listeners.emit("web-presence.changed", payload);
    this.listeners.emit("game-presence.changed", payload);
  }
}

export const socket = new GatewayClient();

import { canReadTimer } from "@lootlog/client/timers";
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
  BATTLE_RESULTS_FEATURE,
  BINGO_FEATURE,
  HERO_RUNS_FEATURE,
  HERO_SIGHTING_CAPABILITIES_FEATURE,
  LOOT_DRAW_CAPABILITY_FEATURE,
  KILL_STATS_FEATURE,
  type ServerEventPayload,
} from "@lootlog/protocol/realtime";
import { toPlayerPresence } from "@/lib/game-presence";
import { GATEWAY_SOCKET_PATH, GATEWAY_URL } from "@/config/gateway";
import {
  isOrganizationAccessDenied,
  RealtimeClient,
  type BasicPresence,
  type PresenceWithLocation,
  type ServerEvent,
} from "@lootlog/client/realtime";

export type PresenceDelta = ServerEventPayload<"presence.delta">;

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

export type OrganizationPresenceResponse =
  | {
      status: "success";
      players: Record<string, PlayerPresence[]>;
      sessions: Record<string, { sessionId: string }[]>;
    }
  | { status: "forbidden" }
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

type ConsumedEventType = "session.joined" | "permissions.updated";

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

  canReadTimer(
    timer: Pick<ServerEventPayload<"timer.created">, "guildId" | "npc">,
  ): boolean {
    return canReadTimer(this.accessPolicy, timer);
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

  join(): void {
    void this.realtime
      .join({
        features: [
          BATTLE_RESULTS_FEATURE,
          KILL_STATS_FEATURE,
          HERO_SIGHTING_CAPABILITIES_FEATURE,
          LOOT_DRAW_CAPABILITY_FEATURE,
          BINGO_FEATURE,
          HERO_RUNS_FEATURE,
        ],
      })
      .catch(() => undefined);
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
      if (isOrganizationAccessDenied(error)) return { status: "forbidden" };

      return { status: "unavailable" };
    }
  }

  private publishPresence(organizationIds: readonly string[]): void {
    if (organizationIds.length === 0) return;

    void this.realtime
      .request("presence.publish", {
        organizationIds: [...organizationIds],
        isAfk: false,
      })
      .catch(() => undefined);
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

      this.publishPresence(event.data.organizationIds);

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

      this.publishPresence(event.data.organizationIds);

      this.listeners.emit("access.updated", {
        organizationIds: [...event.data.organizationIds],
        accessPolicyChanges,
      } satisfies GatewayAccessUpdate);

      return;
    }

    this.listeners.emit(event.type, unwrapOrganizationEvent(event));
  }
}

export const socket = new GatewayClient();

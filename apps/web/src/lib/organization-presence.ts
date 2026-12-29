import type { AccessPolicyChange } from "@lootlog/protocol/realtime/access-policy";
import type {
  GatewayClient,
  PlayerPresence,
  PresenceDelta,
} from "@/lib/gateway-client";
import {
  applyGamePresenceUpdates,
  mapMemberGamePresenceByDiscordId,
} from "@/lib/game-presence";
import {
  applyMemberWebPresenceUpdates,
  mapMemberWebPresenceByDiscordId,
  type MemberWebPresenceByDiscordId,
} from "@/lib/web-presence";

type AvailablePresence = {
  status: "ready" | "stale";
  game: Map<string, PlayerPresence[]>;
  web: MemberWebPresenceByDiscordId;
  accessState: "allowed";
};

type PresenceSnapshot =
  | AvailablePresence
  | {
      status: "loading" | "unavailable";
      game: undefined;
      web: undefined;
      accessState: "allowed";
    }
  | {
      status: "forbidden";
      game: undefined;
      web: undefined;
      accessState: "forbidden";
    };

const applyPresenceChanges = (
  snapshot: AvailablePresence,
  changes: PresenceDelta["changes"],
): AvailablePresence => {
  const game = applyGamePresenceUpdates(snapshot.game, changes);
  const web = applyMemberWebPresenceUpdates(snapshot.web, changes);

  return game === snapshot.game && web === snapshot.web
    ? snapshot
    : { ...snapshot, game, web };
};

const emptySnapshot = {
  status: "loading",
  game: undefined,
  web: undefined,
  accessState: "allowed",
} satisfies PresenceSnapshot;

const stores = new WeakMap<GatewayClient, Map<string, OrganizationPresence>>();

export class OrganizationPresence {
  private snapshot: PresenceSnapshot = emptySnapshot;
  private readonly listeners = new Set<() => void>();
  private requestId = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private subscribed = false;
  private pendingUpdates: PresenceDelta["changes"][number][] | undefined;

  private constructor(
    private readonly socket: GatewayClient,
    private readonly guildId: string,
  ) {}

  static for(socket: GatewayClient, guildId: string): OrganizationPresence {
    let organizations = stores.get(socket);

    if (!organizations) {
      organizations = new Map();
      stores.set(socket, organizations);
    }

    let presence = organizations.get(guildId);

    if (!presence) {
      presence = new OrganizationPresence(socket, guildId);
      organizations.set(guildId, presence);
    }

    return presence;
  }

  getSnapshot = (): PresenceSnapshot => this.snapshot;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);

    if (!this.subscribed) {
      this.subscribed = true;
      this.socket.on("presence.delta", this.handleDelta);
      this.socket.on("access.updated", this.handlePermissions);
      this.socket.on("join", this.handlePermissions);
      this.socket.on("disconnect", this.handleDisconnect);
      this.refetch();
    }

    return () => {
      this.listeners.delete(listener);

      queueMicrotask(() => {
        if (this.listeners.size > 0) return;
        this.subscribed = false;
        this.requestId += 1;
        this.cancelRetry();
        this.snapshot = emptySnapshot;
        this.pendingUpdates = undefined;
        this.socket.off("presence.delta", this.handleDelta);
        this.socket.off("access.updated", this.handlePermissions);
        this.socket.off("join", this.handlePermissions);
        this.socket.off("disconnect", this.handleDisconnect);
      });
    };
  };

  refetch = () => {
    if (this.listeners.size === 0) return;
    this.cancelRetry();
    const requestId = ++this.requestId;
    this.pendingUpdates = [];

    void this.socket.fetchPresence(this.guildId).then((response) => {
      if (requestId !== this.requestId) return;

      if (response.status === "unavailable") {
        this.pendingUpdates = undefined;
        this.markUnavailable();
        this.retryTimer = setTimeout(this.refetch, 5_000);

        return;
      }

      let snapshot: PresenceSnapshot =
        response.status === "success"
          ? {
              game: mapMemberGamePresenceByDiscordId(response.players),
              web: mapMemberWebPresenceByDiscordId(response.sessions),
              accessState: "allowed",
              status: "ready",
            }
          : { ...emptySnapshot, accessState: "forbidden", status: "forbidden" };

      if (snapshot.status === "ready" && this.pendingUpdates?.length) {
        snapshot = applyPresenceChanges(snapshot, this.pendingUpdates);
      }

      this.pendingUpdates = undefined;
      this.update(snapshot);
    });
  };

  private update(snapshot: PresenceSnapshot) {
    this.snapshot = snapshot;
    this.listeners.forEach((listener) => listener());
  }

  private cancelRetry() {
    clearTimeout(this.retryTimer);
    this.retryTimer = undefined;
  }

  private markUnavailable() {
    if (this.snapshot.accessState === "forbidden") return;

    if (this.snapshot.status === "ready" || this.snapshot.status === "stale") {
      this.update({ ...this.snapshot, status: "stale" });
    } else {
      this.update({ ...emptySnapshot, status: "unavailable" });
    }
  }

  private handleDisconnect = () => {
    this.requestId += 1;
    this.pendingUpdates = undefined;
    this.cancelRetry();
    this.markUnavailable();
  };

  private handlePermissions = (payload: {
    accessPolicyChanges?: readonly AccessPolicyChange[];
  }) => {
    const changes = payload.accessPolicyChanges;

    if (
      changes === undefined ||
      changes.some(
        (change) =>
          change.organizationId === this.guildId &&
          change.restricted &&
          change.areas.includes("presence"),
      )
    ) {
      this.update({ ...emptySnapshot, status: "unavailable" });
    }

    this.refetch();
  };

  private handleDelta = ({ organizationId, changes }: PresenceDelta) => {
    if (organizationId !== this.guildId) return;
    this.pendingUpdates?.push(...changes);

    if (this.snapshot.status !== "ready" && this.snapshot.status !== "stale")
      return;
    const next = applyPresenceChanges(this.snapshot, changes);

    if (next !== this.snapshot) this.update(next);
  };
}

const disconnectedSnapshot: PresenceSnapshot = {
  ...emptySnapshot,
  status: "unavailable",
};

export const unavailablePresence = {
  getSnapshot: () => disconnectedSnapshot,
  subscribe: () => () => {},
  refetch: undefined,
};

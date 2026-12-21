import {
  coverageScope,
  publishedCharacter,
  keepsPatrolPosition,
} from "./presence-character.js";
import { makeInFlight } from "@lootlog/instrumentation/in-flight";
import { releasePatrolLeases } from "./event-patrol.js";
import type { GameCharacterOffline } from "@lootlog/protocol/rabbit/events";
import { RabbitRoutingKey } from "@lootlog/protocol/rabbit/topology";
import {
  PRESENCE_EXPIRY_MS,
  type PresenceSnapshot,
  type PublishedPresence,
} from "@lootlog/protocol/realtime";
import { RabbitMessaging, eventMessage } from "@lootlog/messaging";
import { Context, Effect, Layer, Schedule } from "effect";
import { GatewayRedis } from "#src/platform/redis-store";
import {
  type CoveragePublisher,
  Coverage,
} from "#src/rabbit/coverage-publisher";
import {
  type OnlineHistory,
  OnlineHistories,
} from "#src/realtime/online-history";
import { PresenceDeltas } from "#src/realtime/presence-deltas";
import {
  EXPIRY_DUE_INDEX,
  PresenceExpiry,
} from "#src/realtime/presence-expiry";
import { PresenceOfflineOutbox } from "#src/realtime/presence-offline";
import {
  type Basic,
  type Precise,
  type PresenceRedis,
  indexKey,
  metadataKey,
  presenceKey,
  readOrganization,
  withoutLocation,
} from "#src/realtime/presence-records";
import { PresenceSnapshots } from "#src/realtime/presence-snapshots";
import {
  PresenceNotPublished,
  PresenceSessionMismatch,
  RealtimeStoreError,
  storeCall,
} from "#src/realtime/realtime-errors";
import { type RealtimeHub, Hub } from "#src/realtime/realtime-hub";
import type { GatewaySocket, SessionData } from "#src/realtime/session";
import {
  canReadPreciseLocation,
  type PermissionViewer,
} from "#src/realtime/subscription-policy";

type PresenceFailure =
  | PresenceNotPublished
  | PresenceSessionMismatch
  | RealtimeStoreError;

const asPresenceFailure = (
  operation: string,
  cause: unknown,
): PresenceFailure =>
  cause instanceof PresenceNotPublished ||
  cause instanceof PresenceSessionMismatch ||
  cause instanceof RealtimeStoreError
    ? cause
    : new RealtimeStoreError({ operation, cause });

const DELTA_FLUSH_INTERVAL_MS = 250;

const REDIS_TTL_SECONDS = Math.ceil(PRESENCE_EXPIRY_MS / 1_000);

const REFRESH_PRESENCE = `
-- presence:refresh
for key = 2, #KEYS, 3 do
  local arg = 5 + ((key - 2) / 3) * 2
  redis.call('SET', KEYS[key], ARGV[1], 'EX', ARGV[2])
  redis.call('SET', KEYS[key + 1], ARGV[3])
  if redis.call('SISMEMBER', KEYS[key + 2], ARGV[arg]) == 0 then
    redis.call('SADD', KEYS[key + 2], ARGV[arg])
  end
  redis.call('ZADD', KEYS[1], ARGV[4], ARGV[arg + 1])
end
return 1
`;

const REMOVE_PRESENCE = `
-- presence:remove
for key = 2, #KEYS, 3 do
  local arg = 1 + ((key - 2) / 3) * 2
  redis.call('DEL', KEYS[key], KEYS[key + 1])
  redis.call('SREM', KEYS[key + 2], ARGV[arg])
  redis.call('ZREM', KEYS[1], ARGV[arg + 1])
end
return 1
`;

export class PresenceStore {
  private readonly coverageReads = makeInFlight<
    Array<Basic | Precise>,
    unknown
  >();

  private readonly snapshots: PresenceSnapshots;

  private readonly deltas: PresenceDeltas;

  private readonly offline: PresenceOfflineOutbox;

  private readonly expiry: PresenceExpiry;

  constructor(
    private readonly redis: PresenceRedis,
    private readonly hub: Pick<RealtimeHub, "setPresence" | "publishPresence">,
    private readonly now: () => number = Date.now,
    private readonly coverage?: Pick<CoveragePublisher, "publish">,
    private readonly onlineHistory?: Pick<OnlineHistory, "observe">,
    publishOffline?: (
      event: GameCharacterOffline,
    ) => Effect.Effect<void, unknown>,
  ) {
    this.snapshots = new PresenceSnapshots(redis, now);
    this.deltas = new PresenceDeltas(redis, hub);
    this.offline = new PresenceOfflineOutbox(redis, now, publishOffline);
    this.expiry = new PresenceExpiry(
      redis,
      now,
      this.offline,
      (id, change) => this.deltas.queue(id, change),
      (id, presence) =>
        this.leaveCoverage(id, presence, presence.lastSeen, true),
    );
  }

  publish(
    socket: GatewaySocket,
    data: typeof PublishedPresence.Type,
  ): Effect.Effect<Basic | Precise | undefined, PresenceFailure> {
    return Effect.gen({ self: this }, function* () {
      const allowedOrganizationIds = new Set(
        socket.data.guilds.map(({ guild }) => guild.id),
      );

      const selectedOrganizationIds = [
        ...new Set(
          data.organizationIds.filter((id) => allowedOrganizationIds.has(id)),
        ),
      ];

      const previousPresence = socket.data.presence;

      if (selectedOrganizationIds.length === 0) {
        this.hub.setPresence(socket, undefined);
      }

      yield* this.removeFromUnselectedOrganizations(
        socket,
        selectedOrganizationIds,
        previousPresence,
      );

      if (selectedOrganizationIds.length === 0) {
        return undefined;
      }

      const basic: Basic = {
        userId: socket.data.userId,
        discordId: socket.data.discordId,
        sessionId: socket.data.connectionId,
        organizationIds: selectedOrganizationIds,
        platform: socket.data.platform,
        status: "online",
        confidence: socket.data.confidence,
        isAfk: data.isAfk ?? false,
        lastSeen: this.now(),
        character: publishedCharacter(socket.data, data),
      };

      const presence = data.location
        ? { ...basic, location: data.location }
        : basic;

      this.hub.setPresence(socket, presence);

      if (
        socket.data.patrolLeases?.size &&
        !keepsPatrolPosition(previousPresence, presence)
      )
        yield* releasePatrolLeases(socket.data);

      if (
        previousPresence?.character &&
        (previousPresence.character.characterId !==
          presence.character?.characterId ||
          previousPresence.character.world !== presence.character?.world)
      ) {
        yield* this.offline.schedule(previousPresence);
      }

      yield* this.refresh(
        selectedOrganizationIds,
        presence,
        socket.data.discordId,
        true,
      );

      yield* Effect.all(
        [
          Effect.forEach(
            selectedOrganizationIds,
            (organizationId) =>
              this.publishCoverageChange(
                socket.data.discordId,
                organizationId,
                previousPresence?.organizationIds.includes(organizationId)
                  ? previousPresence
                  : undefined,
                presence,
              ),
            { concurrency: "unbounded", discard: true },
          ),
          this.offline.cancel(presence),
          this.onlineHistory?.observe(socket.data, presence.lastSeen) ??
            Effect.void,
        ],
        { concurrency: "unbounded", discard: true },
      );

      return presence;
    }).pipe(
      Effect.mapError((cause) => asPresenceFailure("presence.publish", cause)),
    );
  }

  heartbeat(
    socket: GatewaySocket,
    sessionId: string,
  ): Effect.Effect<number, PresenceFailure> {
    return Effect.gen({ self: this }, function* () {
      if (sessionId !== socket.data.connectionId || !socket.data.presence) {
        return yield* new PresenceSessionMismatch();
      }

      yield* this.reconcileAccess(socket);

      if (!socket.data.presence) {
        return yield* new PresenceNotPublished();
      }

      const presence = { ...socket.data.presence, lastSeen: this.now() };
      this.hub.setPresence(socket, presence);

      yield* Effect.all(
        [
          this.refresh(
            presence.organizationIds,
            presence,
            socket.data.discordId,
          ),
          this.onlineHistory?.observe(socket.data, presence.lastSeen) ??
            Effect.void,
        ],
        { concurrency: "unbounded", discard: true },
      );

      return presence.lastSeen;
    }).pipe(
      Effect.mapError((cause) =>
        asPresenceFailure("presence.heartbeat", cause),
      ),
    );
  }

  disconnect(session: SessionData): Effect.Effect<void, unknown> {
    return Effect.gen({ self: this }, function* () {
      yield* (
        this.onlineHistory?.observe(session, this.now(), true) ?? Effect.void
      );
      const presence = session.presence;

      if (!presence) return;

      yield* this.remove(
        presence.organizationIds,
        presence.userId,
        presence.sessionId,
        session.discordId,
      );

      yield* this.offline.schedule(presence);

      yield* Effect.forEach(
        presence.organizationIds,
        (organizationId) =>
          this.leaveCoverage(organizationId, presence, this.now(), true),
        { concurrency: "unbounded", discard: true },
      );
    });
  }

  reconcileAccess(socket: GatewaySocket): Effect.Effect<void, unknown> {
    return Effect.gen({ self: this }, function* () {
      const previous = socket.data.presence;

      if (!previous) return;

      const allowedOrganizationIds = new Set(
        socket.data.guilds.map(({ guild }) => guild.id),
      );

      const retainedOrganizationIds = previous.organizationIds.filter((id) =>
        allowedOrganizationIds.has(id),
      );

      this.hub.setPresence(
        socket,
        retainedOrganizationIds.length === 0
          ? undefined
          : { ...previous, organizationIds: retainedOrganizationIds },
      );
      yield* this.removeFromUnselectedOrganizations(
        socket,
        retainedOrganizationIds,
        previous,
      );

      if (
        !coverageScope(previous, previous.lastSeen) ||
        this.now() - previous.lastSeen >= PRESENCE_EXPIRY_MS
      )
        return;
      const current = { ...previous, lastSeen: this.now() };
      yield* Effect.forEach(
        retainedOrganizationIds,
        (organizationId) =>
          this.publishCoverageChange(
            socket.data.discordId,
            organizationId,
            undefined,
            current,
          ),
        { concurrency: 4, discard: true },
      );
    });
  }

  snapshot(
    viewer: PermissionViewer,
    organizationId: string,
    world?: string,
  ): Effect.Effect<typeof PresenceSnapshot.Type, PresenceFailure> {
    return Effect.gen({ self: this }, function* () {
      const { revision, presences } =
        yield* this.snapshots.read(organizationId);

      const includeLocation = canReadPreciseLocation(viewer, organizationId);

      const filtered = presences
        .filter(
          (presence) =>
            world === undefined || presence.character?.world === world,
        )
        .map((presence) => ({
          ...(includeLocation ? presence : withoutLocation(presence)),
          organizationIds: [organizationId],
        }));

      return {
        organizationId,
        world,
        revision,
        presences: filtered,
      };
    }).pipe(
      Effect.mapError((cause) => asPresenceFailure("presence.snapshot", cause)),
    );
  }

  get flushDeltas(): Effect.Effect<void> {
    return Effect.suspend(() => {
      this.snapshots.prune();

      return this.deltas.flush();
    });
  }

  get runDeltaFlush() {
    return this.flushDeltas.pipe(
      Effect.repeat(Schedule.spaced(DELTA_FLUSH_INTERVAL_MS)),
      Effect.ensuring(
        this.flushDeltas.pipe(Effect.timeout("1 second"), Effect.ignore),
      ),
    );
  }

  get runExpirySweep(): Effect.Effect<void> {
    return this.expiry.run();
  }

  get sweepExpired(): Effect.Effect<void, unknown> {
    return this.expiry.sweep();
  }

  get runOfflineSweep(): Effect.Effect<void> {
    return this.offline.run();
  }

  get sweepOffline(): Effect.Effect<void, unknown> {
    return this.offline.sweep();
  }

  coverageForMap(
    organizationId: string,
    mapName: string,
    world?: string,
    mapId?: number,
  ) {
    return this.coverageReads(
      organizationId,
      readOrganization(this.redis, organizationId, this.now).pipe(
        Effect.timeout("10 seconds"),
      ),
    ).pipe(
      Effect.map((presences) =>
        presences.flatMap((presence) => {
          if (
            !("location" in presence) ||
            !presence.location ||
            !presence.discordId
          )
            return [];
          const scope = coverageScope(presence, presence.lastSeen);

          if (world !== undefined && scope?.world !== world) return [];

          if (
            mapId !== undefined
              ? scope?.mapId !== mapId
              : presence.location.map !== mapName
          )
            return [];

          return [
            {
              discordId: presence.discordId,
              isAfk: presence.isAfk,
              ...(scope && { scope }),
            },
          ];
        }),
      ),
    );
  }

  private leaveCoverage(
    organizationId: string,
    presence: Basic | Precise,
    observedAt: number,
    disconnected = false,
  ) {
    if (
      !this.coverage ||
      !("location" in presence) ||
      !presence.location ||
      !presence.discordId
    )
      return Effect.void;
    const scope = coverageScope(presence, observedAt);

    return this.coverage.publish({
      guildId: organizationId,
      mapName: presence.location.map,
      discordId: presence.discordId,
      hasPlayer: false,
      isAfk: presence.isAfk,
      ...(scope && {
        scope: disconnected ? { ...scope, disconnected: true } : scope,
      }),
    });
  }

  private removeFromUnselectedOrganizations(
    socket: GatewaySocket,
    selected: ReadonlyArray<string>,
    previousPresence = socket.data.presence,
  ): Effect.Effect<void, unknown> {
    return Effect.gen({ self: this }, function* () {
      const selectedSet = new Set(selected);

      const removed = (previousPresence?.organizationIds ?? []).filter(
        (organizationId) => !selectedSet.has(organizationId),
      );

      if (removed.length === 0) return;

      const cleanup = [
        releasePatrolLeases(socket.data),
        this.remove(
          removed,
          socket.data.userId,
          socket.data.connectionId,
          socket.data.discordId,
        ),
      ];

      if (previousPresence)
        for (const organizationId of removed)
          cleanup.push(
            this.leaveCoverage(organizationId, previousPresence, this.now()),
          );

      yield* Effect.all(cleanup, {
        concurrency: "unbounded",
        discard: true,
      });
    });
  }

  private refresh(
    organizationIds: ReadonlyArray<string>,
    presence: Basic | Precise,
    discordId: string,
    announce = false,
  ) {
    if (organizationIds.length === 0) return Effect.void;

    return Effect.forEach(
      organizationIds,
      (organizationId) =>
        storeCall("presence.refresh", () =>
          this.redis.command
            .eval(
              REFRESH_PRESENCE,
              4,
              EXPIRY_DUE_INDEX,
              presenceKey(organizationId, presence.sessionId),
              metadataKey(organizationId, presence.sessionId),
              indexKey(organizationId),
              JSON.stringify(presence),
              REDIS_TTL_SECONDS,
              JSON.stringify({
                userId: presence.userId,
                discordId,
                presence: withoutLocation(presence),
                ...("location" in presence &&
                  presence.location?.mapId !== undefined && {
                    coverageMap: {
                      map: presence.location.map,
                      mapId: presence.location.mapId,
                    },
                  }),
              }),
              presence.lastSeen + PRESENCE_EXPIRY_MS,
              presenceKey(organizationId, presence.sessionId),
              JSON.stringify([organizationId, presence.sessionId]),
            )
            .then(() => {
              if (announce)
                this.deltas.queue(organizationId, {
                  action: "upsert",
                  presence,
                });
            }),
        ),
      { concurrency: "unbounded", discard: true },
    );
  }

  private remove(
    organizationIds: ReadonlyArray<string>,
    userId: string,
    sessionId: string,
    discordId: string,
  ): Effect.Effect<void, unknown> {
    if (organizationIds.length === 0) return Effect.void;

    return Effect.forEach(
      organizationIds,
      (organizationId) =>
        storeCall("presence.remove", () =>
          this.redis.command
            .eval(
              REMOVE_PRESENCE,
              4,
              EXPIRY_DUE_INDEX,
              presenceKey(organizationId, sessionId),
              metadataKey(organizationId, sessionId),
              indexKey(organizationId),
              presenceKey(organizationId, sessionId),
              JSON.stringify([organizationId, sessionId]),
            )
            .then(() => {
              this.deltas.queue(organizationId, {
                action: "remove",
                userId,
                discordId,
                sessionId,
              });
            }),
        ),
      { concurrency: "unbounded", discard: true },
    );
  }

  private publishCoverageChange(
    discordId: string,
    organizationId: string,
    previous: Basic | Precise | undefined,
    current: Basic | Precise,
  ): Effect.Effect<void, unknown> {
    const oldMap =
      previous && "location" in previous ? previous.location.map : undefined;

    const newMap = "location" in current ? current.location?.map : undefined;
    const updates: Array<Effect.Effect<void, unknown>> = [];

    const previousScope =
      previous && coverageScope(previous, previous.lastSeen);

    const scope = coverageScope(current, current.lastSeen);

    const moved = hasMoved();

    function hasMoved() {
      return (
        oldMap !== newMap ||
        previousScope?.world !== scope?.world ||
        previousScope?.mapId !== scope?.mapId ||
        previousScope?.characterId !== scope?.characterId
      );
    }

    if (previous && moved)
      updates.push(
        this.leaveCoverage(organizationId, previous, current.lastSeen),
      );

    if (
      newMap &&
      (moved ||
        previous?.isAfk !== current.isAfk ||
        previousScope?.characterLevel !== scope?.characterLevel ||
        previousScope?.dropDestroyLevel !== scope?.dropDestroyLevel) &&
      this.coverage
    ) {
      updates.push(
        this.coverage.publish({
          guildId: organizationId,
          mapName: newMap,
          discordId,
          hasPlayer: true,
          isAfk: current.isAfk,
          ...(scope && { scope }),
        }),
      );
    }

    return Effect.all(updates, { concurrency: "unbounded", discard: true });
  }
}

export class Presence extends Context.Service<Presence, PresenceStore>()(
  "@lootlog/gateway/realtime/Presence",
) {
  static readonly layer = Layer.effect(
    Presence,
    Effect.gen(function* () {
      const messaging = yield* RabbitMessaging;

      const presence = new PresenceStore(
        yield* GatewayRedis,
        yield* Hub,
        Date.now,
        yield* Coverage,
        yield* OnlineHistories,
        (event) =>
          messaging
            .publish(
              eventMessage(RabbitRoutingKey.GAME_CHARACTER_OFFLINE, event),
            )
            .pipe(Effect.asVoid),
      );

      yield* presence.runDeltaFlush.pipe(Effect.forkScoped);
      yield* presence.runExpirySweep.pipe(Effect.forkScoped);
      yield* presence.runOfflineSweep.pipe(Effect.forkScoped);

      return presence;
    }),
  );
}

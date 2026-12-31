import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetTimersQueryKey } from "@lootlog/client/main";
import {
  patchTimerList,
  getTimerHistoryGuildId,
  invalidateTimerHistory,
} from "@lootlog/client/timers";
import type { TimerIdentity } from "@lootlog/domain/timers";
import type { TimerUpdated } from "@lootlog/protocol/realtime/organization-events";
import { DateTimeString } from "@lootlog/schema/http-scalars";
import { Option, Schema } from "effect";
import { guildRouteIds } from "@/lib/current-user-guilds";
import type {
  GatewayAccessUpdate,
  GatewayClient,
  GatewayJoin,
} from "@/lib/gateway-client";

const timerIdentityFields = {
  guildId: Schema.NonEmptyString,
  world: Schema.NonEmptyString,
  timerKey: Schema.NonEmptyString,
};

const decodeTimerIdentity = Schema.decodeUnknownOption(
  Schema.Struct(timerIdentityFields),
);

const isTimerView = Schema.is(
  Schema.Struct({
    ...timerIdentityFields,
    minSpawnTime: DateTimeString,
    maxSpawnTime: DateTimeString,
    npc: Schema.Struct({
      id: Schema.Finite,
      name: Schema.String,
      lvl: Schema.Finite,
      prof: Schema.String,
      type: Schema.String,
      icon: Schema.NullOr(Schema.String),
    }),
    member: Schema.optional(Schema.Struct({ name: Schema.String })),
    entranceClosesAt: Schema.optional(Schema.NullOr(DateTimeString)),
  }),
);

type Options = {
  socket: GatewayClient;
  guilds: readonly { id: string; vanityUrl?: string | null }[] | undefined;
};

const isQueryPath = Schema.is(Schema.String);

const timerQueries = (ids?: readonly string[]) => ({
  predicate: ({ queryKey }: { queryKey: readonly unknown[] }) => {
    const [path] = queryKey;

    const guildId = isQueryPath(path)
      ? (/^\/guilds\/([^/]+)\/timers(?:\/heroes)?$/.exec(path)?.[1] ??
        getTimerHistoryGuildId(queryKey))
      : undefined;

    return guildId !== undefined && (!ids || ids.includes(guildId));
  },
});

const decodeTimerParameters = Schema.decodeUnknownOption(
  Schema.UndefinedOr(Schema.Struct({ world: Schema.optional(Schema.String) })),
);

export const useTimersSocket = ({ socket, guilds }: Options) => {
  const queryClient = useQueryClient();

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- gateway socket listeners that write timer changes into the query cache
  useEffect(() => {
    const allTimers = timerQueries();

    const organizationIds = (guildId: string) => guildRouteIds(guilds, guildId);

    const reconcile = () => {
      void queryClient.cancelQueries(allTimers);
      void queryClient.invalidateQueries(allTimers);
    };

    const update = (payload: TimerIdentity, timer?: TimerUpdated) => {
      const decodedIdentity = decodeTimerIdentity(payload);

      if (Option.isNone(decodedIdentity)) return;

      const malformed = timer && !isTimerView(timer);

      if (timer && !malformed && !socket.canReadTimer(timer)) return;

      const identity = decodedIdentity.value;
      const ids = organizationIds(identity.guildId);
      const paths = ids.map((guildId) => getGetTimersQueryKey({ guildId })[0]);

      for (const guildId of ids)
        void invalidateTimerHistory(queryClient, { ...identity, guildId });

      for (const [queryKey] of queryClient.getQueriesData<TimerUpdated[]>({
        predicate: (query) => {
          const parameters = decodeTimerParameters(query.queryKey[1]);

          return (
            paths.some((path) => path === query.queryKey[0]) &&
            Option.isSome(parameters) &&
            (!parameters.value?.world ||
              parameters.value.world === identity.world)
          );
        },
      })) {
        const query = { queryKey, exact: true };

        if (malformed) {
          void queryClient.cancelQueries(query);
          void queryClient.invalidateQueries(query);
          continue;
        }

        patchTimerList(
          queryClient,
          queryKey,
          timer
            ? { kind: "upsert", timer }
            : { kind: "remove", timer: identity },
        );
      }
    };

    const clearRestrictedTimers = (restrictedIds?: readonly string[]) => {
      const filters = timerQueries(restrictedIds?.flatMap(organizationIds));

      void queryClient.cancelQueries(filters);
      queryClient.removeQueries({ ...filters, type: "inactive" });
      queryClient.setQueriesData(filters, []);
      void queryClient.invalidateQueries(filters);
    };

    const onPermissions = (payload: GatewayAccessUpdate) => {
      const changes = payload.accessPolicyChanges;

      if (!changes) {
        clearRestrictedTimers();

        return;
      }

      const restricted = changes.filter(
        (change) =>
          change.restricted &&
          (change.areas.includes("timers") ||
            change.areas.includes("organization")),
      );

      if (restricted.length > 0) {
        const allAliasesKnown = restricted.every((change) =>
          guilds?.some((guild) => guild.id === change.organizationId),
        );

        clearRestrictedTimers(
          allAliasesKnown
            ? restricted.map((change) => change.organizationId)
            : undefined,
        );
      }

      if (
        changes.some(
          (change) =>
            change.expanded &&
            (change.areas.includes("timers") ||
              change.areas.includes("organization")),
        )
      )
        reconcile();
    };

    const onJoin = (payload: GatewayJoin) => {
      const joinedGuilds = new Set(payload.guildIds);

      if (
        payload.accessPolicyChanges.some(
          (change) =>
            change.restricted &&
            (change.areas.includes("timers") ||
              change.areas.includes("organization")),
        ) ||
        guilds?.some((guild) => !joinedGuilds.has(guild.id))
      ) {
        clearRestrictedTimers();

        return;
      }

      if (payload.recover) reconcile();
    };

    const onCreate = (payload: TimerUpdated) => update(payload, payload);
    const onDelete = (payload: TimerIdentity) => update(payload);

    socket.on("timer.created", onCreate);
    socket.on("timer.deleted", onDelete);
    socket.on("join", onJoin);
    socket.on("access.updated", onPermissions);

    return () => {
      socket.off("timer.created", onCreate);
      socket.off("timer.deleted", onDelete);
      socket.off("join", onJoin);
      socket.off("access.updated", onPermissions);
    };
  }, [guilds, queryClient, socket]);
};

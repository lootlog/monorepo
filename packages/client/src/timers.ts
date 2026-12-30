import {
  getGetRecentTimerHistoryQueryKey,
  getGetTimerHistoryQueryKey,
} from "./generated/main";
import { MIN_MANUAL_TIMER_NPC_ID } from "@lootlog/domain/npc-identity";
import {
  canReadPolicyNpc,
  type AccessPolicySnapshot,
} from "@lootlog/protocol/realtime/access-policy";
import { Schema } from "effect";
import {
  isSameTimer,
  removeTimerFromCollection,
  upsertTimerInCollection,
  type TimerIdentity,
} from "@lootlog/domain/timers";
import type { QueryClient, QueryKey } from "@tanstack/react-query";

export const getTimerPathParams = (guildId: string, timerKey: string) => {
  const numericId = /^(\d+):/.exec(timerKey)?.[1];

  if (
    numericId &&
    Number(numericId) >= MIN_MANUAL_TIMER_NPC_ID &&
    /[/\\%]/.test(timerKey)
  )
    return { guildId, timerIdentifier: numericId };

  return { guildId, timerIdentifier: encodeURIComponent(timerKey) };
};

export const canReadTimer = (
  policy: AccessPolicySnapshot | undefined,
  { guildId, npc }: { guildId: string; npc: { type: string; lvl: number } },
) =>
  !policy ||
  policy.organizations.some(
    (organization) =>
      organization.organizationId === guildId &&
      canReadPolicyNpc(organization, "timers", npc),
  );

type CachedTimer = TimerIdentity & { readonly updatedAt: string };

export const captureTimerRevision = (
  queryClient: QueryClient,
  queryKey: QueryKey,
) => {
  const state = queryClient.getQueryState<CachedTimer[]>(queryKey);

  return { rows: state?.data, count: state?.dataUpdateCount };
};

export type TimerRevision = ReturnType<typeof captureTimerRevision>;

export type TimerChange<Timer extends CachedTimer> =
  | { kind: "upsert"; timer: Timer }
  | { kind: "remove"; timer: TimerIdentity };

const timerVersion = (
  rows: CachedTimer[] | undefined,
  identity: TimerIdentity,
) => rows?.find((timer) => isSameTimer(timer, identity))?.updatedAt;

export const patchTimerList = <Timer extends CachedTimer>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  change: TimerChange<Timer>,
  before?: TimerRevision,
) => {
  const state = queryClient.getQueryState<CachedTimer[]>(queryKey);

  if (!state) return;

  const query = { queryKey, exact: true };
  const pending = state.fetchStatus !== "idle";

  if (before && before.count !== state.dataUpdateCount) {
    const current = timerVersion(state.data, change.timer);

    if (
      current === undefined ||
      current !== timerVersion(before.rows, change.timer)
    ) {
      const confirmed =
        change.kind === "upsert" ? change.timer.updatedAt : undefined;

      if (!pending && state.data && current === confirmed) return;

      void queryClient.cancelQueries(query);
      void queryClient.invalidateQueries(query);

      return;
    }
  }

  if (pending) void queryClient.cancelQueries(query);

  queryClient.setQueryData<Timer[]>(
    queryKey,
    (old) =>
      change.kind === "upsert"
        ? upsertTimerInCollection(old, change.timer)
        : removeTimerFromCollection(old, change.timer),
    { updatedAt: state.dataUpdatedAt },
  );

  if (
    pending ||
    state.isInvalidated ||
    state.data === undefined ||
    state.status === "error"
  )
    void queryClient.invalidateQueries(query);
};

const isGuildQueryParams = Schema.is(Schema.Struct({ guildId: Schema.String }));

const isQueryPath = Schema.is(Schema.String);

const [recentHistoryPath] = getGetRecentTimerHistoryQueryKey();

export const getTimerHistoryGuildId = ([path, params]: QueryKey) => {
  if (path === recentHistoryPath && isGuildQueryParams(params))
    return params.guildId;

  return isQueryPath(path)
    ? /^\/guilds\/([^/]+)\/timers\/[^/]+\/history$/.exec(path)?.[1]
    : undefined;
};

export const invalidateTimerHistory = async (
  queryClient: QueryClient,
  { guildId, world, timerKey }: TimerIdentity,
) => {
  const queryKeys = [
    getGetRecentTimerHistoryQueryKey({ guildId, world }),
    getGetTimerHistoryQueryKey(getTimerPathParams(guildId, timerKey), {
      world,
    }),
  ];

  for (const queryKey of queryKeys)
    void queryClient.cancelQueries({ queryKey });

  await Promise.all(
    queryKeys.map((queryKey) =>
      queryClient.invalidateQueries({ queryKey, refetchType: "active" }),
    ),
  );
};

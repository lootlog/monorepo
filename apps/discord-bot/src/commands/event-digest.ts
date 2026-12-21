import { Effect } from "effect";
import type { RpcEventAction, RpcEventSummary } from "@lootlog/rpc/api";
import { COMMAND_TEXT } from "./command-messages.js";
import type { MemberSession } from "./lootlog-client.js";

const labels = COMMAND_TEXT.events;

function actionGroup(action: string) {
  if (action.endsWith("RespawnWindow")) return labels.actions.windows;

  if (action.endsWith("EventMember") || action.endsWith("Assignments"))
    return labels.actions.assignments;

  if (/Point|Attendance/u.test(action)) return labels.actions.scoring;

  return labels.actions.settings;
}

export const eventDigest = Effect.fn("discord.eventDigest")(function* (
  session: MemberSession,
  event: typeof RpcEventSummary.Type,
  audit: boolean,
  now: number,
) {
  if (audit) {
    const actions = yield* session.api.listEventActions(event.id);

    return recentActions(actions, now);
  }

  const [timers, targets] = yield* Effect.all(
    [session.api.getEventTimers(event.id), session.api.listEventMaps(event.id)],
    { concurrency: 2 },
  );

  const open = new Set<string>();
  const reviews = new Set<string>();

  for (const timer of timers) {
    const id =
      timer.heroId ??
      event.heroNpcs.find((hero) => hero.npcId === timer.npcId)?.id;

    for (const review of timer.reviews ?? []) reviews.add(review.id);

    if (
      id &&
      !timer.reviewOnly &&
      Date.parse(timer.minSpawnTime) <= now &&
      Date.parse(timer.maxSpawnTime) > now
    )
      open.add(id);
  }

  let free = 0,
    relief = 0;

  for (const target of targets) {
    if (!open.has(target.heroId) || target.guardMode === "AUTOMATIC") continue;

    for (const map of target.maps) {
      if (!map.assignedMembers.length) free++;

      if (map.reliefUntil?.some((time) => Date.parse(time) > now)) relief++;
    }
  }

  return open.size || reviews.size
    ? labels.groupCounts(open.size, reviews.size, free, relief)
    : labels.noAlerts;
});

function recentActions(
  actions: readonly (typeof RpcEventAction.Type)[],
  now: number,
) {
  const groups = new Map<string, number>();

  for (const action of actions) {
    if (Date.parse(action.at) < now - 86400000) continue;
    const key = actionGroup(action.action);
    groups.set(key, (groups.get(key) ?? 0) + 1);
  }

  return (
    Array.from(groups, ([key, count]) => key + " · " + count).join("\n") ||
    labels.noChanges
  );
}

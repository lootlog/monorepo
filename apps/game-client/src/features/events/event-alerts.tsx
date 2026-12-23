import { useEffect, useRef } from "react";
import { getFixedT } from "@/i18n/translation";
import {
  getEventKillDetail,
  type EventTimerResponseDto,
  type EventMapsResponseDto,
} from "@lootlog/client/main";
import type { AccessPolicy } from "@lootlog/domain/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import {
  canReadGuardPresence,
  lacksGuard,
  useGuardPresence,
} from "./event-guard-presence";
import { useSession } from "@/hooks/auth/use-session";

import { showRuntimeMessage } from "@/lib/margonem-runtime/adapters/legacy-ui-runtime-adapter";
import { useSocket } from "@/contexts/socket-context";
import { alertMode, useEventPreferences } from "./event-preferences";
import type { EventTargetRef } from "./event-selection";
import { mapsForTarget } from "./use-event-updates";

const t = getFixedT("events");

type Hero = EventMapsResponseDto["heroNpcs"][number];

type Props = {
  targetRef: EventTargetRef;
  guild: string;
  connected: boolean;
  hidden: boolean | undefined;
  hero: Hero;
  timer: EventTimerResponseDto | undefined;
  reviews: EventTimerResponseDto["reviews"];
  access: AccessPolicy;
  now: number;
  recipientId: number | undefined;
};

const delivered = new Set<string>();

function announce(key: string, message: string) {
  if (delivered.has(key)) return;

  if (delivered.size >= 512) delivered.clear();
  delivered.add(key);
  showRuntimeMessage(message);
}

function useSettlementNotice(
  active: boolean,
  targetRef: EventTargetRef,
  user: string | undefined,
  scope: string,
  label: string,
) {
  const { socket } = useSocket();
  const { guildId, eventId, heroId } = targetRef;
  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- listen only for authorized settlements of this watched target
  useEffect(() => {
    if (!active || !socket || !user) return;
    const controller = new AbortController();

    const receive = (change: {
      guildId: string;
      eventId: string;
      heroId?: string;
      killId: string;
    }) => {
      if (
        change.guildId !== guildId ||
        change.eventId !== eventId ||
        change.heroId !== heroId
      )
        return;
      const key = scope + ":kill:" + change.killId;

      if (delivered.has(key)) return;
      void getEventKillDetail(
        { guildId, eventId, heroId, killId: change.killId },
        { signal: controller.signal },
      )
        .then(({ kill }) => {
          if (controller.signal.aborted || kill.heroNpcId !== heroId) return;
          const own = kill.points.find((item) => item.member.userId === user);
          announce(
            key,
            label +
              " · " +
              t(own ? "personalResult" : "settled", { points: own?.points }),
          );
        })
        .catch(() => undefined);
    };

    socket.on("event.hero-killed", receive);

    return () => {
      controller.abort();
      socket.off("event.hero-killed", receive);
    };
  }, [socket, active, user, scope, label, guildId, eventId, heroId]);
}

type State = {
  mine: Map<number, string>;
  requests: Map<string, string>;
  review: Set<string>;
  gaps: Map<number, string>;
  stamp: number;
};

function currentStatus(
  { recipientId, now, reviews, access }: Props,
  maps: Hero["maps"],
  user: string,
  presence: ReturnType<typeof useGuardPresence>,
) {
  const mine = new Map<number, string>();
  const requests = new Map<string, string>();
  const gaps = new Map<number, string>();
  const review = new Set<string>();

  if (access.allows(Capability.LOOTLOG_EVENTS_SETTLE_WINDOWS))
    for (const item of reviews ?? []) review.add(item.id);

  for (const map of maps) {
    const own = map.assignedMembers.find((item) => item.userId === user);

    if (own) {
      mine.set(map.mapId, map.mapName);

      if (lacksGuard(presence?.get(map.mapId)))
        gaps.set(map.mapId, map.mapName);
    }

    for (const item of map.reliefRequests ?? []) {
      if (item.memberId === own?.id || Date.parse(item.expiresAt) <= now)
        continue;

      if (item.toMemberId && item.toMemberId !== recipientId) continue;
      requests.set(item.id, map.mapName);
    }
  }

  return { mine, requests, review, gaps, stamp: now };
}

function reportChanges(
  scope: string,
  label: string,
  prior: State,
  current: State,
) {
  const batch: string[] = [];

  const changedNames = (next: State["mine"], old: State["mine"]) =>
    Array.from(next).flatMap(([id, name]) => (old.has(id) ? [] : [name]));

  const added = changedNames(current.mine, prior.mine);
  const removed = changedNames(prior.mine, current.mine);
  const gaps = changedNames(current.gaps, prior.gaps);

  const calls = Array.from(current.requests).filter(
    ([id]) => !prior.requests.has(id),
  );

  if (added.length) batch.push(t("assignedTo", { maps: added.join(", ") }));

  if (removed.length)
    batch.push(t("releasedFrom", { maps: removed.join(", ") }));

  if (gaps.length) batch.push(t("unguarded", { maps: gaps.join(", ") }));

  if (calls.length)
    batch.push(
      t("needRelief", {
        maps: Array.from(new Set(calls.map(([, map]) => map))).join(", "),
      }),
    );

  if (Array.from(current.review).some((id) => !prior.review.has(id)))
    batch.push(t("pendingReview"));

  if (batch.length)
    announce(
      JSON.stringify([scope, current.stamp, batch]),
      label + " · " + batch.join(" · "),
    );
}

const FRESH_MS = 30000;

function reportTime(
  timer: EventTimerResponseDto,
  now: number,
  lastSeen: number,
  scope: string,
  label: string,
) {
  const from = Date.parse(timer.minSpawnTime);
  const until = Date.parse(timer.maxSpawnTime);
  const id = scope + ":" + (timer.windowId ?? timer.maxSpawnTime);

  const freshFrom = now - FRESH_MS;
  const missedFrom = Math.min(lastSeen, freshFrom);

  for (const [kind, time, reportableFrom, missed] of [
    ["maximum", until, missedFrom, "maximum"],
    ["opening", from, missedFrom, "openingMissed"],
    ["advance", from - 300000, freshFrom, "advance"],
  ] as const) {
    if (now >= time && time > reportableFrom) {
      announce(
        id + ":" + kind,
        label + " · " + t(time > freshFrom ? kind : missed),
      );

      return;
    }
  }
}

export function EventAlerts(props: Props) {
  const { values } = useEventPreferences();
  const { data: session } = useSession();
  const { targetRef, hero, timer, connected, access, now, guild } = props;
  const mode = alertMode(values, targetRef);
  const active = connected && mode !== "muted";
  const user = session?.user.discordId;
  const scope = JSON.stringify([user, targetRef.guildId, targetRef.heroId]);
  const label = guild + " · " + hero.npcName;

  const maps = mapsForTarget(hero);

  const available =
    active &&
    timer &&
    Date.parse(timer.minSpawnTime) <= now &&
    now <= Date.parse(timer.maxSpawnTime) &&
    hero.guardMode !== "AUTOMATIC" &&
    canReadGuardPresence(access);

  const assigned =
    available && user
      ? maps.filter((map) =>
          map.assignedMembers.some((member) => member.userId === user),
        )
      : [];

  const presence = useGuardPresence(
    targetRef,
    hero,
    assigned,
    assigned.length > 0,
  );

  useSettlementNotice(active, targetRef, user, scope, label);
  const previous = useRef<State | null>(null);
  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- announce new assignments, requests, gaps and timing milestones to the game
  useEffect(() => {
    if (!active || !user) {
      previous.current = null;

      return;
    }

    const prior = previous.current;

    const current = currentStatus(props, maps, user, presence);

    previous.current = current;

    if (!prior) return;

    if (now - prior.stamp <= 45000) reportChanges(scope, label, prior, current);

    if (mode === "all" && timer)
      reportTime(timer, now, prior.stamp, scope, label);
  }, [
    props,
    maps,
    active,
    user,
    presence,
    hero,
    targetRef.world,
    now,
    scope,
    label,
    mode,
    timer,
  ]);

  if (props.hidden || !assigned.length) return null;

  return <small>{t(presence ? "liveCoverage" : "staleCoverage")}</small>;
}

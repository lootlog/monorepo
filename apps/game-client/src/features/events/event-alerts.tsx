import { useEffect, useRef } from "react";
import { getFixedT } from "@/i18n/translation";
import {
  getEventKillDetail,
  type EventTimerResponseDto,
  type EventMapsResponseDto,
} from "@lootlog/client/main";
import type { AccessPolicy } from "@lootlog/domain/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import { isGuardLevelEligible } from "@lootlog/domain/event-hero-visibility";
import { useSession } from "@/hooks/auth/use-session";
import { usePlayersPresence } from "@/features/online-players/hooks/use-players-presence";
import { showRuntimeMessage } from "@/lib/margonem-runtime/adapters/legacy-ui-runtime-adapter";
import { useSocket } from "@/contexts/socket-context";
import { alertMode, useEventPreferences } from "./event-preferences";
import type { EventPin } from "./event-selection";
import { mapsForTarget } from "./use-event-updates";

const t = getFixedT("events");

type Hero = EventMapsResponseDto["heroNpcs"][number];

type Props = {
  pin: EventPin;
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
  pin: EventPin,
  user: string | undefined,
  scope: string,
  label: string,
) {
  const { socket } = useSocket();
  const { guildId, eventId, heroId } = pin;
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

type Presence = ReturnType<typeof usePlayersPresence>;

function hasActiveGuard(
  players: Presence,
  hero: Hero,
  map: Hero["maps"][number],
  world: string,
) {
  if (!players.isCurrent || players.accessState !== "allowed") return undefined;

  for (const member of map.assignedMembers) {
    for (const { isAfk, player } of players.onlinePlayers[member.userId] ??
      []) {
      if (!player || isAfk || player.world !== world) continue;
      const position = player.location;

      if (!position?.mapId) return undefined;

      if (position.mapId !== map.mapId) continue;

      if (
        hero.guardMode === "ASSIGNED" ||
        isGuardLevelEligible(hero, player.lvl, position.dropDestroyLevel)
      )
        return true;
    }
  }

  return false;
}

type State = {
  mine: Map<number, string>;
  requests: Map<string, string>;
  review: Set<string>;
  gaps: Map<number, string>;
  stamp: number;
};

function currentStatus(
  { hero, recipientId, timer, now, reviews, access, pin }: Props,
  user: string,
  presence: Presence,
) {
  const mine = new Map<number, string>();
  const requests = new Map<string, string>();
  const gaps = new Map<number, string>();
  const review = new Set<string>();

  if (access.allows(Capability.LOOTLOG_EVENTS_SETTLE_WINDOWS))
    for (const item of reviews ?? []) review.add(item.id);

  for (const map of mapsForTarget(hero)) {
    const own = map.assignedMembers.find((item) => item.userId === user);

    if (own) {
      mine.set(map.mapId, map.mapName);

      if (
        timer &&
        Date.parse(timer.minSpawnTime) <= now &&
        now <= Date.parse(timer.maxSpawnTime) &&
        hero.guardMode !== "AUTOMATIC" &&
        hasActiveGuard(presence, hero, map, pin.world) === false
      )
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

function reportTime(
  timer: EventTimerResponseDto,
  now: number,
  scope: string,
  label: string,
) {
  const from = Date.parse(timer.minSpawnTime);
  const until = Date.parse(timer.maxSpawnTime);
  const id = scope + ":" + (timer.windowId ?? timer.maxSpawnTime);

  for (const [kind, time] of [
    ["maximum", until],
    ["opening", from],
    ["advance", from - 300000],
  ] as const) {
    if (now >= time && now - time < 30000) {
      announce(id + ":" + kind, label + " · " + t(kind));

      return;
    }
  }
}

export function EventAlerts(props: Props) {
  const { values } = useEventPreferences();
  const { data: session } = useSession();
  const { pin, hero, timer, connected, access, now, guild } = props;
  const mode = alertMode(values, pin);
  const active = connected && mode !== "muted";
  const user = session?.user.discordId;
  const scope = JSON.stringify([user, pin.guildId, pin.heroId]);
  const label = guild + " · " + hero.npcName;

  const available =
    active &&
    timer &&
    hero.guardMode !== "AUTOMATIC" &&
    access.allows(Capability.LOOTLOG_ONLINE_PLAYERS_READ) &&
    access.allows(Capability.LOOTLOG_PRESENCE_LOCATION_READ);

  const presence = usePlayersPresence(
    available ? pin.guildId : undefined,
    pin.world,
  );

  useSettlementNotice(active, pin, user, scope, label);
  const previous = useRef<State | null>(null);
  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- announce new assignments, requests, gaps and timing milestones to the game
  useEffect(() => {
    if (!active || !user) {
      previous.current = null;

      return;
    }

    const prior = previous.current;

    const current = currentStatus(props, user, presence);

    previous.current = current;

    if (!prior || now - prior.stamp > 45000) return;
    reportChanges(scope, label, prior, current);

    if (mode === "all" && timer) reportTime(timer, now, scope, label);
  }, [
    props,
    active,
    user,
    presence,
    hero,
    pin.world,
    now,
    scope,
    label,
    mode,
    timer,
  ]);

  if (props.hidden || !active || !timer || !available) return null;

  return (
    <small>{t(presence.isCurrent ? "liveCoverage" : "staleCoverage")}</small>
  );
}

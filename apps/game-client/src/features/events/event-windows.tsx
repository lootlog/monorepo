import { alertMode, useEventPreferences } from "./event-preferences";
import { getFixedT } from "@/i18n/translation";
import { useQuery } from "@tanstack/react-query";
import { useListEvents } from "@lootlog/client/main";
import {
  AccessRequirement,
  createAccessPolicy,
} from "@lootlog/domain/access-policy";
import { Button } from "@/components/ui/button";
import { useAccessibleGuilds } from "@/hooks/api/use-accessible-guilds";
import { getGuildPermissionsQueryOptions } from "@/hooks/api/guild-permissions-query";
import { useSelectedLootlogGuildId } from "@/hooks/use-selected-lootlog-guild";
import { useWindowsStore } from "@/store/windows.store";
import { useGameStore } from "@/store/game.store";
import { useMobileMode } from "@/hooks/ui/use-mobile-mode";
import { useEventSelection, type EventTargetRef } from "./event-selection";
import { EventSelect } from "./event-select";
import { EventTarget } from "./event-target";
import { EventPanel } from "./event-panel";
import { TimerPatrol } from "./timer-patrol";
import { useEventUpdates } from "./use-event-updates";

const t = getFixedT("events");

export function EventWindows({ open }: { open: boolean }) {
  const { targetId, secondaryId } = useEventSelection();
  const { values } = useEventPreferences();
  const { isMobile } = useMobileMode();

  const {
    guild,
    options,
    guildId,
    guilds,
    permissions,
    events,
    read,
    requested,
    targets,
    world,
  } = useEventOptions(open);

  const first = targets.find((item) => item.id === targetId) ?? targets[0];

  const second = !isMobile
    ? targets.find((item) => item.id === secondaryId && item !== first)
    : undefined;

  const frames = second ? [first, second] : [first];
  const visible = frames.filter((item) => item !== undefined);

  const background = values.subscriptions.filter(
    (item) =>
      item.world === world &&
      alertMode(values, item) !== "muted" &&
      !guilds.isError &&
      options.some((g) => g.id === item.guildId) &&
      !visible.some(
        (v) => v.guildId === item.guildId && v.heroId === item.heroId,
      ),
  );

  const active = [...visible, ...background];
  const connected = useEventUpdates(active);

  const shared = (item: EventTargetRef) =>
    active.some(
      (other) =>
        other.guildId === item.guildId &&
        other.eventId === item.eventId &&
        other.heroId !== item.heroId,
    );

  const guildPicker = guild && (
    <EventSelect
      label={t("guild")}
      items={options}
      value={guildId}
      onChange={(id) =>
        useEventSelection.setState({
          guildId: id,
          targetId: undefined,
          secondaryId: undefined,
          timer: undefined,
        })
      }
    />
  );

  const failure = guilds.isError
    ? guilds
    : permissions.isError
      ? permissions
      : events.isError
        ? events
        : undefined;

  function status() {
    if (requested)
      return (
        <>
          <Button
            size="xs"
            variant="outline"
            onClick={() => useEventSelection.setState({ timer: undefined })}
          >
            {t("backToEvents")}
          </Button>
          <TimerPatrol timer={requested} />
        </>
      );

    if (failure)
      return (
        <Button size="xs" onClick={() => void failure.refetch()}>
          {t("error")} {t("retry")}
        </Button>
      );

    if (guilds.isPending) return t("loading");

    if (!guild) return t("noGuild");

    if (permissions.isPending) return t("loading");

    if (!read) return t("noAccess");

    return t(events.isPending ? "loading" : "noEvent");
  }

  return (
    <>
      {open &&
        frames.map((target, index) => {
          const other = index === 0 ? second : first;
          const secondary = index === 1;

          function merge(id?: string) {
            useEventSelection.setState({
              targetId: id,
              secondaryId: undefined,
            });
          }

          return (
            <EventPanel
              key={secondary ? "second" : "first"}
              secondary={secondary}
              mobile={isMobile}
              target={target}
              other={other}
              targets={targets}
              guildName={guild?.name ?? ""}
              connected={connected}
              shared={target ? shared(target) : false}
              onClose={() => {
                if (other) merge(other.id);
                else useWindowsStore.getState().setOpen("events", false);
              }}
              onMerge={() => merge(target?.id)}
              guildPicker={!requested && guildPicker}
            >
              {!target && status()}
            </EventPanel>
          );
        })}
      {background.map((item) => (
        <EventTarget
          key={item.guildId + ":" + item.heroId}
          targetRef={item}
          background
          shared={shared(item)}
          guildName={options.find((g) => g.id === item.guildId)?.name ?? ""}
          connected={connected}
        />
      ))}
    </>
  );
}

function useEventGuild() {
  const { guildId: chosen, timer } = useEventSelection();
  const currentGuild = useSelectedLootlogGuildId();
  const world = useGameStore((state) => state.game?.world ?? "");

  const timerForWorld = timer?.world === world ? timer : undefined;
  const timerGuild = timerForWorld?.guildId;
  const guilds = useAccessibleGuilds();

  const options = (guilds.data ?? []).filter(
    (guild) => guild.hasLootlogAccess && !guild.isAccessDataStale,
  );

  const guild =
    options.find((g) => g.id === (chosen ?? currentGuild)) ?? options[0];

  const guildId = guild?.id ?? "";

  const requested =
    timerGuild === guildId && !guilds.isError ? timerForWorld : undefined;

  return { guilds, guild, options, guildId, world, requested };
}

function useEventOptions(open: boolean) {
  const context = useEventGuild();
  const { guildId, world, guilds, requested } = context;
  const enabled = open && !requested && !!guildId && !guilds.isError;

  const permissions = useQuery(
    getGuildPermissionsQueryOptions(guildId, {
      enabled,
    }),
  );

  const read = createAccessPolicy({
    capabilities: permissions.data ?? [],
  }).allowsAny(AccessRequirement.READ_EVENTS);

  const events = useListEvents(
    { guildId },
    { world },
    {
      query: {
        enabled: enabled && read && !permissions.isError && !!world,
        staleTime: 15000,
      },
    },
  );

  const targets =
    enabled && read && !events.isError && !permissions.isError
      ? (events.data?.flatMap((event) =>
          event.heroNpcs.map((hero) => ({
            id: hero.id,
            name: hero.npcName,
            eventName: event.name,
            guildId,
            world,
            eventId: event.id,
            heroId: hero.id,
          })),
        ) ?? [])
      : [];

  return { ...context, read, permissions, events, targets };
}

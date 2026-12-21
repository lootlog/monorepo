import { alertMode, useEventPreferences } from "./event-preferences";
import { EventDisplayOptions } from "./event-display-options";
import { getFixedT } from "@/i18n/translation";
import { useQuery } from "@tanstack/react-query";
import { useListEvents } from "@lootlog/client/main";
import { createAccessPolicy } from "@lootlog/domain/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import { DraggableWindow } from "@/components/draggable-window/draggable-window";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { useAccessibleGuilds } from "@/hooks/api/use-accessible-guilds";
import { getGuildPermissionsQueryOptions } from "@/hooks/api/guild-permissions-query";
import { useSelectedLootlogGuildId } from "@/hooks/use-selected-lootlog-guild";
import { useWindowsStore } from "@/store/windows.store";
import { useGameStore } from "@/store/game.store";
import { useEventSelection, type EventPin } from "./event-selection";
import { EventSelect } from "./event-select";
import { EventTarget } from "./event-target";
import { TimerPatrol } from "./timer-patrol";
import { useEventUpdates } from "./use-event-updates";

const t = getFixedT("events");

export function EventWindows({
  open,
  detached,
}: {
  open: boolean;
  detached: boolean;
}) {
  const setOpen = useWindowsStore((state) => state.setOpen);

  const {
    guild,
    options,
    guildId,
    read,
    guilds,
    permissions,
    events,
    target,
    targets,
    requested,
    selected,
    availablePins,
    visiblePins,
    connected,
  } = useEventTargets(open, detached);

  const canOpen = Boolean(read && guild && !events.isError);

  function renderTarget() {
    if (requested)
      return (
        <Button
          size="xs"
          variant="outline"
          onClick={() => useEventSelection.setState({ timer: undefined })}
        >
          {t("backToEvents")}
        </Button>
      );

    return guilds.isError || permissions.isError || events.isError ? (
      <Button
        size="xs"
        onClick={() => {
          if (guilds.isError) void guilds.refetch();
          else if (permissions.isError) void permissions.refetch();
          else void events.refetch();
        }}
      >
        {t("error")} {t("retry")}
      </Button>
    ) : guilds.isPending ? (
      t("loading")
    ) : !guild ? (
      t("noGuild")
    ) : permissions.isPending ? (
      t("loading")
    ) : !read ? (
      t("noAccess")
    ) : events.isPending ? (
      t("loading")
    ) : targets.length === 0 ? (
      t("noEvent")
    ) : (
      <EventSelect
        label={t("target")}
        value={target?.id ?? ""}
        items={targets}
        onChange={(id) =>
          useEventSelection.setState({
            targetId: id,
            timer: undefined,
          })
        }
      />
    );
  }

  const background = !open && !detached;

  const mounted =
    open && selected && canOpen ? [...visiblePins, selected] : visiblePins;

  const shared = (pin: EventPin) =>
    mounted.some(
      (p) =>
        p.guildId === pin.guildId &&
        p.eventId === pin.eventId &&
        p.heroId !== pin.heroId,
    );

  const pinned = visiblePins.map((pin) => (
    <EventTarget
      key={pin.heroId}
      pin={pin}
      shared={shared(pin)}
      guildName={options.find((g) => g.id === pin.guildId)?.name ?? ""}
      compact
      background={background}
      skipPatrol={open && pin.heroId === selected?.heroId}
      connected={connected}
    />
  ));

  return (
    <>
      {background && pinned}
      {open && (
        <DraggableWindow
          id="events"
          title={t("title")}
          isOpen={open}
          onClose={() => setOpen("events", false)}
          resizable
          minWidth={285}
          minHeight={220}
        >
          <ScrollArea className="ll:h-full ll:pr-1">
            <div className="ll:space-y-2 ll:p-1 ll:text-xs">
              {guild && (
                <EventSelect
                  label={t("guild")}
                  items={options}
                  value={guildId}
                  onChange={(id) =>
                    useEventSelection.setState({
                      guildId: id,
                      targetId: undefined,
                      timer: undefined,
                    })
                  }
                />
              )}
              {!connected && <div role="status">{t("offline")}</div>}
              {renderTarget()}
              {selected && canOpen && (
                <EventTarget
                  key={selected.heroId}
                  pin={selected}
                  shared={shared(selected)}
                  guildName={guild?.name ?? ""}
                  connected={connected}
                />
              )}
              {requested && <TimerPatrol timer={requested} />}
              {availablePins.length > 0 && (
                <div className="ll:flex ll:items-center ll:justify-between">
                  <strong>{t("pinned")}</strong>
                  <Button
                    size="xs"
                    variant="outline"
                    aria-pressed={detached}
                    onClick={() => setOpen("event-pins", !detached)}
                  >
                    {t("detach")}
                  </Button>
                </div>
              )}
              {!detached && pinned}
              <EventDisplayOptions />
            </div>
          </ScrollArea>
        </DraggableWindow>
      )}
      {detached && (
        <DraggableWindow
          id="event-pins"
          title={t("pinned")}
          isOpen={detached}
          onClose={() => setOpen("event-pins", false)}
          resizable
          minWidth={245}
          minHeight={115}
        >
          <ScrollArea className="ll:h-full">
            <div className="ll:space-y-2 ll:p-1 ll:text-xs">
              {pinned.length ? pinned : t("missing")}
            </div>
          </ScrollArea>
        </DraggableWindow>
      )}
    </>
  );
}

function useEventOptions(open: boolean) {
  const { guildId: chosen } = useEventSelection();
  const currentGuild = useSelectedLootlogGuildId();
  const world = useGameStore((state) => state.game?.world ?? "");

  const guilds = useAccessibleGuilds();

  const options = (guilds.data ?? []).filter(
    (guild) => guild.hasLootlogAccess && !guild.isAccessDataStale,
  );

  const guild =
    options.find((g) => g.id === (chosen ?? currentGuild)) ?? options[0];

  const guildId = guild?.id ?? "";

  const permissions = useQuery(
    getGuildPermissionsQueryOptions(guildId, {
      enabled: open && Boolean(guildId),
    }),
  );

  const read = createAccessPolicy({
    capabilities: permissions.data ?? [],
  }).allows(Capability.LOOTLOG_EVENTS_READ);

  const events = useListEvents(
    { guildId },
    { world },
    {
      query: {
        enabled: open && read && Boolean(guildId && world),
        staleTime: 15000,
      },
    },
  );

  return { guilds, guild, options, guildId, world, read, permissions, events };
}

function useEventTargets(open: boolean, detached: boolean) {
  const { timer, targetId } = useEventSelection();

  const { values } = useEventPreferences();
  const { pins } = values;

  const state = useEventOptions(open);
  const { events, guildId, world, options } = state;

  const targets =
    events.data?.flatMap((event) =>
      event.heroNpcs.map((hero) => ({
        id: hero.id,
        name: event.name + " · " + hero.npcName,
        eventId: event.id,
        hero,
      })),
    ) ?? [];

  const requested =
    timer?.world === world && timer.guildId === guildId ? timer : undefined;

  const target = requested
    ? undefined
    : (targets.find((item) => item.id === targetId) ?? targets[0]);

  const selected = target && {
    guildId,
    world,
    eventId: target.eventId,
    heroId: target.id,
  };

  const availablePins = pins.filter(
    (pin) => pin.world === world && options.some((g) => g.id === pin.guildId),
  );

  const visiblePins = availablePins.filter(
    (pin) =>
      (!open || detached || pin.heroId !== target?.id) &&
      (open || detached || alertMode(values, pin) !== "muted"),
  );

  const connected = useEventUpdates(open ? selected : undefined, visiblePins);

  return {
    ...state,
    target,
    targets,
    requested,
    selected,
    availablePins,
    visiblePins,
    connected,
  };
}

import { History } from "lucide-react";
import { EventResultsSurface } from "./components/shared/event-results-surface";
import { EventSelect } from "./components/shared/event-select";
import { WindowHistory } from "./components/kills/window-history";
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { useEventRoute } from "./hooks/queries/use-event-route";

import { EventParticipationConfirmationDialog } from "./components/dialogs/event-participation-confirmation-dialog";
import { EventLoadError } from "./components/event-load-error";
import { HeroTabs } from "./components/shared/hero-tabs";
import { EventHistoryViews } from "./components/header/event-history-views";
import { EventHeader } from "./components/header/event-header";
import { EventKillsSkeleton } from "./event-kills-skeleton";
import { EventKillsTable } from "./components/kills/event-kills-table";
import { EVENT_HISTORY_PAGE_SIZE } from "./components/shared/event-history-page-size";
import { useEventKillHistory } from "./hooks/queries/use-event-kill-history";

type EventKillsHistoryContentProps = {
  guildId?: string;
  eventId?: string;
  initialHeroId?: string;
};

export const EventKillsHistoryContent = ({
  guildId,
  eventId,
  initialHeroId,
}: EventKillsHistoryContentProps) => {
  const { t } = useTranslation();

  const [eventHeroId, setEventHeroId] = useState<string | undefined>();
  const [mode, setMode] = useState<"closed" | "REVIEW" | "CANCELLED">("closed");
  const selectedHeroId = initialHeroId ?? eventHeroId;

  const navigate = useNavigate();

  const handleHeroChange = (heroId: string | undefined) => {
    if (!initialHeroId || !guildId || !eventId) {
      setEventHeroId(heroId);

      return;
    }

    void navigate(
      heroId
        ? {
            to: "/$guildId/events/$eventId/heroes/$heroId/kills",
            params: { guildId, eventId, heroId },
          }
        : {
            to: "/$guildId/events/$eventId/kills",
            params: { guildId, eventId },
          },
    );
  };

  const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(
    null,
  );

  const {
    event,
    isLoading: eventLoading,
    error: eventError,
    refetch: refetchEvent,
    routeParams,
  } = useEventRoute();

  const killsQuery = useEventKillHistory({
    guildId: routeParams.guildId,
    eventId: routeParams.eventId,
    heroId: selectedHeroId,
    enabled: mode === "closed",
    limit: EVENT_HISTORY_PAGE_SIZE,
  });

  if (eventLoading) {
    return <EventKillsSkeleton />;
  }

  if (eventError || !event) {
    return (
      <EventLoadError
        backTo="event"
        guildId={routeParams.guildId}
        eventId={routeParams.eventId}
        error={eventError}
        onRetry={() => refetchEvent()}
      />
    );
  }

  const heroes = event.heroNpcs;
  const allKills = killsQuery.data?.pages.flatMap((page) => page.items) ?? [];

  const controls = (
    <EventSelect
      icon={History}
      label={t("events.contributions.windowList")}
      value={mode}
      defaultValue="closed"
      onChange={setMode}
      values={["closed", "REVIEW", "CANCELLED"] as const}
      describe={(value) => t("events.contributions." + value)}
    />
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <EventParticipationConfirmationDialog
        guildId={guildId}
        eventId={eventId}
      />

      <ScrollArea
        data-under-top-bar
        ref={setScrollElement}
        className="min-h-0 flex-1"
      >
        {initialHeroId ? (
          <h1 className="sr-only">{t("events.kills.title")}</h1>
        ) : (
          <>
            <EventHeader tab="kills" />
            <EventHistoryViews {...routeParams} value="kills" />
          </>
        )}
        <EventResultsSurface
          search={
            heroes.length > 1 && (
              <HeroTabs
                placement="page"
                heroes={heroes}
                includeAll
                value={selectedHeroId}
                onValueChange={handleHeroChange}
              />
            )
          }
          filters={controls}
          filtersLabel={t("common.filters.title")}
          chips={
            mode === "closed"
              ? []
              : [
                  {
                    id: "mode",
                    label: t("events.contributions." + mode),
                    onRemove: () => setMode("closed"),
                  },
                ]
          }
          onClearFilters={() => setMode("closed")}
          scrollResetKey={mode}
        >
          {mode !== "closed" ? (
            <WindowHistory
              params={routeParams}
              heroId={selectedHeroId}
              outcome={mode}
              onClearFilters={() => {
                setMode("closed");

                if (selectedHeroId) handleHeroChange(undefined);
              }}
            />
          ) : (
            <EventKillsTable
              kills={allKills}
              guildId={routeParams.guildId}
              eventId={routeParams.eventId}
              scrollElement={scrollElement}
              resetKey={selectedHeroId ?? "all"}
              query={killsQuery}
              onShowAllHeroes={
                selectedHeroId ? () => handleHeroChange(undefined) : undefined
              }
            />
          )}
        </EventResultsSurface>
      </ScrollArea>
    </div>
  );
};

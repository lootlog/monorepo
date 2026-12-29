import { DetailBar } from "@/components/common/detail-bar";
import { LIST_TILE_RULE_CLASS } from "@lootlog/ui/lib/list-tile";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { EventStatusDialogs } from "../../event-status-dialogs";
import { useEventHeader } from "../../use-event-header";
import { EventHeaderActions } from "./event-header-actions";
import { EventHeaderMeta } from "./event-header-meta";
import { EventHeaderSkeleton } from "./event-header-skeleton";
import { EventPageTabs, type EventTab } from "./event-page-tabs";

type EventHeaderProps = {
  tab?: EventTab;
  tabbed?: boolean;
};

export const EventHeader = ({
  tab,
  tabbed: showsTabs = false,
}: EventHeaderProps) => {
  const tabbed = showsTabs || tab !== undefined;
  const header = useEventHeader();
  const { event, t } = header;

  if (!event) {
    if (!header.isEventError) return <EventHeaderSkeleton tab={tab} />;

    return (
      <>
        <QueryErrorNotice
          message={t("events.header.loadError")}
          onRetry={() => void header.refetchEvent()}
          isRetrying={header.isEventFetching}
          className={LIST_TILE_RULE_CLASS}
        />
        {tabbed && (
          <EventPageTabs
            guildId={header.queryGuildId}
            eventId={header.queryEventId}
            activeId={tab}
          />
        )}
      </>
    );
  }

  const meta = (
    <EventHeaderMeta
      t={t}
      event={event}
      eventStatusVariant={header.eventStatusVariant}
      eventStatusLabel={header.eventStatusLabel}
      eventDateRangeLabel={header.eventDateRangeLabel}
    />
  );

  const actions = (
    <EventHeaderActions
      {...header}
      event={event}
      isUpdatePending={header.updateEvent.isPending}
      isDeletePending={header.deleteEvent.isPending}
    />
  );

  return (
    <>
      <EventStatusDialogs {...header} event={event} />
      <DetailBar
        inlineActions
        meta={
          <>
            <h1
              className={
                tab === "overview"
                  ? "sr-only"
                  : "w-full text-sm font-semibold wrap-anywhere md:sr-only"
              }
            >
              {event.name}
            </h1>
            {meta}
          </>
        }
        actions={actions}
      />
      {tabbed && (
        <EventPageTabs
          guildId={header.queryGuildId}
          eventId={header.queryEventId}
          activeId={tab}
        />
      )}
    </>
  );
};

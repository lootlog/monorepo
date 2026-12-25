import { EventSelect } from "./components/shared/event-select";
import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { CreateButton } from "@/components/common/create-button";

import { EmptyState } from "@lootlog/ui/components/empty-state";
import { ResultsSurface } from "@/components/common/results-surface";
import { KillStatsSearch } from "@/components/common/kill-stats-search";
import { ClearFiltersButton } from "@/components/common/clear-filters-button";
import { useMediaQuery } from "usehooks-ts";
import { RESULTS_TABLE_MEDIA_QUERY } from "@/components/common/page-sticky-table-header";
import { EventListTable } from "./event-list-table";
import { EventListCard } from "./event-list-card";
import { EventListCardSkeleton } from "./event-list-card-skeleton";
import { EventLoadError } from "./components/event-load-error";

import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { SearchX, Trophy, ListFilter, ArrowDownUp } from "lucide-react";
import { toast } from "@lootlog/ui/lib/toast";
import { ConfirmDialog } from "@lootlog/ui/components/confirm-dialog";
import { EventCreateDialog } from "./components/dialogs/event-create-dialog";

import { useEventList } from "./use-event-list";

export const Events = () => {
  const {
    t,
    searchValue,
    setSearchValue,
    status,
    setStatus,
    order,
    setOrder,
    clearFilters,
    isLoading,
    setCreateDialogOpen,
    canDeleteEvent,
    canCreate,
    hasEvents,
    hasFilteredEvents,
    filteredEvents,
    isFeatured,
    currentTimestamp,
    isPinned,
    guildId,
    isPinPending,
    togglePin,
    setEventToDelete,
    createDialogOpen,
    eventToDelete,
    deleteEvent,
    error,
    refetch,
  } = useEventList();

  const wide = useMediaQuery(RESULTS_TABLE_MEDIA_QUERY);

  if (error) {
    return (
      <EventLoadError
        backTo="none"
        guildId={guildId ?? ""}
        error={error}
        titles={{ failed: t("events.loadError.listTitle") }}
        onRetry={() => refetch()}
      />
    );
  }

  const filters = (
    <>
      <EventSelect
        icon={ListFilter}
        label={t("events.list.status")}
        defaultValue="all"
        value={status}
        values={
          [
            "all",
            "pinned",
            "active",
            "upcoming",
            "ended",
            "draft",
            "template",
            "archived",
          ] as const
        }
        describe={(item) => t("events." + item)}
        onChange={setStatus}
      />
      <EventSelect
        icon={ArrowDownUp}
        label={t("events.list.sort")}
        defaultValue="recent"
        value={order}
        values={["recent", "name", "world"] as const}
        describe={(item) => t("events.list." + item)}
        onChange={setOrder}
      />
    </>
  );

  const renderContent = () => {
    if (isLoading) {
      return (
        <CardListSkeleton
          rows={4}
          card={<EventListCardSkeleton canDeleteEvent={canDeleteEvent} />}
        />
      );
    }

    if (!hasEvents) {
      return (
        <div className="p-3">
          <EmptyState
            fill
            icon={Trophy}
            title={t("events.noEvents")}
            description={t("events.emptyDescription")}
            action={
              canCreate && (
                <CreateButton onClick={() => setCreateDialogOpen(true)}>
                  {t("events.create")}
                </CreateButton>
              )
            }
          />
        </div>
      );
    }

    if (!hasFilteredEvents) {
      return (
        <div className="p-3">
          <EmptyState
            fill
            icon={SearchX}
            title={t("events.noResults")}
            description={t("events.noResultsDescription")}
            action={<ClearFiltersButton onClear={clearFilters} />}
          />
        </div>
      );
    }

    const restStart = wide
      ? filteredEvents.findIndex((event) => !isFeatured(event))
      : -1;

    const cards =
      restStart < 0 ? filteredEvents : filteredEvents.slice(0, restStart);

    return (
      <>
        {cards.map((event) => (
          <EventListCard
            key={event.id}
            event={event}
            currentTimestamp={currentTimestamp}
            t={t}
            isPinned={isPinned}
            guildId={guildId}
            isPinPending={isPinPending}
            togglePin={togglePin}
            canDeleteEvent={canDeleteEvent}
            setEventToDelete={setEventToDelete}
          />
        ))}
        {restStart >= 0 && (
          <EventListTable
            events={filteredEvents.slice(restStart)}
            guildId={guildId ?? ""}
            now={currentTimestamp}
            onDelete={canDeleteEvent ? setEventToDelete : undefined}
          />
        )}
      </>
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <h1 className="sr-only">{t("events.title")}</h1>
      <ScrollArea data-under-top-bar className="min-h-0 flex-1">
        <ResultsSurface
          search={
            <KillStatsSearch
              value={searchValue}
              placeholder={t("events.filterPlaceholder")}
              onChange={setSearchValue}
            />
          }
          createAction={
            canCreate && (
              <CreateButton toolbar onClick={() => setCreateDialogOpen(true)}>
                {t("events.create")}
              </CreateButton>
            )
          }
          filters={filters}
          stackedFilters={filters}
          chips={[
            ...(status === "all"
              ? []
              : [
                  {
                    id: "status",
                    label: t("events." + status),
                    onRemove: () => setStatus("all"),
                  },
                ]),
            ...(order === "recent"
              ? []
              : [
                  {
                    id: "order",
                    label: t("events.list." + order),
                    onRemove: () => setOrder("recent"),
                  },
                ]),
          ]}
          clearFiltersLabel={t("common.actions.clearFilters")}
          onClearFilters={clearFilters}
          scrollResetKey={JSON.stringify([searchValue, status, order])}
          filtersLabel={t("events.filterLabel")}
        >
          {renderContent()}
        </ResultsSurface>
      </ScrollArea>
      {canCreate && createDialogOpen && (
        <EventCreateDialog
          key={guildId}
          open={createDialogOpen}
          onOpenChange={setCreateDialogOpen}
        />
      )}
      <ConfirmDialog
        key={eventToDelete?.id}
        open={!!eventToDelete}
        onOpenChange={(open) => {
          if (!open) setEventToDelete(null);
        }}
        title={t("events.deleteDialog.title")}
        description={t("events.deleteDialog.description", {
          name: eventToDelete?.name ?? "",
        })}
        confirmText={eventToDelete?.name ?? ""}
        confirmLabel={t("events.deleteDialog.confirmHint", {
          name: eventToDelete?.name ?? "",
        })}
        confirmButtonLabel={t("events.delete")}
        cancelButtonLabel={t("common.cancel")}
        onConfirm={async () => {
          if (!eventToDelete) return;

          try {
            await deleteEvent.mutateAsync({
              pathParams: {
                guildId: guildId ?? "",
                eventId: eventToDelete.id,
              },
            });
            toast.success(t("events.deleteSuccess"));
          } catch (error) {
            toast.error(t("events.deleteError"));
            throw error;
          }
        }}
      />
    </div>
  );
};

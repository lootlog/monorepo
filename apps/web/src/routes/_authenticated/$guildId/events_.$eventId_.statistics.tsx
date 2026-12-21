import { createFileRoute } from "@tanstack/react-router";
import { EventStatisticsPage } from "@/features/guild/events/event-statistics-page";
import { EventDetailSkeleton } from "@/features/guild/events/event-detail-skeleton";

export const Route = createFileRoute(
  "/_authenticated/$guildId/events_/$eventId_/statistics",
)({
  staticData: {
    navigation: ({ t }) => ({ label: t("events.tabs.statistics") }),
  },
  component: EventStatisticsPage,
  pendingComponent: EventDetailSkeleton,
});

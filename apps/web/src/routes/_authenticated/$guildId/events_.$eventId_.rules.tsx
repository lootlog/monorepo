import { createFileRoute } from "@tanstack/react-router";
import { EventRulesPage } from "@/features/guild/events/event-rules-page";
import { EventDetailSkeleton } from "@/features/guild/events/event-detail-skeleton";

export const Route = createFileRoute(
  "/_authenticated/$guildId/events_/$eventId_/rules",
)({
  staticData: {
    navigation: ({ t }) => ({ label: t("events.tabs.rules") }),
  },
  component: EventRulesPage,
  pendingComponent: EventDetailSkeleton,
});

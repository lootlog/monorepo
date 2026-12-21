import { createFileRoute } from "@tanstack/react-router";
import { EventGuardPage } from "@/features/guild/events/event-guard-page";
import { EventDetailSkeleton } from "@/features/guild/events/event-detail-skeleton";

export const Route = createFileRoute(
  "/_authenticated/$guildId/events_/$eventId_/guard",
)({
  staticData: {
    navigation: ({ t }) => ({ label: t("events.tabs.guard") }),
  },
  component: EventGuardPage,
  pendingComponent: EventDetailSkeleton,
});

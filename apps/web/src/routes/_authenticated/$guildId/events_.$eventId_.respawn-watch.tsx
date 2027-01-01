import { createFileRoute } from "@tanstack/react-router";
import { EventGuardPage } from "@/features/guild/events/event-guard-page";
import { eventGuardSearchParams } from "@/features/guild/events/event-guard-search";
import { EventGuardSkeleton } from "@/features/guild/events/event-guard-skeleton";

export const Route = createFileRoute(
  "/_authenticated/$guildId/events_/$eventId_/respawn-watch",
)({
  validateSearch: eventGuardSearchParams.decode,
  staticData: {
    navigation: ({ t }) => ({ label: t("events.tabs.guard") }),
  },
  component: EventGuardPage,
  pendingComponent: EventGuardSkeleton,
});

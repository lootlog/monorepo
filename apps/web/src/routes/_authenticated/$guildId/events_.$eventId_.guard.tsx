import { createFileRoute } from "@tanstack/react-router";
import { EventGuardPage } from "@/features/guild/events/event-guard-page";
import { EventGuardSkeleton } from "@/features/guild/events/event-guard-skeleton";

export const Route = createFileRoute(
  "/_authenticated/$guildId/events_/$eventId_/guard",
)({
  staticData: {
    navigation: ({ t }) => ({ label: t("events.tabs.guard") }),
  },
  component: EventGuardPage,
  pendingComponent: EventGuardSkeleton,
});

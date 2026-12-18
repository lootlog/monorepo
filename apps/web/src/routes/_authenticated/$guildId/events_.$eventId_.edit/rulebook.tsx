import { createFileRoute } from "@tanstack/react-router";
import { EventEditRulebookPage } from "@/features/guild/events/event-edit-rulebook-page";
import { EventEditRulebookSkeleton } from "@/features/guild/events/event-edit-rulebook-skeleton";

export const Route = createFileRoute(
  "/_authenticated/$guildId/events_/$eventId_/edit/rulebook",
)({
  component: EventEditRulebookPage,
  pendingComponent: EventEditRulebookSkeleton,
});

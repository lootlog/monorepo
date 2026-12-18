import { createFileRoute } from "@tanstack/react-router";
import { EventEditScoringPage } from "@/features/guild/events/event-edit-scoring-page";
import { EventEditScoringSkeleton } from "@/features/guild/events/event-edit-scoring-skeleton";

export const Route = createFileRoute(
  "/_authenticated/$guildId/events_/$eventId_/edit/scoring",
)({
  component: EventEditScoringPage,
  pendingComponent: EventEditScoringSkeleton,
});

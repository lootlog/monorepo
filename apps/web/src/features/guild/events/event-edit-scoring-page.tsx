import { EventEditScoringSkeleton } from "./event-edit-scoring-skeleton";
import { EventEditScoringForm } from "./event-edit-scoring-form";
import { EventLoadError } from "./components/event-load-error";
import { useEventRoute } from "./hooks/queries/use-event-route";

export const EventEditScoringPage = () => {
  const { event, error, isLoading, refetch, routeParams } = useEventRoute();

  if (isLoading) {
    return <EventEditScoringSkeleton />;
  }

  if (error || !event) {
    return (
      <EventLoadError
        backTo="event"
        guildId={routeParams.guildId}
        eventId={routeParams.eventId}
        error={error}
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <EventEditScoringForm
      key={`${event.id}:${event.updatedAt}:${event.scoringMode}`}
      event={event}
      routeParams={routeParams}
    />
  );
};

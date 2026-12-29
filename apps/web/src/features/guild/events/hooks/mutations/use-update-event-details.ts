import { useUpdateEvent } from "@lootlog/client/main";
import { useQueryClient } from "@tanstack/react-query";
import { invalidateEventDetailQueries } from "./invalidate-event-queries";

export const useUpdateEventDetails = ({
  guildId,
  eventId,
}: {
  guildId: string;
  eventId: string;
}) => {
  const queryClient = useQueryClient();

  return useUpdateEvent({
    mutation: {
      onSuccess: () =>
        invalidateEventDetailQueries(queryClient, guildId, eventId),
    },
  });
};

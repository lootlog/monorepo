import { createFileRoute } from "@tanstack/react-router";
import { listEventsParams } from "@/features/guild/events/use-event-list";
import { Events } from "@/features/guild/events/events";
import { EventsPageSkeleton } from "@/features/guild/events/events-page-skeleton";
import { getListEventsQueryOptions } from "@lootlog/client/main";
import { prefetchRouteQuery } from "@/lib/router/route-prefetch";

export const Route = createFileRoute("/_authenticated/$guildId/events")({
  staticData: {
    navigation: ({ t }) => ({ label: t("common.breadcrumbs.events") }),
  },
  component: Events,
  pendingComponent: EventsPageSkeleton,
  loader: async ({ context, params }) => {
    void prefetchRouteQuery(
      context.queryClient,
      getListEventsQueryOptions(
        {
          guildId: params.guildId,
        },
        listEventsParams,
      ),
    );

    return null;
  },
});

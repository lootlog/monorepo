import { createFileRoute } from "@tanstack/react-router";
import { EventMemberKillsPage } from "@/features/guild/events/event-member-kills-page";
import { EventMemberSkeleton } from "@/features/guild/events/event-member-skeleton";
import { Option, Schema } from "effect";
import { getListEventRankingQueryOptions } from "@lootlog/client/main";

const decode = Schema.decodeUnknownOption(
  Schema.Struct({
    rankings: Schema.Array(
      Schema.Struct({
        memberId: Schema.Finite,
        member: Schema.Struct({ name: Schema.String }),
      }),
    ),
  }),
);

export const Route = createFileRoute(
  "/_authenticated/$guildId/events_/$eventId_/members_/$memberId",
)({
  loader: async ({ context, params }) => ({
    rankings: await context.queryClient.ensureQueryData(
      getListEventRankingQueryOptions({
        guildId: params.guildId,
        eventId: params.eventId,
      }),
    ),
  }),
  staticData: {
    navigation: ({ t, match, parentPath }) => {
      const { memberId } = match.params ?? {};

      const ranking = Option.getOrUndefined(
        decode(match.loaderData),
      )?.rankings?.find((entry) => String(entry.memberId) === memberId);

      return {
        ancestors: [
          {
            label: t("common.breadcrumbs.ranking"),
            path: `${parentPath}/ranking`,
          },
        ],
        label:
          ranking?.member?.name ??
          t("common.breadcrumbs.memberFallback", { id: memberId }),
      };
    },
  },
  component: EventMemberKillsPage,
  pendingComponent: EventMemberSkeleton,
});

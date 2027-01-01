import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Fragment } from "react";
import { GuildRouteError } from "@/components/router/guild-route-error";
import { GuildRouteNotFound } from "@/components/router/guild-route-not-found";
import { GuildWatchedItemsProvider } from "@/contexts/guild-watched-items-provider";
import { GuildSearch } from "@/features/guild/loots-list/components/loots-filters/guild-search";
import type { SessionData } from "@/hooks/auth/use-session";
import { useGuildId } from "@/hooks/context/use-guild-id";
import { useGuildWorldFromUrl } from "@/hooks/context/use-guild-world";
import { rememberGuild } from "@/lib/last-guild";
import {
  type loadGuild,
  loadGuildRoute,
  GUILD_OPEN_PENDING_MS,
} from "@/lib/router/guild-loader";
import { Option, Schema } from "effect";

const rememberVisitedGuild = (match: {
  status: string;
  context: { session?: { data: SessionData | null } };
  loaderData?: Awaited<ReturnType<typeof loadGuild>>;
}) => {
  const userId = match.context.session?.data?.user.id;

  if (match.status === "success" && match.loaderData?.guild && userId) {
    rememberGuild(userId, match.loaderData.guild.id);
  }
};

const decodeGuildLoaderData = Schema.decodeUnknownOption(
  Schema.Struct({
    guild: Schema.optional(
      Schema.Struct({ name: Schema.optional(Schema.String) }),
    ),
  }),
);

function GuildLayout() {
  const guildId = useGuildId();

  useGuildWorldFromUrl();

  return (
    <GuildWatchedItemsProvider>
      <GuildSearch />
      <Fragment key={guildId}>
        <Outlet />
      </Fragment>
    </GuildWatchedItemsProvider>
  );
}

export const Route = createFileRoute("/_authenticated/$guildId")({
  staticData: {
    navigation: ({ match, guildName }) => ({
      documentContext:
        guildName ??
        Option.getOrUndefined(decodeGuildLoaderData(match.loaderData))?.guild
          ?.name,
    }),
  },
  component: GuildLayout,
  pendingMs: GUILD_OPEN_PENDING_MS,
  beforeLoad: ({ params }) => {
    return {
      guildId: params.guildId,
    };
  },
  loader: loadGuildRoute,
  onEnter: rememberVisitedGuild,
  onStay: rememberVisitedGuild,
  errorComponent: GuildRouteError,
  notFoundComponent: GuildRouteNotFound,
});

import { createFileRoute } from "@tanstack/react-router";
import { GuildRouteError } from "@/components/router/guild-route-error";
import { GuildRouteNotFound } from "@/components/router/guild-route-not-found";
import { HeroesLayout } from "@/features/guild/hero-sightings/heroes-layout";

export const Route = createFileRoute("/_authenticated/$guildId/hero-sightings")(
  {
    staticData: {
      navigation: ({ t }) => ({ label: t("heroSightings.sectionTitle") }),
    },
    component: HeroesLayout,
    errorComponent: GuildRouteError,
    notFoundComponent: GuildRouteNotFound,
  },
);

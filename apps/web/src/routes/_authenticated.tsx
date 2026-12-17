import {
  createFileRoute,
  Outlet,
  redirect,
  useMatches,
} from "@tanstack/react-router";
import { AuthenticationGuard } from "@/components/auth/authentication-guard";
import { AppLayout } from "@/components/layout/app-layout";
import { GatewayProvider } from "@/contexts/gateway-provider";
import { HeroSightingsSocketSubscription } from "@/features/guild/hero-sightings/hero-sightings-socket-subscription";
import { AppAnnouncement } from "@/features/wrapped/app-announcement";
import { WrappedUserTitle } from "@/features/wrapped/wrapped-user-title";
import { TimersSocketSubscription } from "@/features/guild/timers/timers-socket-subscription";
import { sessionQueryOptions } from "@/hooks/auth/use-session-query";
import { authScopesQueryOptions } from "@/hooks/api/use-auth-scopes";
import {
  getUsersControllerGetCurrentUserAccessibleGuildsQueryOptions,
  getUsersControllerGetUserPreferencesQueryOptions,
} from "@lootlog/client/main";
import { withRouteLoaderCancellation } from "@/lib/router/route-errors";
import { prefetchRouteQuery } from "@/lib/router/route-prefetch";
import { loadAuthenticatedTranslations } from "@/i18n/config";

const FULLSCREEN_ROUTE_IDS: ReadonlySet<string> = new Set([
  "/_authenticated/@me/wrapped",
  "/_authenticated/$guildId/wrapped",
]);

function AuthenticatedLayout() {
  const isFullscreen = useMatches({
    select: (matches) =>
      matches.some((match) => FULLSCREEN_ROUTE_IDS.has(match.routeId)),
  });

  return (
    <AuthenticationGuard>
      <GatewayProvider>
        <TimersSocketSubscription />
        <HeroSightingsSocketSubscription />
        {isFullscreen ? (
          <Outlet />
        ) : (
          <AppLayout
            announcement={<AppAnnouncement />}
            userTitle={<WrappedUserTitle />}
          />
        )}
      </GatewayProvider>
    </AuthenticationGuard>
  );
}

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ abortController, context, location }) => {
    const session = await withRouteLoaderCancellation(abortController, () =>
      context.queryClient.ensureQueryData(sessionQueryOptions),
    );

    if (!session || !session.data?.session) {
      throw redirect({
        to: "/signin",
        search: {
          redirect: location.href,
        },
      });
    }

    return {
      session,
    };
  },
  loader: ({ abortController, context }) =>
    withRouteLoaderCancellation(abortController, async () => {
      void Promise.all([
        prefetchRouteQuery(context.queryClient, authScopesQueryOptions()),
        prefetchRouteQuery(
          context.queryClient,
          getUsersControllerGetCurrentUserAccessibleGuildsQueryOptions(),
        ),
        prefetchRouteQuery(
          context.queryClient,
          getUsersControllerGetUserPreferencesQueryOptions(),
        ),
      ]).catch(() => undefined);

      await loadAuthenticatedTranslations();

      return null;
    }),
  component: AuthenticatedLayout,
});

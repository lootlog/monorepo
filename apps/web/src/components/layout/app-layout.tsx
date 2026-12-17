import type { CSSProperties, ReactNode } from "react";
import {
  AppSidebar,
  COMPACT_SIDEBAR_WIDTH,
} from "@/components/layout/app-sidebar";
import { GuildShell } from "@/components/layout/guild-shell";
import { GuildSidebarNavPlaceholder } from "@/components/layout/guild-sidebar-nav-placeholder";
import { GuildsSidebarNav } from "@/components/layout/guilds-sidebar-nav";
import { StandaloneShell } from "@/components/layout/standalone-shell";
import { UserShell } from "@/components/layout/user-shell";
import { UserSidebarNav } from "@/components/layout/user-sidebar-nav";
import { SidebarProvider } from "@lootlog/ui/components/sidebar";
import { Outlet, useMatches } from "@tanstack/react-router";
import { usePresentedPathname } from "@/lib/router/use-presented-location";
import { GlobalModals } from "@/components/common/global-modals";
import { InfrastructureStatusBanner } from "@/components/common/infrastructure-status-banner";
import { getRouteErrorStatus } from "@/lib/router/route-errors";

type AppLayoutProps = {
  announcement: ReactNode;
  userTitle: ReactNode;
};

export const AppLayout = ({ announcement, userTitle }: AppLayoutProps) => {
  const pathname = usePresentedPathname();

  const guildRouteMatch = useMatches({
    select: (matches) =>
      matches.find((match) => match.routeId === "/_authenticated/$guildId"),
  });

  const isUserRoute = pathname === "/@me" || pathname.startsWith("/@me/");

  const isStandaloneRoute = pathname.startsWith(
    "/reservation-sharing/invitations/",
  );

  const hasResolvedGuildRoute =
    guildRouteMatch?.status === "success" &&
    guildRouteMatch.loaderData !== undefined;

  const showGuildNav =
    !isUserRoute && guildRouteMatch?.loaderData !== undefined;

  const hasFailedGuildRoute =
    guildRouteMatch?.status === "error" ||
    guildRouteMatch?.status === "notFound";

  const guildRouteFailure = hasFailedGuildRoute
    ? getRouteErrorStatus(guildRouteMatch.error) === 403
      ? "forbidden"
      : "unavailable"
    : undefined;

  const isCompactSidebar = isStandaloneRoute;

  const sidebarNavigation = isCompactSidebar ? null : isUserRoute ? (
    <UserSidebarNav />
  ) : showGuildNav || hasFailedGuildRoute ? (
    <GuildsSidebarNav routeFailure={guildRouteFailure} />
  ) : (
    <GuildSidebarNavPlaceholder />
  );

  const sidebarStyle:
    | (CSSProperties & { "--sidebar-width": string })
    | undefined = isCompactSidebar
    ? { "--sidebar-width": COMPACT_SIDEBAR_WIDTH }
    : undefined;

  return (
    <div
      className="flex min-h-dvh w-full flex-col bg-background text-foreground md:h-dvh md:overflow-hidden"
      data-design-system="signal-v2"
    >
      <InfrastructureStatusBanner />
      {announcement}
      <SidebarProvider
        open
        keyboardShortcut={false}
        className="relative min-h-0 flex-1 md:overflow-hidden"
        style={sidebarStyle}
      >
        <AppSidebar
          compact={isCompactSidebar}
          navigation={sidebarNavigation}
          userTitle={userTitle}
        />
        {isStandaloneRoute ? (
          <StandaloneShell>
            <Outlet />
          </StandaloneShell>
        ) : isUserRoute ? (
          <UserShell>
            <Outlet />
          </UserShell>
        ) : (
          <GuildShell
            variant={
              hasResolvedGuildRoute
                ? "ready"
                : hasFailedGuildRoute
                  ? "failed"
                  : "fallback"
            }
          >
            <Outlet />
          </GuildShell>
        )}
      </SidebarProvider>
      <GlobalModals />
    </div>
  );
};

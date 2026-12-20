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

type GuildRouteMatch =
  | { status: string; loaderData?: unknown; error?: unknown }
  | undefined;

type AppLayoutRoute = {
  shell: "standalone" | "user" | "guild";
  guildShell: "ready" | "failed" | "fallback";
  sidebar: "none" | "user" | "guild" | "placeholder";
  guildRouteFailure: "forbidden" | "unavailable" | undefined;
};

const resolveGuildShell = (
  match: GuildRouteMatch,
  hasFailed: boolean,
): AppLayoutRoute["guildShell"] => {
  if (match?.status === "success" && match.loaderData !== undefined) {
    return "ready";
  }

  return hasFailed ? "failed" : "fallback";
};

const resolveAppLayoutRoute = (
  pathname: string,
  match: GuildRouteMatch,
): AppLayoutRoute => {
  const hasFailed = match?.status === "error" || match?.status === "notFound";

  const guildRouteFailure = hasFailed
    ? getRouteErrorStatus(match.error) === 403
      ? "forbidden"
      : "unavailable"
    : undefined;

  const guildShell = resolveGuildShell(match, hasFailed);

  if (pathname.startsWith("/reservation-sharing/invitations/")) {
    return {
      shell: "standalone",
      guildShell,
      sidebar: "none",
      guildRouteFailure,
    };
  }

  if (pathname === "/@me" || pathname.startsWith("/@me/")) {
    return { shell: "user", guildShell, sidebar: "user", guildRouteFailure };
  }

  return {
    shell: "guild",
    guildShell,
    sidebar:
      match?.loaderData !== undefined || hasFailed ? "guild" : "placeholder",
    guildRouteFailure,
  };
};

const COMPACT_SIDEBAR_STYLE: CSSProperties & { "--sidebar-width": string } = {
  "--sidebar-width": COMPACT_SIDEBAR_WIDTH,
};

const sidebarNavigationFor = ({
  sidebar,
  guildRouteFailure,
}: AppLayoutRoute) => {
  if (sidebar === "none") return null;

  if (sidebar === "user") return <UserSidebarNav />;

  return sidebar === "guild" ? (
    <GuildsSidebarNav routeFailure={guildRouteFailure} />
  ) : (
    <GuildSidebarNavPlaceholder />
  );
};

const shellFor = ({ shell, guildShell }: AppLayoutRoute) => {
  if (shell === "standalone") {
    return (
      <StandaloneShell>
        <Outlet />
      </StandaloneShell>
    );
  }

  return shell === "user" ? (
    <UserShell>
      <Outlet />
    </UserShell>
  ) : (
    <GuildShell variant={guildShell}>
      <Outlet />
    </GuildShell>
  );
};

export const AppLayout = ({ announcement, userTitle }: AppLayoutProps) => {
  const pathname = usePresentedPathname();

  const guildRouteMatch = useMatches({
    select: (matches) =>
      matches.find((match) => match.routeId === "/_authenticated/$guildId"),
  });

  const route = resolveAppLayoutRoute(pathname, guildRouteMatch);
  const isCompactSidebar = route.shell === "standalone";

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
        style={isCompactSidebar ? COMPACT_SIDEBAR_STYLE : undefined}
      >
        <AppSidebar
          compact={isCompactSidebar}
          navigation={sidebarNavigationFor(route)}
          userTitle={userTitle}
        />
        {shellFor(route)}
      </SidebarProvider>
      <GlobalModals />
    </div>
  );
};

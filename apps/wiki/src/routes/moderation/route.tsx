import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useCatalogReportsControllerGetViewer } from "@lootlog/client/catalog";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { PortalPageHeader } from "@lootlog/ui/components/portal-page-header";
import { HorizontalMenu } from "@lootlog/ui/components/horizontal-menu";
import { AccessState } from "@/components/common/access-state";
import { RouteTabLink } from "@/components/common/route-tab-link";
import { useSession } from "@/hooks/use-session";
import { useSignedInCatalogRequest } from "@/hooks/use-signed-in-catalog-request";
import { t } from "@/i18n/messages";
import { WikiPage } from "@/components/layout/wiki-page";
import { ErrorNotice } from "@lootlog/ui/components/error-notice";

const MODERATION_SECTIONS = [
  { to: "/moderation", labelKey: "moderation.tabs.reports" },
  { to: "/moderation/recordings", labelKey: "moderation.tabs.recordings" },
] as const;

export const Route = createFileRoute("/moderation")({
  component: ModerationRoute,
  head: () => ({
    meta: [
      { title: `${t("moderation.title")} | ${t("meta.title")}` },
      { name: "robots", content: "noindex" },
    ],
  }),
});

function ModerationRoute() {
  const { session, isPending } = useSession();
  const request = useSignedInCatalogRequest();

  const viewer = useCatalogReportsControllerGetViewer({
    query: { enabled: session !== null },
    request,
  });

  if (isPending || (session && viewer.isPending)) {
    return (
      <WikiPage>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </WikiPage>
    );
  }

  if (session && viewer.isError) {
    return (
      <WikiPage>
        <PortalPageHeader title={t("moderation.title")} />
        <ErrorNotice>{t("moderation.loadError")}</ErrorNotice>
      </WikiPage>
    );
  }

  if (!session || !viewer.data?.canModerate) {
    return (
      <AccessState
        isSignedIn={session !== null}
        signedOutDescription={t("moderation.signInRequired")}
        forbiddenDescription={t("moderation.moderatorsOnly")}
      />
    );
  }

  return (
    <WikiPage>
      <PortalPageHeader title={t("moderation.title")} />
      <HorizontalMenu
        aria-label={t("moderation.tabsLabel")}
        className="h-10 border-b border-border"
      >
        {MODERATION_SECTIONS.map(({ to, labelKey }) => (
          <li key={to}>
            <RouteTabLink
              to={to}
              activeOptions={{ exact: true }}
              resetScroll={false}
            >
              {t(labelKey)}
            </RouteTabLink>
          </li>
        ))}
      </HorizontalMenu>
      <Outlet />
    </WikiPage>
  );
}

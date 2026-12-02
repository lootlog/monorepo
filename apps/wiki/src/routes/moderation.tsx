import { createFileRoute } from "@tanstack/react-router";
import { useCatalogReportsControllerGetViewer } from "@lootlog/client/catalog";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { PortalPageHeader } from "@lootlog/ui/components/portal-page-header";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@lootlog/ui/components/tabs";
import { AccessState } from "@/components/common/access-state";
import { RecordingImport } from "@/components/recordings/recording-import";
import { ModerationQueue } from "@/components/reports/moderation-queue";
import { useSession } from "@/hooks/use-session";
import { useSignedInCatalogRequest } from "@/hooks/use-signed-in-catalog-request";
import { t } from "@/i18n/messages";
import { WikiPage } from "@/components/layout/wiki-page";
import { ErrorNotice } from "@lootlog/ui/components/error-notice";

const MODERATION_TABS = ["reports", "recordings"] as const;

type ModerationTab = (typeof MODERATION_TABS)[number];

const isModerationTab = (value: unknown): value is ModerationTab =>
  MODERATION_TABS.some((tab) => tab === value);

export const Route = createFileRoute("/moderation")({
  component: ModerationRoute,
  validateSearch: (search: { tab?: unknown }): { tab?: ModerationTab } =>
    isModerationTab(search.tab) && search.tab !== "reports"
      ? { tab: search.tab }
      : {},
  head: () => ({
    meta: [
      { title: `${t("moderation.title")} | ${t("meta.title")}` },
      { name: "robots", content: "noindex" },
    ],
  }),
});

function ModerationRoute() {
  const { tab = "reports" } = Route.useSearch();
  const navigate = Route.useNavigate();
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
      <Tabs
        value={tab}
        onValueChange={(next) => {
          if (!isModerationTab(next)) return;
          void navigate({
            search: next === "reports" ? {} : { tab: next },
            replace: true,
          });
        }}
        className="gap-6"
      >
        <TabsList variant="underline" aria-label={t("moderation.tabsLabel")}>
          {MODERATION_TABS.map((value) => (
            <TabsTrigger key={value} value={value}>
              {t(`moderation.tabs.${value}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="reports">
          <ModerationQueue />
        </TabsContent>
        <TabsContent value="recordings">
          <RecordingImport />
        </TabsContent>
      </Tabs>
    </WikiPage>
  );
}

import { createFileRoute, Outlet } from "@tanstack/react-router";
import { HorizontalMenu } from "@lootlog/ui/components/horizontal-menu";
import { PortalPageHeader } from "@lootlog/ui/components/portal-page-header";
import { RouteTabLink } from "@/components/common/route-tab-link";
import { EquipmentSetActions } from "@/components/equipment/equipment-set-actions";
import { EquipmentSetLayout } from "@/components/equipment/equipment-set-layout";
import { WikiPage } from "@/components/layout/wiki-page";
import { t } from "@/i18n/messages";
import { wikiPageHead } from "@/lib/link-preview";
import { WORKBENCH_LAYOUT } from "@/components/layout/wiki-layout-options";

export const Route = createFileRoute("/set/_editor")({
  component: SetEditorRoute,
  staticData: { wikiLayout: WORKBENCH_LAYOUT },
  head: () =>
    wikiPageHead({
      path: "/set",
      title: t("equipment.title"),
      description: t("setPage.description"),
      noindex: true,
    }),
});

const SET_SECTIONS = [
  { to: "/set", labelKey: "setPage.statsTab" },
  { to: "/set/skills", labelKey: "setPage.skillsTab" },
  { to: "/set/upgrade-cost", labelKey: "setPage.upgradeCostTab" },
  { to: "/set/sockets", labelKey: "setPage.socketsTab" },
] as const;

function SetEditorRoute() {
  return (
    <WikiPage>
      <PortalPageHeader
        title={t("equipment.title")}
        description={t("setPage.description")}
        actions={<EquipmentSetActions />}
      />
      <EquipmentSetLayout>
        <div className="flex flex-col gap-5">
          <HorizontalMenu
            aria-label={t("setPage.sections")}
            className="h-10 border-b border-border"
          >
            {SET_SECTIONS.map(({ to, labelKey }) => (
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
        </div>
      </EquipmentSetLayout>
    </WikiPage>
  );
}

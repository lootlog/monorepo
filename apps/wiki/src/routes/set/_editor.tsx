import { createFileRoute, Outlet } from "@tanstack/react-router";
import { FilterToolbar } from "@lootlog/ui/components/filter-toolbar";
import { PageTabs } from "@/components/common/page-tabs";
import { RouteTabLink } from "@/components/common/route-tab-link";
import { EquipmentSetActions } from "@/components/equipment/equipment-set-actions";
import { EquipmentSetLayout } from "@/components/equipment/equipment-set-layout";
import { TabbedPage } from "@/components/layout/tabbed-page";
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
    <TabbedPage
      tabs={
        <PageTabs label={t("setPage.sections")}>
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
        </PageTabs>
      }
    >
      <h1 className="sr-only">{t("equipment.title")}</h1>
      <FilterToolbar ariaLabel={t("setPage.actions")}>
        <EquipmentSetActions />
      </FilterToolbar>
      <EquipmentSetLayout>
        <Outlet />
      </EquipmentSetLayout>
    </TabbedPage>
  );
}

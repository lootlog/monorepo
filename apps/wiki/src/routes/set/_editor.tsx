import { createFileRoute, Outlet } from "@tanstack/react-router";
import { ChartNoAxesColumn, Coins, Gem, Sparkles, Swords } from "lucide-react";
import { EquipmentSetActions } from "@/components/equipment/equipment-set-actions";
import { EquipmentSetLayout } from "@/components/equipment/equipment-set-layout";
import { SetSectionLabel } from "@/components/equipment/set-section-label";
import { SetSectionLink } from "@/components/equipment/set-section-link";
import { SetSidebar } from "@/components/equipment/set-sidebar";
import { battleModeText } from "@/components/tactics/battle-mode-text";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { FIGHT_SET_ACTION_CLASS } from "@/components/fight/fight-set-action";
import { FightSetActions } from "@/components/fight/fight-set-actions";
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

const PREVIEW_SECTIONS = [
  {
    to: "/set",
    icon: ChartNoAxesColumn,
    titleKey: "setPage.statsTab",
    hintKey: "setPage.statsHint",
  },
  {
    to: "/set/upgrade-cost",
    icon: Coins,
    titleKey: "setPage.upgradeCostTab",
    hintKey: "setPage.upgradeCostHint",
  },
  {
    to: "/set/sockets",
    icon: Gem,
    titleKey: "setPage.socketsTab",
    hintKey: "setPage.socketsHint",
  },
] as const;

function SetEditorRoute() {
  const { set } = useEquipmentSet();

  return (
    <div className="-mx-4 flex min-w-0 flex-col [--page-column-top:var(--page-sticky-top)] md:-mx-6">
      <h1 className="sr-only">{t("equipment.title")}</h1>
      <EquipmentSetLayout
        sidebar={
          <SetSidebar
            label={t("setPage.sections")}
            sections={[
              {
                title: t("setPage.sectionsTitle"),
                links: (
                  <>
                    <li>
                      <SetSectionLink
                        to="/set/skills"
                        activeOptions={{ exact: true }}
                        resetScroll={false}
                      >
                        <SetSectionLabel
                          icon={Sparkles}
                          title={t("setPage.skillsTab")}
                          description={t("setPage.skillsHint")}
                        />
                      </SetSectionLink>
                    </li>
                    <li>
                      <SetSectionLink
                        to="/set/combat"
                        activeOptions={{ exact: true }}
                        resetScroll={false}
                      >
                        <SetSectionLabel
                          icon={Swords}
                          title={t("fightPage.combatTab")}
                          description={battleModeText(set.tactics)}
                        />
                      </SetSectionLink>
                    </li>
                  </>
                ),
              },
              {
                title: t("setPage.previewTitle"),
                links: PREVIEW_SECTIONS.map(
                  ({ to, icon, titleKey, hintKey }) => (
                    <li key={to}>
                      <SetSectionLink
                        to={to}
                        activeOptions={{ exact: true }}
                        resetScroll={false}
                      >
                        <SetSectionLabel
                          icon={icon}
                          title={t(titleKey)}
                          description={t(hintKey)}
                        />
                      </SetSectionLink>
                    </li>
                  ),
                ),
              },
            ]}
            actions={[
              {
                title: t("setPage.loadTitle"),
                buttons: <FightSetActions className={FIGHT_SET_ACTION_CLASS} />,
              },
              {
                title: t("setPage.actions"),
                buttons: (
                  <EquipmentSetActions
                    layout="sidebar"
                    className={FIGHT_SET_ACTION_CLASS}
                  />
                ),
              },
            ]}
          />
        }
      >
        <Outlet />
      </EquipmentSetLayout>
    </div>
  );
}

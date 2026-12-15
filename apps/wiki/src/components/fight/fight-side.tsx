import type { ReactNode } from "react";
import { ChartNoAxesColumn, Sparkles, Swords } from "lucide-react";
import { EquipmentSetLayout } from "@/components/equipment/equipment-set-layout";
import { SetSectionLabel } from "@/components/equipment/set-section-label";
import { SetSectionLink } from "@/components/equipment/set-section-link";
import { SetSidebar } from "@/components/equipment/set-sidebar";
import { battleModeText } from "@/components/tactics/battle-mode-text";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { t } from "@/i18n/messages";
import type { FightSide as FighterSide } from "@/lib/fight/fight-run";
import { FIGHT_SET_ACTION_CLASS } from "./fight-set-action";
import { FightSetActions } from "./fight-set-actions";
import { FightSideProfession } from "./fight-side-profession";

type FightSideProps = {
  side: FighterSide;
  children: ReactNode;
};

export function FightSide({ side, children }: FightSideProps) {
  const { set } = useEquipmentSet();
  const hasProfession = set.profession !== null;

  return (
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
                      to="/simulator/$side/skills"
                      params={{ side }}
                      activeOptions={{ exact: true }}
                      resetScroll={false}
                      disabled={!hasProfession}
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
                      to="/simulator/$side"
                      params={{ side }}
                      activeOptions={{ exact: true }}
                      resetScroll={false}
                      disabled={!hasProfession}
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
              links: (
                <li>
                  <SetSectionLink
                    to="/simulator/$side/stats"
                    params={{ side }}
                    activeOptions={{ exact: true }}
                    resetScroll={false}
                    disabled={!hasProfession}
                  >
                    <SetSectionLabel
                      icon={ChartNoAxesColumn}
                      title={t("setPage.statsTab")}
                      description={t("setPage.statsHint")}
                    />
                  </SetSectionLink>
                </li>
              ),
            },
          ]}
          actions={[
            {
              title: t("setPage.loadTitle"),
              buttons: <FightSetActions className={FIGHT_SET_ACTION_CLASS} />,
            },
          ]}
        />
      }
    >
      {hasProfession ? children : <FightSideProfession />}
    </EquipmentSetLayout>
  );
}

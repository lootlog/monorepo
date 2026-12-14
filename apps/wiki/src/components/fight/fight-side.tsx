import { useId } from "react";
import { cn } from "cn";
import { ChartNoAxesColumn, Sparkles, Swords } from "lucide-react";
import { OVERLINE_CLASS } from "@lootlog/ui/lib/overline";
import { FightSideSection } from "./fight-side-section";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@lootlog/ui/components/tabs";
import { EquipmentSetLayout } from "@/components/equipment/equipment-set-layout";
import { EquipmentSetStats } from "@/components/equipment/equipment-set-stats";
import { SetSkills } from "@/components/skills/set-skills";
import { battleModeText } from "@/components/tactics/battle-mode-text";
import { SetBattleMode } from "@/components/tactics/set-battle-mode";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { t } from "@/i18n/messages";
import type { Fighters } from "@/lib/fight/fight-run";
import { FightSideProfession } from "./fight-side-profession";
import { FightMasteryOptimizer } from "./fight-mastery-optimizer";

type FightSideProps = {
  fighters: Fighters | null;
  inputs: string;
};

export function FightSide({ fighters, inputs }: FightSideProps) {
  const sectionsId = useId();
  const { set } = useEquipmentSet();

  return (
    <Tabs
      defaultValue="combat"
      orientation="vertical"
      className="[--set-sticky-top:7.25rem]"
    >
      <EquipmentSetLayout
        sections={
          <div className="flex flex-col gap-2">
            <h2 id={sectionsId} className={OVERLINE_CLASS}>
              {t("fightPage.sectionsTitle")}
            </h2>
            <TabsList
              variant="vertical"
              aria-labelledby={sectionsId}
              className="gap-1"
            >
              <TabsTrigger
                value="skills"
                className="group/section"
                disabled={set.profession === null}
              >
                <FightSideSection
                  icon={Sparkles}
                  title={t("setPage.skillsTab")}
                  description={t("fightPage.skillsHint")}
                />
              </TabsTrigger>
              <TabsTrigger
                value="combat"
                className="group/section"
                disabled={set.profession === null}
              >
                <FightSideSection
                  icon={Swords}
                  title={t("fightPage.combatTab")}
                  description={battleModeText(set.tactics)}
                />
              </TabsTrigger>
              <span role="presentation" className={cn(OVERLINE_CLASS, "pt-2")}>
                {t("fightPage.previewTitle")}
              </span>
              <TabsTrigger
                value="stats"
                className="group/section"
                disabled={set.profession === null}
              >
                <FightSideSection
                  icon={ChartNoAxesColumn}
                  title={t("setPage.statsTab")}
                  description={t("fightPage.statsHint")}
                />
              </TabsTrigger>
            </TabsList>
          </div>
        }
      >
        {set.profession === null ? (
          <FightSideProfession />
        ) : (
          <div>
            <TabsContent value="skills">
              <SetSkills />
            </TabsContent>
            <TabsContent value="combat">
              <div className="flex flex-col gap-4">
                <SetBattleMode />
                {set.tactics.mode === "ai" ? null : (
                  <FightMasteryOptimizer fighters={fighters} inputs={inputs} />
                )}
              </div>
            </TabsContent>
            <TabsContent value="stats">
              <EquipmentSetStats />
            </TabsContent>
          </div>
        )}
      </EquipmentSetLayout>
    </Tabs>
  );
}

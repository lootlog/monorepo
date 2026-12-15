import { Link, linkOptions } from "@tanstack/react-router";
import { type ReactNode, useId } from "react";
import { cn } from "cn";
import { ChartNoAxesColumn, Sparkles, Swords } from "lucide-react";
import { OVERLINE_CLASS } from "@lootlog/ui/lib/overline";
import { EquipmentSetLayout } from "@/components/equipment/equipment-set-layout";
import { battleModeText } from "@/components/tactics/battle-mode-text";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { t } from "@/i18n/messages";
import type { FightSide as FighterSide } from "@/lib/fight/fight-run";
import { FIGHT_SET_ACTION_CLASS } from "./fight-set-action";
import { FightSetActions } from "./fight-set-actions";
import { FightSideProfession } from "./fight-side-profession";
import { FightSideSection } from "./fight-side-section";

const SECTION_CLASS =
  "group/section flex rounded-md px-3 py-2 text-left text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-[current=page]:bg-accent aria-[current=page]:text-foreground aria-disabled:pointer-events-none aria-disabled:opacity-50 motion-reduce:transition-none";

type FightSideProps = {
  side: FighterSide;
  children: ReactNode;
};

export function FightSide({ side, children }: FightSideProps) {
  const sectionsId = useId();
  const actionsId = useId();
  const { set } = useEquipmentSet();
  const hasProfession = set.profession !== null;

  const controls = [
    {
      link: linkOptions({
        to: "/simulator/$side/skills",
        params: { side },
      }),
      icon: Sparkles,
      title: t("setPage.skillsTab"),
      description: t("fightPage.skillsHint"),
    },
    {
      link: linkOptions({ to: "/simulator/$side", params: { side } }),
      icon: Swords,
      title: t("fightPage.combatTab"),
      description: battleModeText(set.tactics),
    },
  ];

  const previews = [
    {
      link: linkOptions({
        to: "/simulator/$side/stats",
        params: { side },
      }),
      icon: ChartNoAxesColumn,
      title: t("setPage.statsTab"),
      description: t("fightPage.statsHint"),
    },
  ];

  const sectionLink = ({
    link,
    ...section
  }: (typeof controls)[number] | (typeof previews)[number]) => (
    <li key={link.to}>
      {hasProfession ? (
        <Link
          {...link}
          activeOptions={{ exact: true }}
          resetScroll={false}
          className={SECTION_CLASS}
        >
          <FightSideSection {...section} />
        </Link>
      ) : (
        <span aria-disabled="true" className={SECTION_CLASS}>
          <FightSideSection {...section} />
        </span>
      )}
    </li>
  );

  return (
    <EquipmentSetLayout
      sections={
        <div className="flex flex-col gap-3">
          <nav aria-labelledby={sectionsId} className="flex flex-col gap-2">
            <h2 id={sectionsId} className={OVERLINE_CLASS}>
              {t("fightPage.sectionsTitle")}
            </h2>
            <ul className="flex flex-col gap-1">
              {controls.map(sectionLink)}
              <li role="presentation" className={cn(OVERLINE_CLASS, "pt-2")}>
                {t("fightPage.previewTitle")}
              </li>
              {previews.map(sectionLink)}
            </ul>
          </nav>
          <div
            role="group"
            aria-labelledby={actionsId}
            className="flex flex-col gap-0.5 border-t border-border/70 pt-3"
          >
            <h2 id={actionsId} className={cn(OVERLINE_CLASS, "pb-1.5")}>
              {t("fightPage.loadTitle")}
            </h2>
            <FightSetActions className={FIGHT_SET_ACTION_CLASS} />
          </div>
        </div>
      }
    >
      {hasProfession ? children : <FightSideProfession />}
    </EquipmentSetLayout>
  );
}

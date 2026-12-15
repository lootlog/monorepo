import { t } from "@/i18n/messages";
import { characterStats } from "@/lib/character-stats";
import {
  CHARACTER_STAT_SECTIONS,
  characterStatLineValues,
} from "@/lib/character-stat-lines";
import { damageTypeStyle } from "@/lib/damage-types";
import type { Profession } from "@lootlog/domain/equipment-set";
import {
  SKILL_STATS,
  type SkillBonuses,
  skillStatValue,
} from "@/lib/skills/skill-stats";
import { skillPlanLevel } from "@/lib/skills/skill-tree";
import { DefenceChanceDetail } from "./defence-chance-detail";
import { EquipmentLegendaryBonuses } from "./equipment-legendary-bonuses";
import { EquipmentStatRow } from "./equipment-stat-row";
import { EquipmentStatSection } from "./equipment-stat-section";

type CharacterStatsWindowProps = {
  profession: Profession;
  level: number | null;
  wornItems: ReadonlyArray<{ item: { type: string | null; stat: string } }>;
  skills: SkillBonuses;
  isLoaded: boolean;
};

const SECTION_COLUMNS = [
  ["basic", "power", "skills"],
  ["attack"],
  ["defence"],
] as const;

export function CharacterStatsWindow({
  profession,
  level,
  wornItems,
  skills,
  isLoaded,
}: CharacterStatsWindowProps) {
  const stats = characterStats(
    profession,
    skillPlanLevel(level),
    wornItems,
    skills,
  );

  const skillRows = SKILL_STATS.map((stat) => ({
    stat,
    total: skillStatValue(skills, stat),
  }));

  const renderSection = (id: (typeof SECTION_COLUMNS)[number][number]) => {
    if (id === "skills") {
      return (
        <EquipmentStatSection
          key={id}
          id="character-stats-skills"
          title={t("setStats.sections.skills")}
          hidden={skillRows.every(({ total }) => total === undefined)}
        >
          {skillRows.map(({ stat, total }) => (
            <EquipmentStatRow
              key={stat.id}
              label={t(`setStats.skillStats.${stat.id}`)}
              unit={stat.unit ?? ""}
              total={total}
              isLoaded={isLoaded}
            />
          ))}
        </EquipmentStatSection>
      );
    }

    const lines =
      CHARACTER_STAT_SECTIONS.find((section) => section.id === id)?.lines ?? [];

    return (
      <EquipmentStatSection
        key={id}
        id={`character-stats-${id}`}
        title={t(`setStats.sections.${id}`)}
        hidden={false}
      >
        {lines.map((line) => {
          const { value, max, chance } = characterStatLineValues(stats, line);
          const isShown = line.always || value !== 0 || max !== 0;

          return (
            <EquipmentStatRow
              key={line.id}
              label={t(`character.stats.${line.id}`)}
              labelClassName={
                line.element && damageTypeStyle(line.element)?.className
              }
              unit={line.unit ?? ""}
              total={isShown ? value : undefined}
              rangeMax={max === value ? undefined : max}
              detail={
                chance ? (
                  <DefenceChanceDetail
                    kind={line.id === "blockPoints" ? "block" : "evade"}
                    chance={chance.value}
                    beforeCap={chance.beforeCap}
                  />
                ) : undefined
              }
              isLoaded={isLoaded}
            />
          );
        })}
      </EquipmentStatSection>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <EquipmentLegendaryBonuses
        wornItems={wornItems}
        stats={stats}
        level={skillPlanLevel(level)}
      />
      <p className="text-xs text-pretty text-muted-foreground">
        {level === null
          ? `${t("character.hint")} ${t("character.assumedLevel")}`
          : t("character.hint")}
      </p>
      <div className="grid items-start gap-x-8 gap-y-5 @lg:grid-cols-2 @lg:gap-3 @[54rem]:grid-cols-3">
        {SECTION_COLUMNS.map((column) => (
          <div
            key={column.join()}
            className="flex min-w-0 flex-col gap-5 @lg:gap-3"
          >
            {column.map(renderSection)}
          </div>
        ))}
      </div>
    </div>
  );
}

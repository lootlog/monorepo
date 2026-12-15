import { DisplayItemRarity } from "@lootlog/domain/item-rarity";
import { formatNumber } from "@lootlog/domain/locale";
import { ItemStatLine } from "@lootlog/ui/components/item-stat-line";
import { LEGENDARY_BONUS_NAMES } from "@lootlog/ui/components/item-stat-utils";
import {
  ITEM_RARITY_STYLES,
  LOOT_RARITY_SURFACE_CLASS,
} from "@lootlog/ui/lib/item-rarity-colors";
import { OVERLINE_CLASS } from "@lootlog/ui/lib/overline";
import { cn } from "cn";
import { Hint } from "@/components/common/hint";
import { t } from "@/i18n/messages";
import {
  ANGUISH_TURNS,
  HOLY_TOUCH_TURNS,
  holyTouchHeal,
  isCalculableLegendaryBonus,
  LAST_HEAL_THRESHOLD,
  LEGENDARY_BONUS_PARAMETERS,
  wornLegendaryBonuses,
} from "@/lib/calculators";
import { formatPercent } from "@/lib/calculator-format";
import type { CharacterStats } from "@/lib/character-stats";
import {
  type FighterItem,
  legendaryBonuses,
} from "@/lib/fight/fighter-profile";
import { legendaryBonusIcon } from "@/lib/legendary-bonuses";

const LEGENDARY_LABEL_CLASS =
  ITEM_RARITY_STYLES[DisplayItemRarity.LEGENDARY].label;

type EquipmentLegendaryBonusesProps = {
  wornItems: readonly FighterItem[];
  stats: CharacterStats;
  level: number;
};

type BonusFigures = {
  value?: string;
  label: string;
  effect?: string;
  descriptionValue?: number;
};

export function EquipmentLegendaryBonuses({
  wornItems,
  stats,
  level,
}: EquipmentLegendaryBonusesProps) {
  const legendary = legendaryBonuses(wornItems, stats, level);

  const bonuses = wornLegendaryBonuses(
    wornItems.map(({ item }) => item.stat),
    level,
  ).flatMap((bonus) => {
    const name = LEGENDARY_BONUS_NAMES.find((known) => known === bonus.name);

    return name ? [{ ...bonus, name }] : [];
  });

  if (bonuses.length === 0) return null;

  const healthAt = (share: number) =>
    formatNumber(Math.round((share / 100) * stats.hp));

  const figuresOf = (name: string, value: number | undefined): BonusFigures => {
    const percentFigures =
      isCalculableLegendaryBonus(name) && value !== undefined
        ? {
            value: formatPercent(value),
            label: t(
              `calculators.legendary.parameter.${LEGENDARY_BONUS_PARAMETERS[name]}`,
            ),
            descriptionValue: Math.round(value * 100) / 100,
          }
        : undefined;

    if (name === "lastheal" && legendary.lastheal) {
      const { min, max } = legendary.lastheal;

      return {
        value:
          min === max
            ? formatPercent(min)
            : `${formatNumber(min)}–${formatPercent(max)}`,
        label: t("setStats.legendaryEffect.lastHealLabel", {
          threshold: LAST_HEAL_THRESHOLD,
        }),
        effect: t("setStats.legendaryEffect.lastHeal", {
          health:
            min === max ? healthAt(min) : `${healthAt(min)}–${healthAt(max)}`,
        }),
        descriptionValue: LAST_HEAL_THRESHOLD,
      };
    }

    if (name === "holytouch" && percentFigures) {
      return {
        ...percentFigures,
        effect: t("setStats.legendaryEffect.holyTouch", {
          heal: formatNumber(holyTouchHeal(stats.hp)),
          turns: HOLY_TOUCH_TURNS,
        }),
      };
    }

    if (name === "anguish" && percentFigures && legendary.anguish.damage > 0) {
      return {
        ...percentFigures,
        effect: t("setStats.legendaryEffect.anguish", {
          damage: formatNumber(legendary.anguish.damage),
          turns: ANGUISH_TURNS,
        }),
      };
    }

    return percentFigures ?? { label: t("setStats.legendaryNoValue") };
  };

  return (
    <section
      aria-labelledby="set-stats-legendary"
      className="flex flex-col gap-2"
    >
      <h3 id="set-stats-legendary" className={OVERLINE_CLASS}>
        {t("setStats.sections.legendary")}
      </h3>
      <ul className="grid gap-2 @md:grid-cols-2 @[54rem]:grid-cols-3 @[72rem]:grid-cols-4">
        {bonuses.map(({ name, items, value, isWeakened }) => {
          const Icon = legendaryBonusIcon(name);

          const figures = figuresOf(name, value);

          return (
            <li key={name} className="flex">
              <Hint
                className="max-w-80 text-pretty"
                label={
                  figures.descriptionValue === undefined ? undefined : (
                    <ItemStatLine
                      displayValue={{
                        key: `legbon.${name}`,
                        value: figures.descriptionValue,
                      }}
                    />
                  )
                }
              >
                <div
                  tabIndex={
                    figures.descriptionValue === undefined ? undefined : 0
                  }
                  className={cn(
                    "flex min-w-0 flex-1 items-center gap-3 rounded-control border border-orange-600/30 px-3 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    LOOT_RARITY_SURFACE_CLASS[DisplayItemRarity.LEGENDARY],
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-orange-600/15 text-orange-400 ring-1 ring-orange-600/30"
                  >
                    <Icon className="size-4.5" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span
                      className={cn(
                        "flex min-w-0 items-baseline gap-1.5 text-[0.8125rem] font-semibold",
                        LEGENDARY_LABEL_CLASS,
                      )}
                    >
                      <span className="truncate">
                        {t(`legendaryBonus.${name}`)}
                      </span>
                      {items > 1 ? (
                        <span className="shrink-0 rounded-sm bg-orange-600/20 px-1 text-[0.6875rem] tabular-nums">
                          {t("setStats.legendaryItems", { count: items })}
                        </span>
                      ) : null}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {figures.label}
                      {isWeakened ? (
                        <span className="text-amber-400">
                          {` · ${t("setStats.legendaryWeakened")}`}
                        </span>
                      ) : null}
                    </span>
                    {figures.effect === undefined ? null : (
                      <span className="truncate text-xs font-medium text-foreground/90 tabular-nums">
                        {figures.effect}
                      </span>
                    )}
                  </span>
                  {figures.value === undefined ? null : (
                    <span className="shrink-0 text-lg font-semibold text-foreground tabular-nums">
                      {figures.value}
                    </span>
                  )}
                </div>
              </Hint>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

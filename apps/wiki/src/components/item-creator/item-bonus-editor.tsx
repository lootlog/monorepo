import { type ReactNode, useId } from "react";
import {
  type BonusKey,
  type CreatedItem,
  findItemCreationIssues,
  standardBonusAmount,
} from "@lootlog/domain/item-creation";
import { parseItemStatEntries } from "@lootlog/domain/item-stat";
import { ItemStatLine } from "@lootlog/ui/components/item-stat-line";
import { mapStatsToDisplaySections } from "@lootlog/ui/components/item-stat-utils";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardContent } from "@lootlog/ui/components/section-card-content";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { t } from "@/i18n/messages";
import { bonusElementStyle } from "@/lib/damage-types";
import {
  bonusEngineName,
  TEST_ITEM_BONUS_GROUPS,
} from "@/lib/test-item-bonus-groups";
import { withBonus } from "@/lib/test-items";
import { ItemBonusRow } from "./item-bonus-row";
import { ItemCreatorSources } from "./item-creator-sources";
import { cn } from "cn";
import { OVERLINE_CLASS } from "@lootlog/ui/lib/overline";

type ItemBonusEditorProps = {
  item: CreatedItem;
  stat: string;
  engineNames: boolean;
  allowNonstandard: boolean;
  actions: ReactNode;
  onChange: (item: CreatedItem) => void;
};

export function ItemBonusEditor({
  item,
  stat,
  engineNames,
  allowNonstandard,
  actions,
  onChange,
}: ItemBonusEditorProps) {
  const id = useId();
  const { outOfRange, unusedDamageType } = findItemCreationIssues(item);

  const labelOf = (key: BonusKey) =>
    engineNames ? bonusEngineName(key) : t(`itemCreator.bonusLabels.${key}`);

  const lines = new Map(
    mapStatsToDisplaySections(parseItemStatEntries(stat))
      .flatMap(({ values }) => values)
      .map((value) => [value.key, value] as const),
  );

  const lineOf = (key: string) => {
    const line = lines.get(key);

    return line ? <ItemStatLine displayValue={line} /> : null;
  };

  const allowedAmount = (key: BonusKey, wanted: number) =>
    allowNonstandard ? wanted : standardBonusAmount(item, key, wanted);

  const canSet = (key: BonusKey, wanted: number) =>
    allowedAmount(key, wanted) === wanted;

  const notes = [
    ...(outOfRange.length > 0
      ? [
          t("itemCreator.outOfRange", {
            stats: outOfRange.map(labelOf).join(", "),
          }),
        ]
      : []),
    ...(unusedDamageType && item.damageType
      ? [
          t("itemCreator.unusedDamageType", {
            type: t(`itemCreator.damageTypes.${item.damageType}`),
          }),
        ]
      : []),
  ];

  return (
    <SectionCard variant="band" aria-labelledby={`${id}-title`}>
      <SectionCardHeader
        variant="band"
        id={`${id}-title`}
        title={t("itemCreator.bonuses")}
        actions={actions}
        description={
          notes.length > 0 ? (
            <span role="alert" className="text-destructive">
              {notes.join(" ")}
            </span>
          ) : undefined
        }
      />
      <SectionCardContent
        variant="band"
        className="columns-1 gap-x-4 md:columns-2 min-[110rem]:columns-3"
      >
        {TEST_ITEM_BONUS_GROUPS.map((group) => (
          <fieldset
            key={group.id}
            className="mb-3 flex break-inside-avoid flex-col"
          >
            <legend className={cn("mb-1 px-1.5", OVERLINE_CLASS)}>
              {t(`itemCreator.groups.${group.id}`)}
            </legend>
            {group.keys.map((key) => (
              <ItemBonusRow
                key={key}
                bonus={key}
                label={labelOf(key)}
                amount={item.bonuses[key] ?? 0}
                value={lineOf(key)}
                isOutOfRange={outOfRange.includes(key)}
                labelClassName={bonusElementStyle(key)?.className}
                canDecrease={canSet(key, (item.bonuses[key] ?? 0) - 1)}
                canIncrease={canSet(key, (item.bonuses[key] ?? 0) + 1)}
                onChange={(amount) =>
                  onChange(withBonus(item, key, allowedAmount(key, amount)))
                }
              />
            ))}
          </fieldset>
        ))}
      </SectionCardContent>
      <ItemCreatorSources />
    </SectionCard>
  );
}

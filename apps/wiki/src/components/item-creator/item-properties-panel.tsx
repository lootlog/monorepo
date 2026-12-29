import { useId } from "react";
import {
  canBeFolded,
  CREATED_ITEM_RARITIES,
  CREATED_ITEM_TYPES,
  type CreatedItem,
  damageTypesOf,
  hasNativeDefence,
  LEGENDARY_BONUSES,
  NATIVE_RESISTANCES,
  nativeResistanceOf,
} from "@lootlog/domain/item-creation";
import { PROFESSION_ORDER } from "@lootlog/domain/profession";
import { resolveItemRarity } from "@lootlog/domain/item-rarity";
import { Input } from "@lootlog/ui/components/input";
import { Checkbox } from "@lootlog/ui/components/checkbox";
import { ItemImage } from "@lootlog/ui/components/item-image";
import { Label } from "@lootlog/ui/components/label";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardContent } from "@lootlog/ui/components/section-card-content";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@lootlog/ui/components/toggle-group";
import { ITEM_RARITY_STYLES } from "@lootlog/ui/lib/item-rarity-colors";
import { cn } from "cn";
import { t } from "@/i18n/messages";
import { bonusElementStyle, damageTypeStyle } from "@/lib/damage-types";
import { MAX_CHARACTER_LEVEL } from "@lootlog/domain/equipment-set";
import { ITEM_TILE_LABELS } from "@/lib/item-options";
import {
  findTestItemDraftIssues,
  type TestItemDraft,
  testItemIcon,
} from "@/lib/test-items";
import { ItemPropertySelect } from "./item-property-select";
import { Hint } from "@/components/common/hint";

const TYPE_OPTIONS = CREATED_ITEM_TYPES.map((type) => ({
  value: type,
  label: ITEM_TILE_LABELS.type[type] ?? type,
}));

const RARITY_OPTIONS = CREATED_ITEM_RARITIES.map((rarity) => ({
  value: rarity,
  label: ITEM_TILE_LABELS.rarity[rarity] ?? rarity,
  className: ITEM_RARITY_STYLES[rarity].label,
}));

const NONE = "none";

type ItemPropertiesPanelProps = {
  draft: TestItemDraft;
  engineNames: boolean;
  onChange: (draft: TestItemDraft) => void;
};

export function ItemPropertiesPanel({
  draft,
  engineNames,
  onChange,
}: ItemPropertiesPanelProps) {
  const id = useId();
  const { item } = draft;
  const issues = findTestItemDraftIssues(draft);
  const damageTypes = damageTypesOf(item.type);

  const changeItem = (patch: Partial<CreatedItem>) =>
    onChange({ ...draft, item: { ...item, ...patch } });

  const isFolded = item.origin === "folded" && canBeFolded(item.type);

  const hasSideSelect = damageTypes.length > 0 || hasNativeDefence(item.type);

  const levelResistance = nativeResistanceOf({
    ...item,
    nativeResistance: null,
  });

  return (
    <SectionCard variant="band" aria-labelledby={`${id}-title`}>
      <SectionCardHeader
        variant="band"
        id={`${id}-title`}
        title={t("itemCreator.item")}
      />
      <SectionCardContent
        variant="band"
        className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-6"
      >
        <div className="col-span-2 flex min-w-0 flex-col gap-1.5 sm:col-span-3">
          <Label htmlFor={`${id}-name`}>{t("itemCreator.name")}</Label>
          <Input
            id={`${id}-name`}
            value={draft.name}
            aria-invalid={issues.includes("name")}
            size="sm"
            onChange={(event) =>
              onChange({ ...draft, name: event.target.value })
            }
          />
        </div>

        <div className="col-span-2 flex min-w-0 flex-col gap-1.5 sm:col-span-3">
          <Label htmlFor={`${id}-icon`}>{t("itemCreator.icon")}</Label>
          <div className="flex items-center gap-2">
            <ItemImage
              icon={testItemIcon(draft.icon, item.type)}
              rarity={resolveItemRarity(item.rarity)}
              className="shrink-0"
            />
            <Input
              id={`${id}-icon`}
              value={draft.icon}
              placeholder={t("itemCreator.iconPlaceholder")}
              spellCheck={false}
              autoComplete="off"
              size="sm"
              aria-describedby={`${id}-icon-hint`}
              className="font-mono text-xs"
              onChange={(event) =>
                onChange({ ...draft, icon: event.target.value })
              }
            />
          </div>
          <p id={`${id}-icon-hint`} className="text-xs text-muted-foreground">
            {t("itemCreator.iconHint")}
          </p>
        </div>

        <ItemPropertySelect
          className="col-span-2"
          label={t("itemCreator.type")}
          value={item.type}
          options={TYPE_OPTIONS}
          onChange={(next) => {
            const type = CREATED_ITEM_TYPES.find((value) => value === next);

            if (type) changeItem({ type });
          }}
        />

        <ItemPropertySelect
          className="sm:col-span-2"
          label={t("itemCreator.rarity")}
          value={item.rarity}
          options={RARITY_OPTIONS}
          onChange={(next) => {
            const rarity = CREATED_ITEM_RARITIES.find(
              (value) => value === next,
            );

            if (rarity) changeItem({ rarity });
          }}
        />

        <div className="flex min-w-0 flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor={`${id}-level`}>{t("itemCreator.level")}</Label>
          <Input
            id={`${id}-level`}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_CHARACTER_LEVEL}
            value={Number.isNaN(item.level) ? "" : String(item.level)}
            aria-invalid={issues.includes("lvl")}
            size="sm"
            className="tabular-nums"
            onChange={(event) =>
              changeItem({
                level:
                  event.target.value === ""
                    ? Number.NaN
                    : Number(event.target.value),
              })
            }
          />
        </div>

        <div className="col-span-2 flex min-w-0 flex-col gap-1.5 sm:col-span-3">
          <Label id={`${id}-professions`}>{t("itemCreator.professions")}</Label>
          <ToggleGroup
            aria-labelledby={`${id}-professions`}
            multiple
            variant="outline"
            size="sm"
            spacing={1}
            className="w-full"
            value={[...item.professions]}
            onValueChange={(professions) =>
              changeItem({ professions: professions.join("") })
            }
          >
            {PROFESSION_ORDER.map((profession) => (
              <Hint
                key={profession}
                label={t(`filters.professions.${profession}`)}
              >
                <ToggleGroupItem
                  value={profession}
                  aria-label={t(`filters.professions.${profession}`)}
                  className="flex-1 uppercase"
                >
                  {profession}
                </ToggleGroupItem>
              </Hint>
            ))}
          </ToggleGroup>
        </div>

        <ItemPropertySelect
          className="col-span-2 sm:col-span-3"
          label={t("itemCreator.legendaryBonus")}
          value={item.legendaryBonus ?? NONE}
          options={[
            { value: NONE, label: t("itemCreator.noLegendaryBonus") },
            ...LEGENDARY_BONUSES.map((bonus) => ({
              value: bonus,
              label: engineNames ? bonus : t(`legendaryBonus.${bonus}`),
            })),
          ]}
          onChange={(next) =>
            changeItem({
              legendaryBonus:
                LEGENDARY_BONUSES.find((bonus) => bonus === next) ?? null,
            })
          }
        />

        {damageTypes.length > 0 ? (
          <ItemPropertySelect
            className="col-span-2 sm:col-span-3"
            label={t("itemCreator.damageType")}
            value={item.damageType ?? NONE}
            options={[
              { value: NONE, label: t("itemCreator.damageTypes.none") },
              ...damageTypes.map((type) => ({
                value: type,
                label: engineNames
                  ? type
                  : t(`itemCreator.damageTypes.${type}`),
                className: damageTypeStyle(type)?.className,
              })),
            ]}
            onChange={(next) =>
              changeItem({
                damageType: damageTypes.find((type) => type === next) ?? null,
              })
            }
          />
        ) : null}

        {hasNativeDefence(item.type) ? (
          <ItemPropertySelect
            className="col-span-2 sm:col-span-3"
            label={t("itemCreator.nativeResistance")}
            value={item.nativeResistance ?? NONE}
            options={[
              {
                value: NONE,
                label: t("itemCreator.nativeResistanceByLevel", {
                  resistance: t(`itemCreator.resistances.${levelResistance}`),
                }),
              },
              ...NATIVE_RESISTANCES.map((resistance) => ({
                value: resistance,
                label: t(`itemCreator.resistances.${resistance}`),
                className: bonusElementStyle(resistance)?.className,
              })),
            ]}
            onChange={(next) =>
              changeItem({
                nativeResistance:
                  NATIVE_RESISTANCES.find((value) => value === next) ?? null,
              })
            }
          />
        ) : null}

        <div
          className={cn(
            "col-span-2 flex min-w-0 flex-col justify-center gap-2.5",
            hasSideSelect ? "sm:col-span-3 sm:pt-5" : "sm:col-span-6",
          )}
        >
          <div className="flex items-start gap-2">
            <Checkbox
              id={`${id}-reward`}
              checked={item.origin === "reward"}
              disabled={isFolded}
              onCheckedChange={(checked) =>
                changeItem({ origin: checked === true ? "reward" : "standard" })
              }
            />
            <Label
              htmlFor={`${id}-reward`}
              className="leading-tight font-normal"
            >
              {t("itemCreator.rewardBonus")}
            </Label>
          </div>
          {canBeFolded(item.type) ? (
            <div className="flex items-start gap-2">
              <Checkbox
                id={`${id}-folded`}
                checked={isFolded}
                onCheckedChange={(checked) =>
                  changeItem({
                    origin: checked === true ? "folded" : "standard",
                  })
                }
              />
              <Label
                htmlFor={`${id}-folded`}
                className="leading-tight font-normal"
              >
                {t("itemCreator.foldedArmor")}
              </Label>
            </div>
          ) : null}
        </div>
      </SectionCardContent>
    </SectionCard>
  );
}

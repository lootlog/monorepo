import { useId } from "react";
import type { BingoBoardDetailResponseDtoTilesItemCondition } from "@lootlog/client/main";
import { BINGO_LOOT_RARITIES, BINGO_NPC_TYPES } from "@lootlog/schema/bingo";
import type { NpcTypeEnum } from "@lootlog/schema/npc-type";
import { Button } from "@lootlog/ui/components/button";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { Switch } from "@lootlog/ui/components/switch";
import { xor } from "es-toolkit";
import { useTranslation } from "react-i18next";

import { BingoLevelRange } from "./bingo-level-range";

type BingoConditionFieldsProps = {
  readonly condition: BingoBoardDetailResponseDtoTilesItemCondition;
  readonly onChange: (
    next: BingoBoardDetailResponseDtoTilesItemCondition,
  ) => void;
};

export const BingoConditionFields = ({
  condition,
  onChange,
}: BingoConditionFieldsProps) => {
  const { t } = useTranslation();
  const fieldId = useId();

  if (condition.kind === "MANUAL") return null;

  if (condition.kind === "LOOT" || condition.kind === "KILL") {
    const loot = condition.kind === "LOOT" ? condition : null;

    const toggleNpcType = (npcType: NpcTypeEnum) =>
      onChange({ ...condition, npcTypes: xor(condition.npcTypes, [npcType]) });

    return (
      <div className="space-y-4 rounded-lg border border-border/70 bg-muted/20 p-3.5">
        {loot && (
          <div className="space-y-2">
            <Label id={`${fieldId}-rarities`}>
              {t("bingo.tileEditor.rarities")}
            </Label>
            <div
              role="group"
              aria-labelledby={`${fieldId}-rarities`}
              className="flex flex-wrap gap-1.5"
            >
              {BINGO_LOOT_RARITIES.map((rarity) => (
                <Button
                  key={rarity}
                  aria-pressed={loot.rarities.includes(rarity)}
                  type="button"
                  size="sm"
                  variant={
                    loot.rarities.includes(rarity) ? "default" : "outline"
                  }
                  onClick={() =>
                    onChange({
                      ...loot,
                      rarities: xor(loot.rarities, [rarity]),
                    })
                  }
                >
                  {t(`itemRarity.${rarity}`, { defaultValue: rarity })}
                </Button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <Label id={`${fieldId}-npcTypes`}>
            {t("bingo.tileEditor.npcTypes")}
          </Label>
          <div
            role="group"
            aria-labelledby={`${fieldId}-npcTypes`}
            className="flex flex-wrap gap-1.5"
          >
            {BINGO_NPC_TYPES.map((npcType) => (
              <Button
                key={npcType}
                aria-pressed={condition.npcTypes.includes(npcType)}
                type="button"
                size="sm"
                variant={
                  condition.npcTypes.includes(npcType) ? "default" : "outline"
                }
                onClick={() => toggleNpcType(npcType)}
              >
                {t(`npcType.${npcType}`, { defaultValue: npcType })}
              </Button>
            ))}
          </div>
        </div>

        <div className={loot ? "grid gap-3 sm:grid-cols-2" : undefined}>
          <div className="space-y-1.5">
            <Label htmlFor={`${fieldId}-npcNamePattern`}>
              {t("bingo.tileEditor.npcNamePattern")}
            </Label>
            <Input
              id={`${fieldId}-npcNamePattern`}
              value={condition.npcNamePattern ?? ""}
              onChange={(event) =>
                onChange({
                  ...condition,
                  npcNamePattern: event.target.value || null,
                })
              }
              placeholder={t("bingo.tileEditor.npcNamePlaceholder")}
            />
          </div>
          {loot && (
            <div className="space-y-1.5">
              <Label htmlFor={`${fieldId}-itemNamePattern`}>
                {t("bingo.tileEditor.itemNamePattern")}
              </Label>
              <Input
                id={`${fieldId}-itemNamePattern`}
                value={loot.itemNamePattern ?? ""}
                onChange={(event) =>
                  onChange({
                    ...loot,
                    itemNamePattern: event.target.value || null,
                  })
                }
                placeholder={t("bingo.tileEditor.itemNamePlaceholder")}
              />
            </div>
          )}
        </div>

        <BingoLevelRange
          minimum={condition.minNpcLvl}
          maximum={condition.maxNpcLvl}
          onMinimumChange={(minNpcLvl) => onChange({ ...condition, minNpcLvl })}
          onMaximumChange={(maxNpcLvl) => onChange({ ...condition, maxNpcLvl })}
        />
      </div>
    );
  }

  if (condition.kind === "HERO_SIGHTING") {
    return (
      <div className="space-y-4 rounded-lg border border-border/70 bg-muted/20 p-3.5">
        <div className="space-y-1.5">
          <Label htmlFor={`${fieldId}-heroNamePattern`}>
            {t("bingo.tileEditor.heroNamePattern")}
          </Label>
          <Input
            id={`${fieldId}-heroNamePattern`}
            value={condition.heroNamePattern ?? ""}
            onChange={(event) =>
              onChange({
                ...condition,
                heroNamePattern: event.target.value || null,
              })
            }
            placeholder={t("bingo.tileEditor.heroNamePlaceholder")}
          />
        </div>
        <BingoLevelRange
          minimum={condition.minHeroLvl}
          maximum={condition.maxHeroLvl}
          onMinimumChange={(minHeroLvl) =>
            onChange({ ...condition, minHeroLvl })
          }
          onMaximumChange={(maxHeroLvl) =>
            onChange({ ...condition, maxHeroLvl })
          }
        />
        <p className="text-xs text-muted-foreground">
          {t("bingo.tileEditor.heroSightingHint")}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-lg border border-border/70 bg-muted/20 p-3.5">
      <div className="space-y-2">
        <Label id={`${fieldId}-battleMetric`}>
          {t("bingo.tileEditor.battleMetric")}
        </Label>
        <div
          role="group"
          aria-labelledby={`${fieldId}-battleMetric`}
          className="flex flex-wrap gap-1.5"
        >
          {(["WIN_STREAK", "WINS"] as const).map((metric) => (
            <Button
              key={metric}
              aria-pressed={condition.metric === metric}
              type="button"
              size="sm"
              variant={condition.metric === metric ? "default" : "outline"}
              onClick={() => onChange({ ...condition, metric })}
            >
              {t(`bingo.battleMetric.${metric}`)}
            </Button>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={`${fieldId}-matchmakingOnly`} className="text-sm">
          {t("bingo.tileEditor.matchmakingOnly")}
        </Label>
        <Switch
          id={`${fieldId}-matchmakingOnly`}
          checked={condition.matchmakingOnly}
          onCheckedChange={(matchmakingOnly) =>
            onChange({ ...condition, matchmakingOnly })
          }
        />
      </div>
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={`${fieldId}-excludeFlee`} className="text-sm">
          {t("bingo.tileEditor.excludeFlee")}
        </Label>
        <Switch
          id={`${fieldId}-excludeFlee`}
          checked={condition.excludeFlee}
          onCheckedChange={(excludeFlee) =>
            onChange({ ...condition, excludeFlee })
          }
        />
      </div>
    </div>
  );
};

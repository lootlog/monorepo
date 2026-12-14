import { Sparkles, Square } from "lucide-react";
import { formatNumber } from "@lootlog/domain/locale";
import { Button } from "@lootlog/ui/components/button";
import { LabeledSwitch } from "@lootlog/ui/components/labeled-switch";
import { Progress } from "@lootlog/ui/components/progress";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardContent } from "@lootlog/ui/components/section-card-content";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@lootlog/ui/components/toggle-group";
import { UpgradeSelect } from "@/components/common/upgrade-select";
import { FightRunsSelect } from "@/components/fight/fight-runs-select";
import { FightStarterSelect } from "@/components/fight/fight-starter-select";
import { t } from "@/i18n/messages";
import { BUILD_SLOTS } from "@/lib/build-finder/build-pool";
import type {
  BuildRunProgress,
  BuildSettings,
} from "@/lib/build-finder/build-run";
import { BUILD_RUN_OPTIONS } from "@/lib/build-finder/build-search";
import type { FightSide } from "@/lib/fight/fight-run";
import { RARITY_OPTIONS } from "@/lib/item-options";
import { BOSS_OPTIONS } from "@/lib/items-search";
import { BuildOptionGroup } from "./build-option-group";
import { BuildOptionToggles } from "./build-option-toggles";

const BUILD_SIDES = ["mine", "opponent"] as const satisfies FightSide[];

const BUILD_RIVALS = ["opponent", "references"] as const;

export type BuildRival = (typeof BUILD_RIVALS)[number];

type BuildFinderOptionsProps = {
  side: FightSide;
  onSideChange: (side: FightSide) => void;
  rival: BuildRival;
  onRivalChange: (rival: BuildRival) => void;
  referenceLevel: number | undefined;
  settings: BuildSettings;
  onChange: (settings: BuildSettings) => void;
  progress: BuildRunProgress | null;
  blocker: string | null;
  onStart: () => void;
  onCancel: () => void;
};

const TITLE_ID = "build-finder-options";

export function BuildFinderOptions({
  side,
  onSideChange,
  rival,
  onRivalChange,
  referenceLevel,
  settings,
  onChange,
  progress,
  blocker,
  onStart,
  onCancel,
}: BuildFinderOptionsProps) {
  const isRunning = progress !== null;
  const areItemsOff = isRunning || !settings.equipment;

  const hasScope = settings.equipment || settings.skills || settings.mastery;
  const notice = blocker ?? (hasScope ? null : t("buildFinder.noScope"));

  return (
    <SectionCard aria-labelledby={TITLE_ID} className="@container">
      <SectionCardHeader
        id={TITLE_ID}
        title={t("buildFinder.optionsTitle")}
        description={t(`buildFinder.optionsDescription.${side}`)}
      />
      <SectionCardContent className="grid gap-x-8 gap-y-5 @2xl:grid-cols-2">
        <BuildOptionGroup title={t("buildFinder.side.title")}>
          <ToggleGroup
            aria-label={t("buildFinder.side.title")}
            variant="outline"
            size="sm"
            spacing={1.5}
            className="flex-wrap"
            disabled={isRunning}
            value={[side]}
            onValueChange={([pressed]) => {
              const next = BUILD_SIDES.find((value) => value === pressed);

              if (next) onSideChange(next);
            }}
          >
            {BUILD_SIDES.map((value) => (
              <ToggleGroupItem key={value} value={value}>
                {t(`buildFinder.side.${value}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <p className="text-xs text-pretty text-muted-foreground">
            {t(`buildFinder.side.hint.${side}`)}
          </p>
        </BuildOptionGroup>
        <BuildOptionGroup title={t("buildFinder.rival.title")}>
          <ToggleGroup
            aria-label={t("buildFinder.rival.title")}
            variant="outline"
            size="sm"
            spacing={1.5}
            className="flex-wrap"
            disabled={isRunning}
            value={[rival]}
            onValueChange={([pressed]) => {
              const next = BUILD_RIVALS.find((value) => value === pressed);

              if (next) onRivalChange(next);
            }}
          >
            {BUILD_RIVALS.map((value) => (
              <ToggleGroupItem key={value} value={value}>
                {t(`buildFinder.rival.${value}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <p className="text-xs text-pretty text-muted-foreground">
            {rival === "opponent"
              ? t("buildFinder.rival.hint.opponent")
              : referenceLevel === undefined
                ? t("buildFinder.rival.hint.none")
                : t("buildFinder.rival.hint.references", {
                    level: referenceLevel,
                  })}
          </p>
        </BuildOptionGroup>
        <BuildOptionGroup title={t("buildFinder.scope")}>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <LabeledSwitch
              label={t("buildFinder.equipment")}
              checked={settings.equipment}
              onChange={(equipment) => onChange({ ...settings, equipment })}
              disabled={isRunning}
            />
            <LabeledSwitch
              label={t("buildFinder.skills")}
              checked={settings.skills}
              onChange={(skills) => onChange({ ...settings, skills })}
              disabled={isRunning}
            />
            <LabeledSwitch
              label={t("buildFinder.mastery")}
              checked={settings.mastery}
              onChange={(mastery) => onChange({ ...settings, mastery })}
              disabled={isRunning}
            />
          </div>
        </BuildOptionGroup>
        <BuildOptionGroup title={t("buildFinder.simulation")}>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <FightRunsSelect
              options={BUILD_RUN_OPTIONS}
              value={settings.runs}
              onChange={(runs) => onChange({ ...settings, runs })}
              disabled={isRunning}
              label={t("buildFinder.runsLabel")}
            />
            <FightStarterSelect
              value={settings.starter}
              onChange={(starter) => onChange({ ...settings, starter })}
              disabled={isRunning}
            />
            <LabeledSwitch
              label={t("fightPage.levelAdvantage")}
              checked={settings.levelAdvantage}
              onChange={(levelAdvantage) =>
                onChange({ ...settings, levelAdvantage })
              }
              disabled={isRunning}
            />
            <LabeledSwitch
              label={t("buildFinder.withoutBlessings")}
              checked={settings.withoutBlessings}
              onChange={(withoutBlessings) =>
                onChange({ ...settings, withoutBlessings })
              }
              disabled={isRunning}
            />
          </div>
        </BuildOptionGroup>
        <BuildOptionGroup title={t("buildFinder.excludedSources")}>
          <LabeledSwitch
            label={t("buildFinder.withoutEvents")}
            checked={settings.withoutEvents}
            onChange={(withoutEvents) =>
              onChange({ ...settings, withoutEvents })
            }
            disabled={areItemsOff}
          />
          <LabeledSwitch
            label={t("buildFinder.withoutRetired")}
            checked={settings.withoutRetired}
            onChange={(withoutRetired) =>
              onChange({ ...settings, withoutRetired })
            }
            disabled={areItemsOff}
          />
          <BuildOptionToggles
            label={t("buildFinder.excludedSources")}
            options={BOSS_OPTIONS}
            optionLabel={(type) => t(`npcTypes.${type}`)}
            value={BOSS_OPTIONS.filter((type) =>
              settings.excludedSources.includes(type),
            )}
            onChange={(excludedSources) =>
              onChange({ ...settings, excludedSources })
            }
            disabled={areItemsOff}
          />
        </BuildOptionGroup>
        <BuildOptionGroup title={t("buildFinder.rarities")}>
          <BuildOptionToggles
            label={t("buildFinder.rarities")}
            options={RARITY_OPTIONS}
            optionLabel={(rarity) => t(`itemRarity.${rarity}`)}
            value={RARITY_OPTIONS.filter((rarity) =>
              settings.rarities.includes(rarity),
            )}
            onChange={(rarities) => onChange({ ...settings, rarities })}
            disabled={areItemsOff}
          />
          <p className="text-xs text-muted-foreground">
            {t("buildFinder.raritiesHint")}
          </p>
        </BuildOptionGroup>
        <BuildOptionGroup title={t("buildFinder.lockedSlots")}>
          <BuildOptionToggles
            label={t("buildFinder.lockedSlots")}
            options={BUILD_SLOTS}
            optionLabel={(slotId) => t(`slots.${slotId}`)}
            value={settings.lockedSlots}
            onChange={(lockedSlots) => onChange({ ...settings, lockedSlots })}
            disabled={areItemsOff}
          />
        </BuildOptionGroup>
        <div className="max-w-64">
          <UpgradeSelect
            label={t("buildFinder.upgrade")}
            value={settings.upgrade}
            onChange={(upgrade) => onChange({ ...settings, upgrade })}
            disabled={areItemsOff}
          />
        </div>
      </SectionCardContent>
      <div className="flex flex-wrap items-center gap-3 border-t border-border/70 p-3">
        {isRunning ? (
          <>
            <div className="flex min-w-48 flex-1 flex-col gap-1.5">
              <span
                aria-live="polite"
                className="text-xs text-muted-foreground"
              >
                {progress.isLearning
                  ? t("fightPage.learning")
                  : t(`buildFinder.phases.${progress.phase}`)}
              </span>
              <Progress
                value={Math.round(progress.share * 100)}
                aria-label={t("buildFinder.progress")}
              />
              <span className="text-xs text-muted-foreground tabular-nums">
                {t("buildFinder.liveCounts", {
                  variants: formatNumber(progress.variants),
                  simulations: formatNumber(progress.simulations),
                })}
              </span>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onCancel}
            >
              <Square aria-hidden="true" />
              {t("fightPage.cancel")}
            </Button>
          </>
        ) : (
          <>
            <Button
              type="button"
              size="sm"
              disabled={notice !== null}
              onClick={onStart}
            >
              <Sparkles aria-hidden="true" />
              {t("buildFinder.start")}
            </Button>
            <p className="min-w-0 flex-1 text-xs text-pretty text-muted-foreground">
              {notice ?? t("buildFinder.limits")}
            </p>
          </>
        )}
      </div>
    </SectionCard>
  );
}

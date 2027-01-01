import { useId } from "react";
import { OptionCardGroup } from "@lootlog/ui/components/option-card-group";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { t } from "@/i18n/messages";
import { BUILD_RIVALS, type BuildRival } from "@/lib/build-finder/build-run";
import type { BuildSettings } from "@/lib/build-finder/build-settings";
import type { FightSide } from "@/lib/fight/fight-run";
import { BuildItemOptions } from "./build-item-options";
import { BuildOpponentCounts } from "./build-opponent-counts";
import { BuildPresets } from "./build-presets";
import { SettingGroup } from "@/components/common/setting-group";
import { SwitchRow } from "@/components/common/switch-row";

const BUILD_SIDES = ["mine", "opponent"] as const satisfies FightSide[];

const TITLE_ID = "build-finder-options";

const CHOICE_LABEL = "text-sm font-medium";

type BuildFinderOptionsProps = {
  side: FightSide;
  onSideChange: (side: FightSide) => void;
  rival: BuildRival;
  onRivalChange: (rival: BuildRival) => void;
  referenceLevel: number | undefined;
  level: number | null;
  settings: BuildSettings;
  onChange: (settings: BuildSettings) => void;
  isRunning: boolean;
};

export function BuildFinderOptions({
  side,
  onSideChange,
  rival,
  onRivalChange,
  referenceLevel,
  level,
  settings,
  onChange,
  isRunning,
}: BuildFinderOptionsProps) {
  const sideId = useId();
  const rivalId = useId();
  const fromScratch = settings.startFromScratch ?? false;

  return (
    <SectionCard
      variant="band"
      aria-labelledby={TITLE_ID}
      className="@container"
    >
      <SectionCardHeader
        variant="band"
        id={TITLE_ID}
        title={t("buildFinder.optionsTitle")}
      />
      <SettingGroup title={t("buildFinder.presets.title")}>
        <BuildPresets
          settings={settings}
          onChange={onChange}
          disabled={isRunning}
        />
        {settings.equipment || settings.skills ? (
          <SwitchRow
            label={t("buildFinder.quickSearch")}
            description={t("buildFinder.quickSearchHint")}
            checked={settings.quickSearch ?? false}
            onChange={(quickSearch) => onChange({ ...settings, quickSearch })}
            disabled={isRunning}
          />
        ) : null}
      </SettingGroup>
      <SettingGroup title={t("buildFinder.sections.who")}>
        <div className="grid gap-x-6 gap-y-4 py-3 @3xl:grid-cols-2">
          <div className="flex flex-col gap-2">
            <span id={sideId} className={CHOICE_LABEL}>
              {t("buildFinder.side.title")}
            </span>
            <OptionCardGroup
              aria-labelledby={sideId}
              disabled={isRunning}
              value={side}
              onChange={onSideChange}
              options={BUILD_SIDES.map((value) => ({
                value,
                title: t(`buildFinder.side.${value}`),
                description: t(`buildFinder.side.hint.${value}`),
              }))}
            />
          </div>
          <div className="flex flex-col gap-2">
            <span id={rivalId} className={CHOICE_LABEL}>
              {t("buildFinder.rival.title")}
            </span>
            <OptionCardGroup
              aria-labelledby={rivalId}
              disabled={isRunning}
              value={rival}
              onChange={onRivalChange}
              options={BUILD_RIVALS.map((value) => ({
                value,
                title:
                  value === "opponent" && side === "opponent"
                    ? t("buildFinder.rival.mine")
                    : t(`buildFinder.rival.${value}`),
                description:
                  value === "opponent"
                    ? t("buildFinder.rival.hint.opponent")
                    : referenceLevel === undefined
                      ? t("buildFinder.rival.hint.none")
                      : t("buildFinder.rival.hint.references", {
                          level: referenceLevel,
                        }),
              }))}
            />
          </div>
          {rival === "references" ? (
            <p className="max-w-prose text-xs text-pretty text-muted-foreground @3xl:col-span-2">
              {t("buildFinder.rival.referencesNote")}
              {settings.equipment &&
              (fromScratch || settings.maxItemChanges === null)
                ? ` ${t("buildFinder.rival.substitutesNote")}`
                : null}
            </p>
          ) : null}
        </div>
      </SettingGroup>
      {rival === "references" && referenceLevel !== undefined ? (
        <BuildOpponentCounts
          counts={settings.opponentCounts}
          onChange={(opponentCounts) =>
            onChange({ ...settings, opponentCounts })
          }
          disabled={isRunning}
        />
      ) : null}
      <SettingGroup title={t("buildFinder.sections.scope")}>
        <SwitchRow
          label={t("buildFinder.equipment")}
          description={t("buildFinder.equipmentHint")}
          checked={settings.equipment}
          onChange={(equipment) =>
            onChange({
              ...settings,
              equipment,
              bonuses: settings.bonuses ?? settings.equipment,
              symbols: settings.symbols ?? settings.equipment,
            })
          }
          disabled={isRunning || fromScratch}
        />
        <SwitchRow
          label={t("buildFinder.bonuses")}
          checked={settings.bonuses ?? settings.equipment}
          onChange={(bonuses) => onChange({ ...settings, bonuses })}
          disabled={isRunning}
        />
        <SwitchRow
          label={t("buildFinder.symbols")}
          checked={settings.symbols ?? settings.equipment}
          onChange={(symbols) => onChange({ ...settings, symbols })}
          disabled={isRunning}
        />
        <SwitchRow
          label={t("buildFinder.skills")}
          description={t("buildFinder.skillsHint")}
          checked={settings.skills}
          onChange={(skills) => onChange({ ...settings, skills })}
          disabled={isRunning || fromScratch}
        />
        <SwitchRow
          label={t("buildFinder.mastery")}
          description={t("buildFinder.masteryHint")}
          checked={settings.mastery}
          onChange={(mastery) =>
            onChange({
              ...settings,
              mastery,
              ai: !mastery && (fromScratch || settings.ai),
            })
          }
          disabled={isRunning}
        />
        <SwitchRow
          label={t("buildFinder.ai")}
          description={t("buildFinder.aiHint")}
          checked={settings.ai}
          onChange={(ai) =>
            onChange({
              ...settings,
              ai,
              mastery: !ai && (fromScratch || settings.mastery),
            })
          }
          disabled={isRunning}
        />
      </SettingGroup>
      {settings.equipment ? (
        <BuildItemOptions
          settings={settings}
          onChange={onChange}
          level={level}
          disabled={isRunning}
        />
      ) : null}
    </SectionCard>
  );
}

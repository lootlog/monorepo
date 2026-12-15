import { Link } from "@tanstack/react-router";
import { useId } from "react";
import { OptionCardGroup } from "@lootlog/ui/components/option-card-group";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { FightRunsSelect } from "@/components/fight/fight-runs-select";
import { FightStarterSelect } from "@/components/fight/fight-starter-select";
import { t } from "@/i18n/messages";
import {
  BUILD_RIVALS,
  type BuildRival,
  type BuildSettings,
} from "@/lib/build-finder/build-run";
import { BUILD_RUN_OPTIONS } from "@/lib/build-finder/build-search";
import type { BuildSearchEntry } from "@/lib/build-finder/build-search-store";
import { type FightSide, RIVAL_SIDE } from "@/lib/fight/fight-run";
import { BuildItemOptions } from "./build-item-options";
import { BuildPresets } from "./build-presets";
import { BuildSearchActionBar } from "./build-search-action-bar";
import { buildSearchSummary } from "./build-search-summary";
import { SettingGroup } from "@/components/common/setting-group";
import { SettingRow } from "@/components/common/setting-row";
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
  modes: Record<FightSide, string>;
  settings: BuildSettings;
  onChange: (settings: BuildSettings) => void;
  running: Extract<BuildSearchEntry, { status: "running" }> | undefined;
  blocker: string | null;
  onStart: () => void;
  onCancel: () => void;
};

export function BuildFinderOptions({
  side,
  onSideChange,
  rival,
  onRivalChange,
  referenceLevel,
  level,
  modes,
  settings,
  onChange,
  running,
  blocker,
  onStart,
  onCancel,
}: BuildFinderOptionsProps) {
  const isRunning = running !== undefined;
  const sideId = useId();
  const rivalId = useId();
  const runsId = useId();
  const starterId = useId();
  const hasScope = settings.equipment || settings.skills || settings.mastery;
  const notice = blocker ?? (hasScope ? null : t("buildFinder.noScope"));
  const rivalSide = RIVAL_SIDE[side];

  const sideName = (fighter: FightSide) =>
    t(fighter === "mine" ? "fightPage.myName" : "fightPage.opponentName");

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
      <div className="border-b border-border/70 px-3 py-2 sm:px-4">
        <BuildPresets
          settings={settings}
          rival={rival}
          onChange={onChange}
          onRivalChange={onRivalChange}
          disabled={isRunning}
        />
      </div>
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
                title: t(`buildFinder.rival.${value}`),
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
            </p>
          ) : null}
        </div>
      </SettingGroup>
      <SettingGroup title={t("buildFinder.sections.scope")}>
        <SwitchRow
          label={t("buildFinder.equipment")}
          description={t("buildFinder.equipmentHint")}
          checked={settings.equipment}
          onChange={(equipment) => onChange({ ...settings, equipment })}
          disabled={isRunning}
        />
        <SwitchRow
          label={t("buildFinder.skills")}
          description={t("buildFinder.skillsHint")}
          checked={settings.skills}
          onChange={(skills) => onChange({ ...settings, skills })}
          disabled={isRunning}
        />
        <SwitchRow
          label={t("buildFinder.mastery")}
          description={t("buildFinder.masteryHint")}
          checked={settings.mastery}
          onChange={(mastery) => onChange({ ...settings, mastery })}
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
      <SettingGroup title={t("buildFinder.sections.conditions")}>
        <SettingRow
          label={t("buildFinder.runsLabel")}
          labelId={runsId}
          description={t("buildFinder.runsHint")}
        >
          <FightRunsSelect
            options={BUILD_RUN_OPTIONS}
            value={settings.runs}
            onChange={(runs) => onChange({ ...settings, runs })}
            disabled={isRunning}
            label={t("buildFinder.runsLabel")}
          />
        </SettingRow>
        <SettingRow label={t("fightPage.starter.label")} labelId={starterId}>
          <FightStarterSelect
            value={settings.starter}
            onChange={(starter) => onChange({ ...settings, starter })}
            disabled={isRunning}
          />
        </SettingRow>
        <SwitchRow
          label={t("fightPage.levelAdvantage")}
          description={t("buildFinder.levelAdvantageHint")}
          checked={settings.levelAdvantage}
          onChange={(levelAdvantage) =>
            onChange({ ...settings, levelAdvantage })
          }
          disabled={isRunning}
        />
        <SwitchRow
          label={t("buildFinder.withoutBlessings")}
          checked={settings.withoutBlessings}
          onChange={(withoutBlessings) =>
            onChange({ ...settings, withoutBlessings })
          }
          disabled={isRunning}
        />
        <SettingRow
          label={t("buildFinder.sections.fighting")}
          description={[
            t("buildFinder.fighting.searched", {
              name: sideName(side),
              mode: modes[side],
            }),
            rival === "references"
              ? t("buildFinder.fighting.references")
              : t("buildFinder.fighting.rival", {
                  name: sideName(rivalSide),
                  mode: modes[rivalSide],
                }),
          ].join(" ")}
        >
          <Link
            to="/simulator/$side"
            params={{ side }}
            className="text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {t("buildFinder.fighting.edit")}
          </Link>
        </SettingRow>
      </SettingGroup>
      <BuildSearchActionBar
        summary={buildSearchSummary(side, rival, settings, level)}
        running={running}
        notice={notice}
        onStart={onStart}
        onCancel={onCancel}
      />
    </SectionCard>
  );
}

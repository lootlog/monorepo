import { useId } from "react";
import { formatNumber } from "@lootlog/domain/locale";
import { OptionCardGroup } from "@lootlog/ui/components/option-card-group";
import { t } from "@/i18n/messages";
import type { BuildRival } from "@/lib/build-finder/build-run";
import {
  type BuildSettings,
  DEFAULT_BUILD_RUNS,
} from "@/lib/build-finder/build-settings";

const PRESETS = {
  quick: {
    rival: null,
    equipment: true,
    skills: false,
    mastery: false,
    runs: 100,
  },
  full: {
    rival: null,
    equipment: true,
    skills: true,
    mastery: true,
    runs: DEFAULT_BUILD_RUNS,
  },
  masteryOnly: {
    rival: null,
    equipment: false,
    skills: false,
    mastery: true,
    runs: 200,
  },
  universal: {
    rival: "references",
    equipment: true,
    skills: true,
    mastery: true,
    runs: 200,
  },
} as const satisfies Record<
  string,
  Pick<BuildSettings, "equipment" | "skills" | "mastery" | "runs"> & {
    rival: BuildRival | null;
  }
>;

const PRESET_IDS = ["quick", "full", "masteryOnly", "universal"] as const;

type PresetId = (typeof PRESET_IDS)[number];

type BuildPresetsProps = {
  settings: BuildSettings;
  rival: BuildRival;
  onChange: (settings: BuildSettings) => void;
  onRivalChange: (rival: BuildRival) => void;
  disabled: boolean;
};

export function BuildPresets({
  settings,
  rival,
  onChange,
  onRivalChange,
  disabled,
}: BuildPresetsProps) {
  const titleId = useId();

  const chosen = PRESET_IDS.find((id) => {
    const preset = PRESETS[id];

    return (
      (preset.rival ?? "opponent") === rival &&
      preset.equipment === settings.equipment &&
      preset.skills === settings.skills &&
      preset.mastery === settings.mastery &&
      preset.runs === settings.runs
    );
  });

  return (
    <div className="flex flex-col gap-2 py-3">
      <span id={titleId} className="sr-only">
        {t("buildFinder.presets.title")}
      </span>
      <OptionCardGroup<PresetId | "custom">
        aria-labelledby={titleId}
        disabled={disabled}
        value={chosen ?? "custom"}
        onChange={(id) => {
          if (id === "custom") return;

          const { rival: presetRival, ...preset } = PRESETS[id];

          onChange({ ...settings, ...preset });
          onRivalChange(presetRival ?? "opponent");
        }}
        options={PRESET_IDS.map((id) => ({
          value: id,
          title: t(`buildFinder.presets.${id}`),
          description: t(`buildFinder.presets.hint.${id}`, {
            runs: formatNumber(PRESETS[id].runs),
          }),
        }))}
        className="@6xl:grid-cols-4"
      />
      {chosen === undefined ? (
        <p className="text-xs text-muted-foreground">
          {t("buildFinder.presets.custom")}
        </p>
      ) : null}
    </div>
  );
}

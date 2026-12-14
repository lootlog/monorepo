import { Button } from "@lootlog/ui/components/button";
import { t } from "@/i18n/messages";
import type { BuildRival, BuildSettings } from "@/lib/build-finder/build-run";
import { DEFAULT_BUILD_RUNS } from "@/lib/build-finder/build-search";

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
  const isChosen = (id: (typeof PRESET_IDS)[number]) => {
    const preset = PRESETS[id];

    return (
      (preset.rival ?? "opponent") === rival &&
      preset.equipment === settings.equipment &&
      preset.skills === settings.skills &&
      preset.mastery === settings.mastery &&
      preset.runs === settings.runs
    );
  };

  return (
    <div
      role="group"
      aria-label={t("buildFinder.presets.title")}
      className="flex flex-wrap items-center gap-1.5"
    >
      {PRESET_IDS.map((id) => {
        const { rival: presetRival, ...preset } = PRESETS[id];

        return (
          <Button
            key={id}
            type="button"
            size="xs"
            variant={isChosen(id) ? "secondary" : "ghost"}
            aria-pressed={isChosen(id)}
            disabled={disabled}
            onClick={() => {
              onChange({ ...settings, ...preset });
              onRivalChange(presetRival ?? "opponent");
            }}
          >
            {t(`buildFinder.presets.${id}`)}
          </Button>
        );
      })}
    </div>
  );
}

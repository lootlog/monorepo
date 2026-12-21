import { useId } from "react";
import { OptionCardGroup } from "@lootlog/ui/components/option-card-group";
import { t } from "@/i18n/messages";
import type { BuildSettings } from "@/lib/build-finder/build-settings";

const PRESETS = [
  { id: "scratch", equipment: true, skills: true, mastery: true },
  { id: "full", equipment: true, skills: true, mastery: true },
  { id: "equipmentOnly", equipment: true, skills: false, mastery: false },
  { id: "skillsOnly", equipment: false, skills: true, mastery: false },
  { id: "masteryOnly", equipment: false, skills: false, mastery: true },
  { id: "skillsAndMastery", equipment: false, skills: true, mastery: true },
] as const;

type PresetId = (typeof PRESETS)[number]["id"];

type BuildPresetsProps = {
  settings: BuildSettings;
  onChange: (settings: BuildSettings) => void;
  disabled: boolean;
};

export function BuildPresets({
  settings,
  onChange,
  disabled,
}: BuildPresetsProps) {
  const titleId = useId();

  const chosen = settings.startFromScratch
    ? "scratch"
    : PRESETS.find(
        (preset) =>
          preset.id !== "scratch" &&
          !settings.ai &&
          (settings.bonuses ?? settings.equipment) === settings.equipment &&
          (settings.symbols ?? settings.equipment) === settings.equipment &&
          preset.equipment === settings.equipment &&
          preset.skills === settings.skills &&
          preset.mastery === settings.mastery,
      )?.id;

  return (
    <div className="flex flex-col gap-2 py-3">
      <span id={titleId} className="sr-only">
        {t("buildFinder.presets.title")}
      </span>
      <OptionCardGroup<PresetId | "custom">
        aria-labelledby={titleId}
        disabled={disabled}
        value={chosen ?? "custom"}
        onChange={(value) => {
          const preset = PRESETS.find(({ id }) => id === value);

          if (!preset) return;

          const { id, ...scope } = preset;

          onChange({
            ...settings,
            ...scope,
            bonuses: undefined,
            symbols: undefined,
            startFromScratch: id === "scratch",
            ai: false,
          });
        }}
        options={PRESETS.map(({ id }) => ({
          value: id,
          title: t(`buildFinder.presets.${id}`),
          description: t(`buildFinder.presets.hint.${id}`),
        }))}
        className="@3xl:grid-cols-3"
      />
      {chosen === undefined || chosen === "scratch" ? (
        <p className="text-xs text-muted-foreground">
          {t(
            chosen === "scratch"
              ? "buildFinder.presets.scratchNote"
              : "buildFinder.presets.custom",
          )}
        </p>
      ) : null}
    </div>
  );
}

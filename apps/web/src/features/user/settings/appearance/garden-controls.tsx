import {
  DEFAULT_SAKURA_SETTINGS,
  SAKURA_TIMES_OF_DAY,
  type SakuraSettings,
} from "@lootlog/schema/interactive-theme";
import { Slider } from "@lootlog/ui/components/slider";
import { Switch } from "@lootlog/ui/components/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";
import { usePrefersReducedMotion } from "@lootlog/ui/hooks/use-prefers-reduced-motion";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { ThemeSettingRow } from "./theme-setting-row";

const toggles = ["animated", "interactions", "cursor", "rare", "rain"] as const;

const sliders = ["intensity", "opacity", "dimming", "petals"] as const;

export const GardenControls = ({
  settings,
  onChange,
}: {
  settings: Required<SakuraSettings>;
  onChange: (settings: Required<SakuraSettings>) => void;
}) => {
  const { t } = useTranslation();
  const labelId = useId();
  const reduced = usePrefersReducedMotion();
  const still = reduced || !settings.animated;
  const noEffects = still || settings.intensity === 0;

  const row = (key: keyof SakuraSettings) => ({
    label: t(`settings.appearance.garden.${key}`),
    onReset:
      settings[key] === DEFAULT_SAKURA_SETTINGS[key]
        ? undefined
        : () => onChange({ ...settings, [key]: DEFAULT_SAKURA_SETTINGS[key] }),
  });

  const choice = <Key extends "variant" | "quality" | "fps" | "timeOfDay">(
    key: Key,
    values: readonly Required<SakuraSettings>[Key][],
  ) => {
    const items = values.map((value) => ({
      value,
      label:
        key === "fps"
          ? t("settings.appearance.garden.rate", { value })
          : key === "timeOfDay"
            ? t(`settings.appearance.garden.times.${value}`)
            : t(`settings.appearance.garden.options.${value}`),
    }));

    return (
      <ThemeSettingRow
        {...row(key)}
        description={
          key === "variant"
            ? t("settings.appearance.garden.variantHint")
            : key === "timeOfDay" && settings.timeOfDay === "auto"
              ? t("settings.appearance.garden.localHint")
              : undefined
        }
      >
        <Select
          items={items}
          disabled={(key === "quality" || key === "fps") && noEffects}
          value={settings[key]}
          onValueChange={(value) => {
            if (value !== null) onChange({ ...settings, [key]: value });
          }}
        >
          <SelectTrigger
            aria-label={row(key).label}
            size="sm"
            className="w-36 sm:w-40"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </ThemeSettingRow>
    );
  };

  return (
    <>
      <ul className="min-w-0 @min-[54rem]:col-start-1 @min-[54rem]:row-span-2 @min-[54rem]:row-start-1 @min-[54rem]:border-r">
        {choice("variant", ["classic", "immersive"])}
        {choice("timeOfDay", SAKURA_TIMES_OF_DAY)}
        {toggles.map((key) => (
          <ThemeSettingRow
            key={key}
            {...row(key)}
            description={
              reduced && key === "animated"
                ? t("settings.appearance.garden.reduced")
                : undefined
            }
          >
            <Switch
              aria-label={row(key).label}
              checked={settings[key]}
              disabled={
                reduced ||
                (noEffects &&
                  (key === "cursor" || key === "rare" || key === "rain"))
              }
              onCheckedChange={(value) =>
                onChange({ ...settings, [key]: value })
              }
            />
          </ThemeSettingRow>
        ))}
        {choice("quality", ["auto", "eco", "full"])}
        {choice("fps", [15, 24, 30])}
      </ul>
      <ul className="min-w-0">
        {sliders.map((key) => (
          <ThemeSettingRow
            key={key}
            {...row(key)}
            labelId={`${labelId}-${key}`}
          >
            <span className="flex w-36 sm:w-40 items-center gap-3">
              <Slider
                aria-labelledby={`${labelId}-${key}`}
                disabled={
                  (noEffects && key === "petals") ||
                  (still && key === "intensity")
                }
                value={[settings[key]]}
                step={5}
                onValueChange={(value) => {
                  const next = Array.isArray(value) ? value[0] : value;

                  if (next !== undefined)
                    onChange({ ...settings, [key]: next });
                }}
              />
              <span className="w-10 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                {settings[key]}%
              </span>
            </span>
          </ThemeSettingRow>
        ))}
      </ul>
    </>
  );
};

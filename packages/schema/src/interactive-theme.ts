import { Schema } from "effect";

const Percentage = Schema.Int.check(
  Schema.isGreaterThanOrEqualTo(0),
  Schema.isLessThanOrEqualTo(100),
);

export const SAKURA_TIMES_OF_DAY = [
  "moonlight",
  "dawn",
  "spring",
  "golden-hour",
  "twilight",
  "auto",
] as const;

const SakuraSettingsSchema = Schema.Struct({
  timeOfDay: Schema.optionalKey(Schema.Literals(SAKURA_TIMES_OF_DAY)),
  rain: Schema.optionalKey(Schema.Boolean),
  variant: Schema.Literals(["classic", "immersive"]),
  intensity: Percentage,
  animated: Schema.Boolean,
  petals: Percentage,
  interactions: Schema.Boolean,
  cursor: Schema.Boolean,
  rare: Schema.Boolean,
  dimming: Percentage,
  opacity: Percentage,
  quality: Schema.Literals(["auto", "eco", "full"]),
  fps: Schema.Literals([15, 24, 30]),
}).annotate({ identifier: "InteractiveThemeSettingsDto" });

export type SakuraSettings = typeof SakuraSettingsSchema.Type;

export const DEFAULT_SAKURA_SETTINGS: Required<SakuraSettings> = {
  timeOfDay: "moonlight",
  rain: false,
  variant: "classic",
  intensity: 70,
  animated: true,
  petals: 40,
  interactions: true,
  cursor: true,
  rare: true,
  dimming: 25,
  opacity: 80,
  quality: "auto",
  fps: 24,
};

export const InteractiveTheme = Schema.Struct({
  active: Schema.Boolean,
  settings: Schema.NullOr(SakuraSettingsSchema),
}).annotate({ identifier: "InteractiveThemeDto" });

export type InteractiveTheme = typeof InteractiveTheme.Type;

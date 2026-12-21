import { getFixedT } from "@/i18n/translation";

export const getDefaultColorName = (
  colorId: string,
  legacyAppearance = false,
) => {
  const t = getFixedT("timers");

  return t(
    `colorNames.${legacyAppearance && colorId === "white" ? "gray" : colorId}`,
    { defaultValue: colorId },
  );
};

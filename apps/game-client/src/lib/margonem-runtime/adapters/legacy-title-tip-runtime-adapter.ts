import { getLegacyOtherElement } from "./tooltip-runtime-adapter";

const characterElement = (otherId: string | null) =>
  otherId === null
    ? document.getElementById("hero")
    : getLegacyOtherElement(otherId);

export const legacyTitleTipRuntimeAdapter = {
  ensureTipLine(otherId: string | null, marker: string, line: string): void {
    const element = characterElement(otherId);
    const tip = element?.getAttribute("tip");

    if (!element || !tip || tip.includes(marker)) return;
    element.setAttribute("tip", tip + line);
  },

  removeTipLine(otherId: string | null, line: string): void {
    const element = characterElement(otherId);
    const tip = element?.getAttribute("tip");

    if (element && tip?.includes(line))
      element.setAttribute("tip", tip.replace(line, ""));
  },
};

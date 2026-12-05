import { getLegacyOtherElement } from "./tooltip-runtime-adapter";

const characterElement = (otherId: string | null) =>
  otherId === null
    ? document.getElementById("hero")
    : getLegacyOtherElement(otherId);

export const legacyTitleLabelRuntimeAdapter = {
  createLabel(style: string): HTMLElement {
    const label = document.createElement("div");
    label.style.cssText = style;

    return label;
  },

  placeLabel(otherId: string | null, label: HTMLElement): void {
    const element = characterElement(otherId);

    if (!element) label.remove();
    else if (label.parentElement !== element) element.append(label);
  },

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

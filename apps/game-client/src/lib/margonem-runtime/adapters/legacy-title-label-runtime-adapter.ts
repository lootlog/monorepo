import { getLegacyOtherElement } from "./tooltip-runtime-adapter";

const LABEL_STYLE =
  "position:absolute;left:50%;top:100%;transform:translateX(-50%);margin-top:1px;padding:0 4px;border-radius:3px;background:rgba(21,15,13,.8);color:#f3d98b;font:bold 10px/14px Arial,sans-serif;white-space:nowrap;pointer-events:none";

export const legacyTitleLabelRuntimeAdapter = {
  createLabel(): HTMLElement {
    const label = document.createElement("div");
    label.style.cssText = LABEL_STYLE;

    return label;
  },

  placeLabel(characterId: string, label: HTMLElement): void {
    const element = getLegacyOtherElement(characterId);

    if (!element) label.remove();
    else if (label.parentElement !== element) element.append(label);
  },

  ensureTipLine(characterId: string, marker: string, line: string): void {
    const element = getLegacyOtherElement(characterId);
    const tip = element?.getAttribute("tip");

    if (!element || !tip || tip.includes(marker)) return;
    element.setAttribute("tip", tip + line);
  },

  removeTipLine(characterId: string, line: string): void {
    const element = getLegacyOtherElement(characterId);
    const tip = element?.getAttribute("tip");

    if (element && tip?.includes(line))
      element.setAttribute("tip", tip.replace(line, ""));
  },
};

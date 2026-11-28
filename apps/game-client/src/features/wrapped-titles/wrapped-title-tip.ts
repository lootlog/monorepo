import { escapeTooltipHtml } from "@/lib/margonem-tooltips/html";
import { TITLE_PLATE } from "./wrapped-title-plate";

export const TITLE_TIP_MARKER = "data-ll-title";

export const titleTipLine = (title: string) =>
  `<div ${TITLE_TIP_MARKER} style="margin-top:2px;text-align:center;font-size:11px;line-height:14px;color:${TITLE_PLATE.color};">${escapeTooltipHtml(title)}</div>`;

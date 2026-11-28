import { escapeTooltipHtml } from "@/lib/margonem-tooltips/html";

export const TITLE_TIP_MARKER = "data-ll-title";

export const titleTipLine = (title: string) =>
  `<div ${TITLE_TIP_MARKER} style="margin-top:2px;text-align:center;font-size:11px;line-height:14px;color:#f3d98b;">${escapeTooltipHtml(title)}</div>`;

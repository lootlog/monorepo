import { escapeTooltipHtml } from "@/lib/margonem-tooltips/html";

export const TITLE_TIP_MARKER = "data-ll-title";

const TITLE_COLOR = "#f3d98b";

export const titleTipLine = (title: string) =>
  `<div ${TITLE_TIP_MARKER} style="clear:both;margin-top:2px;text-align:center;font-size:11px;line-height:14px;color:${TITLE_COLOR};">${escapeTooltipHtml(title)}</div>`;

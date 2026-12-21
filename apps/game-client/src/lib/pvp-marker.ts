import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import { combatIcons } from "@/lib/combat-icons";
import { getFixedT } from "@/i18n/translation";
import { escapeTooltipHtml } from "@/lib/margonem-tooltips/html";
import type { PvpRecord } from "@/store/pvp-records.store";

export const pvpIcons = {
  skull: {
    color: "#ff6a62",
    path: "M7 21v-4a8 8 0 1 1 10 0v4zM10 19v2m4-2v2M8 11a1 1 0 1 0 2 0a1 1 0 1 0-2 0M14 11a1 1 0 1 0 2 0a1 1 0 1 0-2 0",
  },
  warning: { color: "#ffa040", path: combatIcons.warning },
  swords: { color: "#f2f2f2", path: combatIcons.swords },
  shield: { color: "#7fe498", path: combatIcons.shield },
  trophy: {
    color: "#ffd257",
    path: "M6 3h12v5a6 6 0 1 1-12 0zM6 5H2q0 7 6 7M18 5h4q0 7-6 7M12 14v6m-5 1h10",
  },
  unknown: { color: "#aaa", path: combatIcons.swords },
};

const staleMarker = {
  color: "#fcd34d",
  path: "M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M12 6v6l4 2",
};

function tierOf(record: PvpRecord) {
  if (record.wins + record.losses < 5) return "unknown";

  if (record.winRate < 25) return "skull";

  if (record.winRate < 40) return "warning";

  if (record.winRate < 60) return "swords";

  if (record.winRate < 75) return "shield";

  return "trophy";
}

function recordMarker(
  record: PvpRecord,
  tier: keyof typeof pvpIcons = tierOf(record),
) {
  return record.stale ? staleMarker : pvpIcons[tier];
}

export function markerFor(
  record: PvpRecord | undefined,
  enabled: readonly string[],
) {
  if (!record) return;
  const tier = tierOf(record);

  return enabled.includes(tier) ? recordMarker(record, tier) : undefined;
}

export type PvpMarker = (typeof pvpIcons)[keyof typeof pvpIcons];

function markerSvg(marker: PvpMarker) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" style="vertical-align:middle" viewBox="0 0 24 24" fill="none" stroke="${marker.color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="${marker.path}"/></svg>`;
}

export function setPvpMarker(
  target: Element,
  marker: PvpMarker | undefined,
  onMap = false,
) {
  const previous = target.querySelector("[data-ll-pvp-icon]");

  if (!marker) {
    previous?.remove();

    return;
  }

  if (previous?.getAttribute("data-ll-pvp-icon") === marker.color) return;
  previous?.remove();
  const badge = document.createElement("span");
  badge.dataset.llPvpIcon = marker.color;
  badge.style.cssText =
    "pointer-events:none;display:inline-block;background:#121212dc;border-radius:50%;line-height:16px;margin-right:2px;";

  if (onMap) {
    badge.style.position = "absolute";
    badge.style.top = "-17px";
    badge.style.left = "calc(50% - 8px)";
  }

  badge.innerHTML = markerSvg(marker);
  target.prepend(badge);
}

const resultColors = { WIN: "#7fe498", LOSS: "#ff6a62", DRAW: "#ccc" };

export function pvpTip(record: PvpRecord, expanded: boolean) {
  const t = getFixedT("pvpMarkers");
  const marker = recordMarker(record);

  const score = t("record", {
    wins: record.wins,
    losses: record.losses,
    percent: Math.round(record.winRate),
  });

  const lines = [
    `${markerSvg(marker)} <b style="color:${marker.color}">${escapeTooltipHtml(score)}</b>`,
  ];

  if (record.stale)
    lines.push(
      `<span style="color:${staleMarker.color}">${escapeTooltipHtml(t("stale"))}</span>`,
    );

  if (expanded) {
    if (record.recent.length) {
      const results = record.recent
        .toReversed()
        .map(
          (result) =>
            `<b style="color:${resultColors[result]}">${t(result)}</b>`,
        )
        .join(" ");

      lines.push(`${t("recent")} · ${results}`);

      if (record.streak)
        lines.push(
          `${t(record.streak > 0 ? "winning" : "losing")} · ${Math.abs(record.streak)}`,
        );
    }

    lines.push(
      `${t("last")} · ${new Date(record.lastBattleDate).toLocaleDateString(PRODUCT_LOCALE)}`,
    );
  }

  return `<div data-ll-pvp style="clear:both;margin-top:3px;line-height:16px;text-align:center">${lines.join("<br>")}</div>`;
}

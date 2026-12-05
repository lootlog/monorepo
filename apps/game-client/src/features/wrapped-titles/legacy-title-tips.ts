import { legacyAuraRuntimeAdapter } from "@/lib/margonem-runtime/adapters/legacy-aura-runtime-adapter";
import { legacyTitleTipRuntimeAdapter } from "@/lib/margonem-runtime/adapters/legacy-title-tip-runtime-adapter";
import { TITLE_TIP_MARKER, titleTipLine } from "./wrapped-title-tip";

export type TitleTargets = {
  hero: string | null;
  others: ReadonlyMap<string, string>;
};

export const NO_TITLE_TARGETS: TitleTargets = { hero: null, others: new Map() };

export type LegacyTitleTips = {
  setTargets: (targets: TitleTargets) => void;
};

const LEGACY_SYNC_INTERVAL_MS = 1000;

function syncTipLine(
  otherId: string | null,
  title: string,
  current: string | null,
): string {
  const line = titleTipLine(title);

  if (current !== null && current !== line) {
    legacyTitleTipRuntimeAdapter.removeTipLine(otherId, current);
  }

  legacyTitleTipRuntimeAdapter.ensureTipLine(otherId, TITLE_TIP_MARKER, line);

  return line;
}

function createLegacyTitleTips(): LegacyTitleTips {
  const otherLines = new Map<string, string>();
  let heroLine: string | null = null;
  let targets = NO_TITLE_TARGETS;
  let timer: ReturnType<typeof setInterval> | null = null;

  const sync = () => {
    if (targets.hero !== null) {
      heroLine = syncTipLine(null, targets.hero, heroLine);
    }

    for (const [otherId, title] of targets.others) {
      otherLines.set(
        otherId,
        syncTipLine(otherId, title, otherLines.get(otherId) ?? null),
      );
    }
  };

  return {
    setTargets(next) {
      targets = next;

      if (heroLine !== null && next.hero === null) {
        legacyTitleTipRuntimeAdapter.removeTipLine(null, heroLine);
        heroLine = null;
      }

      for (const [otherId, line] of otherLines) {
        if (next.others.has(otherId)) continue;
        legacyTitleTipRuntimeAdapter.removeTipLine(otherId, line);
        otherLines.delete(otherId);
      }

      if (next.hero === null && next.others.size === 0) {
        if (timer !== null) clearInterval(timer);
        timer = null;

        return;
      }

      sync();
      timer ??= setInterval(sync, LEGACY_SYNC_INTERVAL_MS);
    },
  };
}

let legacyTitleTips: LegacyTitleTips | null = null;

export function legacyTitleTipsOf(): LegacyTitleTips | null {
  if (!legacyAuraRuntimeAdapter.isAvailable()) return null;
  legacyTitleTips ??= createLegacyTitleTips();

  return legacyTitleTips;
}

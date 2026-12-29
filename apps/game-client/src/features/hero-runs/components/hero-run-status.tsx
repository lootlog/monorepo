import type { FC } from "react";
import type { HeroRunResponseDto } from "@lootlog/client/main";
import {
  countVisitedMaps,
  getActiveHeroRunners,
  type HeroRunState,
} from "@lootlog/domain/hero-runs";
import { TruncatedText } from "@/components/truncated-text";
import { getFixedT } from "@/i18n/translation";
import { formatSeenAgo } from "@/utils/format-seen-ago";

const t = getFixedT("heroRuns");

const STATE_COLORS = {
  none: "ll:text-muted-foreground",
  running: "ll:text-emerald-300",
  empty: "ll:text-foreground",
  interrupted: "ll:text-muted-foreground",
  found: "ll:text-amber-300",
  stale: "ll:text-muted-foreground",
} as const;

const describeState = (
  state: HeroRunState<HeroRunResponseDto>,
  now: number,
  resumable: boolean,
) => {
  if (state.kind === "none") return t("status.none");
  const { run } = state;
  const runners = getActiveHeroRunners(run);

  return t(resumable ? "status.paused" : `status.${state.kind}`, {
    count: runners.length,
    names: runners.map(({ member }) => member.displayName).join(", "),
    checked: countVisitedMaps(run),
    total: run.maps.length,
    ago: formatSeenAgo(
      now - Date.parse(run.endedAt ?? run.lastActivityAt),
      "minute",
    ),
  });
};

export const HeroRunStatus: FC<{
  state: HeroRunState<HeroRunResponseDto>;
  now: number;
  resumable: boolean;
}> = ({ state, now, resumable }) => (
  <TruncatedText
    className={`ll:flex-1 ll:font-normal ${STATE_COLORS[state.kind]}`}
  >
    {describeState(state, now, resumable)}
  </TruncatedText>
);

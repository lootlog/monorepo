import { getContinuableRun } from "../hero-run-maps";
import { cn } from "cn";
import { ChevronRight, Radar } from "lucide-react";
import { ListRow } from "@/components/list-row";
import { TruncatedText } from "@/components/truncated-text";
import { Button } from "@/components/ui/button";
import { getFixedT } from "@/i18n/translation";
import type { useHeroRunRows } from "../hooks/use-hero-run-rows";
import { useHeroRunActions } from "../hooks/use-hero-run-actions";
import { HeroRunActionButton } from "./hero-run-action-button";
import { HeroRunMaps } from "./hero-run-maps";
import { HeroRunStatus } from "./hero-run-status";
import { HeroSpotVisits } from "./hero-spot-visits";
import { HeroRunTimer } from "./hero-run-timer";

const t = getFixedT("heroRuns");

type HeroRunItemProps = {
  row: ReturnType<typeof useHeroRunRows>["rows"][number];
  now: number;
  canRun: boolean;
  catching: boolean | undefined;
  expanded: boolean;
  onToggle: () => void;
};

export const HeroRunItem = ({
  row,
  now,
  canRun,
  catching,
  expanded,
  onToggle,
}: HeroRunItemProps) => {
  const { guildId, world, hero, timer, state, mine, sightedMap } = row;
  const { start, leave, checkMap, isPending } = useHeroRunActions();
  const run = state.kind === "none" ? undefined : state.run;
  const ownRun = canRun && mine ? run : undefined;
  const continuing = getContinuableRun(state);
  const resumable = !!continuing && state.kind !== "running";

  return (
    <ListRow
      className={cn(
        "ll:flex-col ll:items-stretch ll:gap-0.5 ll:px-2 ll:py-1.5 ll:text-[11px]",
        mine && "ll:bg-selected/10",
      )}
    >
      <span className="ll:flex ll:min-w-0 ll:items-center ll:gap-1">
        <Button
          type="button"
          variant="ghost"
          size="xs"
          aria-expanded={expanded}
          className="ll:h-5 ll:min-w-0 ll:flex-1 ll:justify-start ll:gap-0.5 ll:px-0 ll:text-[11px]"
          onClick={onToggle}
        >
          <ChevronRight
            aria-hidden="true"
            className={cn("ll:size-3 ll:shrink-0", expanded && "ll:rotate-90")}
          />
          <TruncatedText>
            {hero.name}
            <span className="ll:ml-1 ll:font-normal ll:text-muted-foreground">
              ({hero.lvl})
            </span>
          </TruncatedText>
        </Button>
        {timer ? <HeroRunTimer timer={timer} /> : null}
      </span>
      <span className="ll:flex ll:min-w-0 ll:items-center ll:gap-1">
        <HeroRunStatus state={state} now={now} resumable={resumable} />
        {canRun ? (
          <HeroRunActionButton
            mine={mine}
            running={state.kind === "running"}
            resumable={resumable}
            isPending={isPending}
            onClick={() => {
              if (ownRun) leave(ownRun);
              else void start(guildId, world, hero.name);
            }}
          />
        ) : null}
      </span>
      {expanded && canRun && !mine && catching !== undefined ? (
        <span className="ll:font-normal ll:text-muted-foreground">
          {t(
            !catching
              ? "catchingDisabled"
              : continuing
                ? "continueHint"
                : "automaticHint",
          )}
        </span>
      ) : null}
      {sightedMap ? (
        <span className="ll:flex ll:min-w-0 ll:items-center ll:gap-1 ll:text-amber-300">
          <Radar aria-hidden="true" className="ll:size-3 ll:shrink-0" />
          <TruncatedText>{t("sighted", { map: sightedMap })}</TruncatedText>
        </span>
      ) : null}
      {expanded ? (
        <HeroSpotVisits
          guildId={guildId}
          world={world}
          heroName={hero.name}
          heroLvl={hero.lvl}
          now={now}
        />
      ) : null}
      {mine || expanded ? (
        <HeroRunMaps
          expanded={expanded}
          run={run}
          heroName={hero.name}
          sightedMap={sightedMap}
          disabled={isPending}
          onCheck={ownRun ? (mapId) => checkMap(ownRun, mapId) : undefined}
        />
      ) : null}
    </ListRow>
  );
};

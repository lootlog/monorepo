import { PatrolMeter } from "./patrol-meter";
import { cn } from "cn";
import { useState } from "react";
import { ChevronUp, Play, Route, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { getFixedT } from "@/i18n/translation";
import type { PatrolSnapshot } from "@lootlog/protocol/realtime";
import { useEventPreferences } from "./event-preferences";
import type { PatrolProps, usePatrol } from "./use-patrol";
import { PatrolDetails } from "./patrol-details";

const t = getFixedT("events");

type Props = {
  patrol: PatrolProps;
  state: ReturnType<typeof usePatrol>;
  current: typeof PatrolSnapshot.Type;
  done: number;
  next: { mapName: string } | undefined;
};

function getPatrolLabel({ state, patrol, next }: Props, total: number) {
  const { running } = state;

  return running && total
    ? next
      ? t("patrolNext", { map: next.mapName })
      : t("patrolAll")
    : total
      ? t("patrolFresh", { minutes: patrol.freshness ?? 5 })
      : patrol.areas?.length
        ? t("patrolUnavailable")
        : state.mapName;
}

export function PatrolFooter(props: Props) {
  const { patrol, state, current, done, next } = props;
  const [confirm, setConfirm] = useState(false);
  const { values } = useEventPreferences();
  const { running, other, mutation, setShare } = state;
  const total = current.visits && patrol.areas ? patrol.areas.length : 0;
  const showProgress = values.showProgress && total > 0;

  const label = getPatrolLabel(props, total);

  function change() {
    if (!running && other && !confirm) {
      setConfirm(true);

      return;
    }

    setConfirm(false);
    setShare(false);
    mutation.mutate({ action: running ? "stop" : "run" });
  }

  const pending = state.actionDisabled;

  return (
    <footer
      className={cn(
        "ll:flex ll:min-h-[54px] ll:shrink-0 ll:items-center ll:gap-2 ll:border-t ll:border-border ll:px-2 ll:py-1",
        running ? "ll:bg-emerald-400/10" : "ll:bg-selected/10",
      )}
    >
      {confirm && !running && other ? (
        <>
          <span className="ll:flex-1 ll:text-[11px]">{t("switchWarning")}</span>
          <Button size="xs" variant="quiet" onClick={() => setConfirm(false)}>
            {t("cancel")}
          </Button>
          <Button size="xs" disabled={pending} onClick={change}>
            {t("switchPatrol")}
          </Button>
        </>
      ) : (
        <>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                size="xs"
                variant="ghost"
                aria-label={t("patrolDetails")}
                className="ll:h-[42px] ll:min-w-0 ll:flex-1 ll:flex-col ll:items-stretch ll:gap-0.5 ll:px-0.5"
              >
                <span className="ll:flex ll:items-center ll:gap-1">
                  <Route
                    className={
                      running ? "ll:text-emerald-300" : "ll:text-selected"
                    }
                  />
                  <strong>{t("patrolTitle")}</strong>
                  {showProgress && patrol.areas && (
                    <PatrolMeter
                      areas={patrol.areas}
                      done={done}
                      running={running}
                    />
                  )}
                  <ChevronUp className="ll:ml-auto ll:size-3 ll:text-muted-foreground" />
                </span>
                <span
                  title={label}
                  className={
                    running
                      ? "ll:truncate ll:text-left ll:text-[11px] ll:text-emerald-300"
                      : "ll:truncate ll:text-left ll:text-[11px] ll:text-muted-foreground"
                  }
                >
                  {label}
                </span>
              </Button>
            </PopoverTrigger>
            <PopoverContent
              side="top"
              align="start"
              sideOffset={4}
              aria-label={t("patrolDetails")}
              className="ll:max-h-[min(60vh,320px)] ll:w-[320px] ll:max-w-[96vw] ll:space-y-2 ll:overflow-y-auto ll:border-border ll:bg-background ll:p-2 ll:text-xs"
            >
              <PatrolDetails
                patrol={patrol}
                state={state}
                current={current}
                done={done}
                total={total}
                next={next}
              />
            </PopoverContent>
          </Popover>
          <Button
            size="xs"
            variant={running ? "outline" : "default"}
            className={
              running
                ? "ll:h-7 ll:border-red-300/30 ll:bg-red-400/10 ll:text-red-100"
                : "ll:h-7 ll:bg-selected ll:text-black"
            }
            onClick={change}
            disabled={pending}
            aria-label={t(running ? "stop" : "startPatrol")}
          >
            {running ? (
              <Square className="ll:size-2.5 ll:fill-current" />
            ) : (
              <Play className="ll:size-2.5 ll:fill-current" />
            )}
            {t(running ? "stopPatrol" : "startPatrol")}
          </Button>
        </>
      )}
    </footer>
  );
}

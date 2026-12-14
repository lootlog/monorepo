import { Check } from "lucide-react";
import { cn } from "cn";
import { t } from "@/i18n/messages";
import type { BuildRunPhase } from "@/lib/build-finder/build-run";

type BuildPhaseStepsProps = {
  stages: readonly BuildRunPhase[];
  stage: number;
};

const TITLE_ID = "build-phase-steps";

export function BuildPhaseSteps({ stages, stage }: BuildPhaseStepsProps) {
  const phases = [...new Set(stages)];
  const current = stages[stage];

  return (
    <section aria-labelledby={TITLE_ID} className="flex flex-col gap-2">
      <h3 id={TITLE_ID} className="text-xs font-medium text-muted-foreground">
        {t("buildFinder.steps.title")}
      </h3>
      <ol className="flex flex-col">
        {phases.map((phase, index) => {
          const isCurrent = phase === current;
          const isDone = !isCurrent && stages.lastIndexOf(phase) < stage;

          return (
            <li
              key={phase}
              aria-current={isCurrent ? "step" : undefined}
              className="relative flex items-center gap-3 py-1 text-sm"
            >
              {index < phases.length - 1 ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-1/2 left-2.5 h-full w-px -translate-x-1/2 translate-y-2.5 transition-colors duration-500",
                    isDone ? "bg-signal-ready/60" : "bg-border",
                  )}
                />
              ) : null}
              <span
                aria-hidden="true"
                className="relative grid size-5 shrink-0 place-items-center"
              >
                {isDone ? (
                  <span className="grid size-5 animate-pop-in place-items-center rounded-full bg-signal-ready/15 text-signal-ready">
                    <Check className="size-3.5" strokeWidth={3} />
                  </span>
                ) : isCurrent ? (
                  <>
                    <span className="absolute inset-0 animate-ping rounded-full bg-primary/40" />
                    <span className="size-3 rounded-full bg-primary shadow-[0_0_8px_var(--primary)]" />
                  </>
                ) : (
                  <span className="size-3 rounded-full border-2 border-border bg-card" />
                )}
              </span>
              <span
                className={cn(
                  "min-w-0 flex-1 truncate",
                  isCurrent
                    ? "font-medium text-foreground"
                    : isDone
                      ? "text-foreground/80"
                      : "text-muted-foreground",
                )}
              >
                {t(`buildFinder.steps.${phase}`)}
              </span>
              <span className="sr-only">
                {isDone
                  ? t("buildFinder.steps.done")
                  : isCurrent
                    ? t("buildFinder.steps.current")
                    : null}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

import { Check } from "lucide-react";
import { cn } from "cn";
import { Spinner } from "@lootlog/ui/components/spinner";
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
    <section aria-labelledby={TITLE_ID} className="flex flex-col gap-3">
      <h3 id={TITLE_ID} className="text-xs font-medium text-muted-foreground">
        {t("buildFinder.steps.title")}
      </h3>
      <ol className="flex flex-col gap-2">
        {phases.map((phase) => {
          const isCurrent = phase === current;
          const isDone = !isCurrent && stages.lastIndexOf(phase) < stage;

          return (
            <li
              key={phase}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "flex items-center gap-2.5 text-sm",
                isCurrent
                  ? "font-medium text-foreground"
                  : "text-muted-foreground",
              )}
            >
              <span
                aria-hidden="true"
                className="grid size-4 shrink-0 place-items-center"
              >
                {isDone ? (
                  <Check className="size-4 text-signal-ready" />
                ) : isCurrent ? (
                  <Spinner className="size-4 text-primary motion-reduce:animate-none" />
                ) : (
                  <span className="size-1.5 rounded-full bg-muted-foreground/40" />
                )}
              </span>
              <span className="min-w-0 flex-1 truncate">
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

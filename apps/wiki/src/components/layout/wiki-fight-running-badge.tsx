import { LiveDot } from "@/components/common/live-dot";
import { t } from "@/i18n/messages";
import { useFightSimulationStore } from "@/lib/fight/fight-simulation-store";

export function WikiFightRunningBadge() {
  const share = useFightSimulationStore(({ running }) =>
    running ? Math.round(running.share * 100) : null,
  );

  if (share === null) return null;

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-primary/12 py-px pr-1.5 pl-0.5 text-xs font-semibold text-primary tabular-nums">
      <LiveDot className="size-3.5" />
      <span aria-hidden="true">{share}%</span>{" "}
      <span className="sr-only">
        {t("navigation.fightRunningShare", { share })}
      </span>
    </span>
  );
}

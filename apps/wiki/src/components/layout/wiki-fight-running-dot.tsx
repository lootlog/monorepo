import { cn } from "cn";
import { LiveDot } from "@/components/common/live-dot";
import { t } from "@/i18n/messages";
import { useFightSimulationStore } from "@/lib/fight/fight-simulation-store";

export function WikiFightRunningDot({ className }: { className?: string }) {
  const isRunning = useFightSimulationStore(({ running }) => running !== null);

  if (!isRunning) return null;

  return (
    <>
      <LiveDot className={cn("size-3", className)} />{" "}
      <span className="sr-only">{t("navigation.fightRunning")}</span>
    </>
  );
}

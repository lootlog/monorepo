import { cn } from "cn";
import { LiveDot } from "@/components/common/live-dot";
import { useRunningTools } from "@/hooks/use-running-tools";
import { t } from "@/i18n/messages";

export function WikiToolsRunningDot({ className }: { className?: string }) {
  const { fight, buildFinder } = useRunningTools();

  if (fight === null && buildFinder === null) return null;

  return (
    <>
      <LiveDot className={cn("size-3", className)} />{" "}
      <span className="sr-only">{t("navigation.toolsRunning")}</span>
    </>
  );
}

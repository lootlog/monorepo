import { getFixedT } from "@/i18n/translation";
import { cn } from "cn";
import { Skull } from "lucide-react";

const t = getFixedT("notifications");

export function NpcKilledBadge({ animate = false }: { animate?: boolean }) {
  return (
    <span
      className={cn(
        "ll:mr-1 ll:inline-flex ll:items-center ll:gap-0.5 ll:text-xs ll:font-semibold ll:text-red-400",
        animate && "ll-pop-in",
      )}
    >
      <Skull aria-hidden className="ll:size-3" />
      {t("content.killed")}
    </span>
  );
}

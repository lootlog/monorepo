import { BATTLE_TEXT_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
import { ArrowRight } from "lucide-react";
import { cn } from "cn";
import { t } from "@/i18n/messages";

type BuildOutcomeRowProps = {
  label: string;
  before: string;
  after: string | null;
  isBetter: boolean;
};

export function BuildOutcomeRow({
  label,
  before,
  after,
  isBetter,
}: BuildOutcomeRowProps) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex items-center gap-2 whitespace-nowrap">
        {after === null ? (
          <span className="font-semibold">{before}</span>
        ) : (
          <>
            <span className="text-muted-foreground">{before}</span>
            <ArrowRight
              aria-label={t("buildFinder.replacedBy")}
              className="size-3.5 text-muted-foreground"
            />
            <span
              className={cn(
                "font-semibold",
                isBetter && BATTLE_TEXT_COLORS.metric.positive,
              )}
            >
              {after}
            </span>
          </>
        )}
      </dd>
    </>
  );
}

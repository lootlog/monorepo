import { cn } from "cn";
import { formatDecimal } from "@lootlog/domain/locale";
import { Hint } from "@/components/common/hint";
import { t } from "@/i18n/messages";

export function TacticRuleUsage({ usage }: { usage: number | null }) {
  if (usage === null) return null;

  const usageText = formatDecimal(usage);

  return (
    <Hint label={t("skills.tactics.usageHint")}>
      <span
        className={cn(
          "shrink-0 rounded-full px-2 py-0.5 text-xs whitespace-nowrap tabular-nums",
          usage === 0
            ? "bg-destructive/15 text-destructive"
            : "bg-background/60 text-muted-foreground",
        )}
      >
        {usage === 0 ? (
          <>
            <span className="sm:hidden">
              {t("skills.tactics.usageShort", { uses: usageText })}
            </span>
            <span className="max-sm:hidden">{t("skills.tactics.unused")}</span>
          </>
        ) : (
          <>
            <span className="sm:hidden">
              {t("skills.tactics.usageShort", { uses: usageText })}
            </span>
            <span className="max-sm:hidden">
              {t("skills.tactics.usage", { uses: usageText })}
            </span>
          </>
        )}
      </span>
    </Hint>
  );
}

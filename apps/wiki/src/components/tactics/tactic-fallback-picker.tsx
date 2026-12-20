import { Flag } from "lucide-react";
import { useId } from "react";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@lootlog/ui/components/toggle-group";
import type { TacticFallback } from "@lootlog/domain/battle-tactics";
import { t } from "@/i18n/messages";

const FALLBACKS: readonly TacticFallback[] = ["queue", "ai"];

type TacticFallbackPickerProps = {
  fallback: TacticFallback;
  onChange: (fallback: TacticFallback) => void;
};

export function TacticFallbackPicker({
  fallback,
  onChange,
}: TacticFallbackPickerProps) {
  const fallbackId = useId();

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border bg-muted/40 px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <Flag aria-hidden="true" className="size-4 text-muted-foreground" />
        <span id={fallbackId}>{t("skills.tactics.fallback")}</span>
        <ToggleGroup
          aria-labelledby={fallbackId}
          variant="outline"
          size="sm"
          value={[fallback]}
          onValueChange={([next]) => {
            const chosen = FALLBACKS.find((option) => option === next);

            if (chosen) onChange(chosen);
          }}
        >
          <ToggleGroupItem value="queue">
            {t("skills.tactics.fallbackQueue")}
          </ToggleGroupItem>
          <ToggleGroupItem value="ai">
            {t("skills.tactics.fallbackAi")}
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      <p className="text-xs text-pretty text-muted-foreground">
        {fallback === "ai"
          ? t("skills.tactics.fallbackAiHint")
          : t("skills.tactics.fallbackQueueHint")}
      </p>
    </div>
  );
}

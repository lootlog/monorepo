import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "cn";
import { LIST_TILE_RULE_CLASS } from "@lootlog/ui/lib/list-tile";

type Props = {
  expanded: boolean;
  hiddenCount: number;
  onToggle: () => void;
};

export function LiveFeedShowOlder({ expanded, hiddenCount, onToggle }: Props) {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={onToggle}
      className={cn(
        "flex h-10 w-full items-center justify-center gap-1.5 text-xs font-medium text-muted-foreground focus-ring-inset transition-colors motion-reduce:transition-none hover:bg-muted/20 hover:text-foreground",
        LIST_TILE_RULE_CLASS,
      )}
    >
      {expanded
        ? t("statistics.feedShowLess")
        : t("statistics.feedShowOlder", { count: hiddenCount })}
      <ChevronDown
        aria-hidden
        className={cn(
          "size-3.5 transition-transform motion-reduce:transition-none",
          expanded && "rotate-180",
        )}
      />
    </button>
  );
}

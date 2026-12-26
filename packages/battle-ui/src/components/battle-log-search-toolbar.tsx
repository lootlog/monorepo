import {
  INLINE_SEARCH_INPUT_CLASS,
  InlineSearchField,
} from "@lootlog/ui/components/inline-search-field";
import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { Button } from "@lootlog/ui/components/button";
import { cn } from "cn";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { FC, ReactNode, Ref } from "react";
import { useTranslation } from "react-i18next";

export type BattleLogSearchToolbarProps = {
  ref?: Ref<HTMLDivElement>;
  query: string;
  currentIndex: number;
  totalMatches: number;
  onQueryChange: (query: string) => void;
  onPrevious: () => void;
  onNext: () => void;
  trailing?: ReactNode;
};

export const BattleLogSearchToolbar: FC<BattleLogSearchToolbarProps> = ({
  ref,
  query,
  currentIndex,
  totalMatches,
  onQueryChange,
  onPrevious,
  onNext,
  trailing,
}) => {
  const { t } = useTranslation();
  const hasQuery = query.trim().length > 0;
  const hasResults = hasQuery && totalMatches > 0;
  const currentMatchNumber = hasResults ? currentIndex + 1 : 0;

  return (
    <div
      ref={ref}
      data-battle-log-toolbar=""
      data-inline-search-bar
      data-list-tile
      className={cn(
        "glass-bar sticky top-[var(--battle-log-sticky-top,calc(var(--page-sticky-top,0px)+var(--filter-bar-height,0px)))] z-10 flex min-h-12 items-center gap-x-4 py-2 transition-colors has-[input:focus-visible]:border-primary motion-reduce:transition-none",
        LIST_TILE_RULE_CLASS,
        LIST_TILE_INSET_CLASS,
      )}
    >
      <InlineSearchField
        className="min-w-0"
        clearLabel={t("battleUi.log.search.clear")}
        onClear={query ? () => onQueryChange("") : undefined}
      >
        <input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          aria-label={t("battleUi.log.search.label")}
          placeholder={t("battleUi.log.search.placeholder")}
          className={INLINE_SEARCH_INPUT_CLASS}
        />
      </InlineSearchField>
      <div className="flex shrink-0 items-center gap-1">
        <span
          className={cn(
            "min-w-12 text-center text-xs font-medium tabular-nums text-muted-foreground",
            !hasQuery && "sr-only",
          )}
          aria-live="polite"
        >
          {t("battleUi.log.search.counter", {
            current: currentMatchNumber,
            total: totalMatches,
          })}
        </span>
        {hasQuery ? (
          <>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("battleUi.log.search.previous")}
              disabled={!hasResults}
              onClick={onPrevious}
            >
              <ChevronUp className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("battleUi.log.search.next")}
              disabled={!hasResults}
              onClick={onNext}
            >
              <ChevronDown className="size-4" />
            </Button>
          </>
        ) : null}
      </div>
      {trailing}
    </div>
  );
};

import { useGetBattle } from "@lootlog/client/battlelog";
import { useEffect, useState, useRef } from "react";
import { useTranslation } from "@/i18n/translation";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ExternalLink,
} from "lucide-react";
import { DraggableWindow } from "@/components/draggable-window/draggable-window";
import { IconButton } from "@/components/ui/icon-button";
import { Button } from "@/components/ui/button";
import { LOOTLOG_APP_URL } from "@/config/app";
import { usePvpDetails } from "@/store/pvp-records.store";
import { BattleSummaryStats } from "./battle-summary-stats";
import { BattleSummaryShare } from "./battle-summary-share";
import { buildBattleSummary, previewSummary } from "./battle-summary-model";

type Props = {
  battleId: string | null;
  opponentId: number | null;
  index: number;
  count: number;
  onSelect: (index: number) => void;
  onClose: () => void;
  initiallyExpanded: boolean;
  seconds: number;
};

export function BattleSummaryCard({
  battleId,
  opponentId,
  index,
  count,
  onSelect,
  onClose,
  initiallyExpanded,
  seconds,
}: Props) {
  const { t } = useTranslation("battleSummary");
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);

  const { data, error, refetch, isPending } = useGetBattle(
    { battleId: battleId ?? "" },
    { query: { enabled: !!battleId, retry: false, staleTime: 30_000 } },
  );

  const summary =
    battleId === null ? previewSummary : data ? buildBattleSummary(data) : null;

  const paused = hover || focused || expanded || isPending;

  useAutoClose(paused, seconds, onClose);
  usePvpDetails(expanded ? opponentId : null);

  return (
    <div
      className="ll:contents"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setFocused(false);
      }}
    >
      <DraggableWindow
        id="battle-summary"
        isOpen
        title={
          battleId === null
            ? t("preview")
            : summary
              ? t(summary.result)
              : t("title")
        }
        onClose={onClose}
        heightMode="auto-up-to-max"
        maxContentHeight={380}
        contentClassName="ll:overflow-y-auto"
      >
        <div className="ll:flex ll:flex-col ll:gap-1 ll:px-1 ll:text-xs ll:tabular-nums">
          {summary ? (
            <BattleSummaryStats
              summary={summary}
              expanded={expanded}
              opponentId={opponentId}
            />
          ) : error ? (
            <Button variant="quiet" size="xs" onClick={() => void refetch()}>
              {t("retry")}
            </Button>
          ) : (
            <span role="status">{t("loading")}</span>
          )}
          <div className="ll:flex ll:items-center ll:gap-1">
            {battleId && count > 1 && (
              <>
                <IconButton
                  label={t("older")}
                  onClick={() => onSelect(index + 1)}
                  disabled={index >= count - 1}
                >
                  <ChevronLeft />
                </IconButton>
                <span>
                  {count - index}/{count}
                </span>
                <IconButton
                  label={t("newer")}
                  onClick={() => onSelect(index - 1)}
                  disabled={index === 0}
                >
                  <ChevronRight />
                </IconButton>
              </>
            )}
            {battleId && (
              <a
                className="ll:ml-auto ll:flex ll:items-center ll:gap-1 ll:text-primary ll:hover:underline"
                href={`${LOOTLOG_APP_URL}/@me/battle-panel/battles/${encodeURIComponent(battleId)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("open")}
                <ExternalLink size={12} />
              </a>
            )}
            <IconButton
              label={t(expanded ? "collapse" : "expand")}
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? <ChevronUp /> : <ChevronDown />}
            </IconButton>
          </div>
          {expanded && battleId && data && (
            <BattleSummaryShare battleId={battleId} isPublic={data.public} />
          )}
        </div>
      </DraggableWindow>
    </div>
  );
}

function useAutoClose(paused: boolean, seconds: number, onClose: () => void) {
  const elapsed = useRef(0);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- pauses the window's auto-close timer during user interaction
  useEffect(() => {
    if (!seconds || paused) return;
    const start = performance.now();

    const timer = setTimeout(
      onClose,
      Math.max(0, seconds * 1000 - elapsed.current),
    );

    return () => {
      clearTimeout(timer);
      elapsed.current += performance.now() - start;
    };
  }, [seconds, paused, onClose]);
}

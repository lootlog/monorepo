import { formatDuration } from "@/utils/date/format-duration";
import { PillToggleGroup } from "@/components/common/pill-toggle-group";
import { Button } from "@lootlog/ui/components/button";
import { Slider } from "@lootlog/ui/components/slider";
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ReplaySpeed } from "./use-battle-replay-player";

type BattleReplayControlsProps = {
  readonly isPlaying: boolean;
  readonly isExporting: boolean;
  readonly currentTimeMs: number;
  readonly totalDurationMs: number;
  readonly currentTurn: number;
  readonly totalTurns: number;
  readonly speed: ReplaySpeed;
  readonly onTogglePlay: () => void;
  readonly onRestart: () => void;
  readonly onStepTurn: (direction: -1 | 1) => void;
  readonly onSeek: (timeMs: number) => void;
  readonly onSpeedChange: (speed: ReplaySpeed) => void;
};

const SPEED_OPTIONS = [
  { value: "0.5", label: "0,5×" },
  { value: "1", label: "1×" },
  { value: "2", label: "2×" },
] as const;

const formatClock = (ms: number) =>
  formatDuration(Math.max(0, Math.floor(ms / 1000)), "countdown");

export function BattleReplayControls({
  isPlaying,
  isExporting,
  currentTimeMs,
  totalDurationMs,
  currentTurn,
  totalTurns,
  speed,
  onTogglePlay,
  onRestart,
  onStepTurn,
  onSeek,
  onSpeedChange,
}: BattleReplayControlsProps) {
  const { t } = useTranslation();
  const PlayIcon = isPlaying ? Pause : Play;

  const playLabel = isPlaying
    ? t("battlePanel.single.replay.pause")
    : t("battlePanel.single.replay.play");

  return (
    <div className="@container flex shrink-0 flex-col gap-2 border-t bg-background px-3 py-3 sm:px-4">
      <div className="flex items-center gap-3">
        <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
          {formatClock(currentTimeMs)}
        </span>
        <Slider
          aria-label={t("battlePanel.single.replay.scrubLabel")}
          className="min-w-0 [&>div]:min-h-7"
          aria-valuetext={formatClock(currentTimeMs)}
          min={0}
          max={Math.max(1, Math.round(totalDurationMs))}
          step={16}
          value={[Math.round(currentTimeMs)]}
          disabled={isExporting}
          onValueChange={(nextValue) => {
            const first = Array.isArray(nextValue) ? nextValue[0] : nextValue;

            if (first !== undefined) onSeek(first);
          }}
        />
        <span className="shrink-0 text-right text-xs font-medium tabular-nums text-muted-foreground">
          {formatClock(totalDurationMs)}
        </span>
      </div>

      <div className="flex flex-col gap-2 @[28rem]:flex-row @[28rem]:items-center @[28rem]:justify-between">
        <div className="flex items-center gap-1.5">
          <Button
            size="default"
            className="flex-1 @[28rem]:flex-none @[28rem]:min-w-24"
            variant="default"
            onClick={onTogglePlay}
            disabled={isExporting}
          >
            <PlayIcon className="size-4" />
            <span>{playLabel}</span>
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t("battlePanel.single.replay.restart")}
            onClick={onRestart}
            disabled={isExporting}
          >
            <RotateCcw className="size-3.5" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t("battlePanel.single.replay.previousTurn")}
            onClick={() => onStepTurn(-1)}
            disabled={isExporting}
          >
            <SkipBack className="size-3.5" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t("battlePanel.single.replay.nextTurn")}
            onClick={() => onStepTurn(1)}
            disabled={isExporting}
          >
            <SkipForward className="size-3.5" />
          </Button>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-medium tabular-nums text-muted-foreground">
            {t("battlePanel.single.replay.turnShort", {
              current: currentTurn,
              total: totalTurns,
            })}
          </span>
          <PillToggleGroup
            label={t("battlePanel.single.replay.speedLabel")}
            disabled={isExporting}
            options={SPEED_OPTIONS}
            value={speed}
            onValueChange={onSpeedChange}
          />
        </div>
      </div>
    </div>
  );
}

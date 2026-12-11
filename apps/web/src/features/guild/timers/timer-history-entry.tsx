import type { TimerHistoryResponseDto } from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import { upperFirst } from "es-toolkit";
import { Plus, RotateCcw, Trash2, Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { MemberWithCharacter } from "@/components/common/member-with-character";
import {
  DATE_TIME_WITH_SECONDS_FORMAT,
  timestampToDate,
} from "@/utils/date/parse-timestamp-to-date";

const ACTION_ICONS = {
  CREATE: Plus,
  RESET: RotateCcw,
  DELETE: Trash2,
  RESTORE: Undo2,
} satisfies Record<TimerHistoryResponseDto["action"], typeof Plus>;

const FACT_LABEL_CLASS = "text-xs text-muted-foreground";

type TimerHistoryEntryProps = {
  entry: TimerHistoryResponseDto;
  showTimer: boolean;
  showWorld: boolean;
  isRestoring: boolean;
  onRestore: (entry: TimerHistoryResponseDto) => void;
};

export const TimerHistoryEntry = ({
  entry,
  showTimer,
  showWorld,
  isRestoring,
  onRestore,
}: TimerHistoryEntryProps) => {
  const { t } = useTranslation();
  const ActionIcon = ACTION_ICONS[entry.action];
  const action = t(`timers.history.actions.${entry.action}`);

  const spawnTimes = [
    { label: t("timers.details.minSpawnTime"), at: entry.minSpawnTime },
    { label: t("timers.details.maxSpawnTime"), at: entry.maxSpawnTime },
  ].filter((time): time is { label: string; at: string } => time.at !== null);

  const restoreLabel = t(
    entry.action === "RESET"
      ? "timers.history.undoReset"
      : "timers.history.restore",
  );

  return (
    <article className="flex items-start gap-3 px-4 py-4 sm:px-5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <ActionIcon aria-hidden="true" className="size-4" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <h3 className="text-sm leading-5 font-semibold break-words">
              {showTimer
                ? `${action}: ${entry.npc?.name ?? entry.timerKey}`
                : action}
            </h3>
            <span className="text-xs text-muted-foreground tabular-nums">
              {timestampToDate(entry.createdAt, DATE_TIME_WITH_SECONDS_FORMAT)}
              {showWorld && ` · ${upperFirst(entry.world)}`}
            </span>
          </div>
          {entry.canRestore && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0"
              loading={isRestoring}
              onClick={() => onRestore(entry)}
              icon=<Undo2 className="size-4" />
            >
              {restoreLabel}
            </Button>
          )}
        </div>
        <MemberWithCharacter
          member={{
            memberId: entry.member.id,
            name: entry.member.name,
            avatarUrl: entry.member.avatar,
          }}
          character={entry.actorCharacter}
        />
        {spawnTimes.length > 0 && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
            {spawnTimes.map((time) => (
              <div key={time.label} className="min-w-0">
                <dt className={FACT_LABEL_CLASS}>{time.label}</dt>
                <dd className="text-xs font-medium tabular-nums">
                  {timestampToDate(time.at, DATE_TIME_WITH_SECONDS_FORMAT)}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </article>
  );
};

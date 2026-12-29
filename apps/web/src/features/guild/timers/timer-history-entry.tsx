import {
  WORKSPACE_LIST_TITLE_CLASS,
  WORKSPACE_LIST_ROW_CLASS,
  WORKSPACE_LIST_META_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import { TimerSpawnTimes } from "./timer-spawn-times";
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

  const restoreLabel = t(
    entry.action === "RESET"
      ? "timers.history.undoReset"
      : "timers.history.restore",
  );

  return (
    <article className={cn(WORKSPACE_LIST_ROW_CLASS, "flex items-start")}>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <ActionIcon aria-hidden="true" className="size-4" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex min-w-0 flex-wrap items-start gap-2">
          <div className="flex min-w-0 flex-auto basis-36 flex-col">
            <h3 className={WORKSPACE_LIST_TITLE_CLASS}>
              {showTimer
                ? `${action}: ${entry.npc?.name ?? entry.timerKey}`
                : action}
            </h3>
            <span
              className={cn(
                WORKSPACE_LIST_META_CLASS,
                "tabular-nums wrap-anywhere",
              )}
            >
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
          compact
          member={{
            memberId: entry.member.id,
            name: entry.member.name,
            avatarUrl: entry.member.avatar,
          }}
          character={entry.actorCharacter}
        />
        <TimerSpawnTimes
          minSpawnTime={entry.minSpawnTime}
          maxSpawnTime={entry.maxSpawnTime}
        />
      </div>
    </article>
  );
};

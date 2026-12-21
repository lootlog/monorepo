import { useLootlogGuilds } from "@/hooks/use-lootlog-guilds";
import { TIMER_ACTION_CAPABILITIES } from "@lootlog/domain/npc-permissions";
import { useGuildsAllowing } from "@/hooks/api/use-guilds-allowing";
import { useState, type FC } from "react";
import {
  Popover,
  preservePopoverOnMenuPress,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ContextMenuItem } from "@/components/ui/context-menu";
import type { TimerWithTimeLeft } from "@/features/timers/utils/timers-utils";
import { TimerActionConfirmation } from "@/features/timers/components/timer-action-confirmation";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/i18n/translation";
import { Loader2, Trash2 } from "lucide-react";

type DeleteTimerPopoverProps = {
  timer: TimerWithTimeLeft;
  onDeleteTimer: (guildId: string, timerKey: string) => Promise<boolean>;
  pending: boolean;
};

export const DeleteTimerPopover: FC<DeleteTimerPopoverProps> = ({
  timer,
  onDeleteTimer,
  pending,
}) => {
  const { t } = useTranslation("timers");
  const [open, setOpen] = useState(false);

  const {
    guildsQuery: { data: guilds },
  } = useLootlogGuilds();

  const guildEntries = timer.mergedGuildIds ?? [];

  const uniqueGuildIds = Array.from(
    new Set(guildEntries.map((entry) => entry.guildId)),
  );

  const deleteAccess = useGuildsAllowing(
    uniqueGuildIds,
    TIMER_ACTION_CAPABILITIES.delete,
  );

  const permissionsLoading = deleteAccess.pending.size > 0;

  const guildsWithPermissions = uniqueGuildIds.flatMap((guildId) => {
    const entry = guildEntries.find((e) => e.guildId === guildId);

    if (!deleteAccess.allowed.has(guildId) || !entry?.timerKey) return [];

    return [{ guildId, timerKey: entry.timerKey }];
  });

  if (permissionsLoading) {
    return (
      <ContextMenuItem disabled>
        <Loader2 className="ll:mr-2 ll:size-4 ll:animate-spin ll:motion-reduce:animate-none" />
        {t("contextMenu.loadingPermissions")}
      </ContextMenuItem>
    );
  }

  if (guildsWithPermissions.length === 0) {
    return null;
  }

  const [guild, ...otherGuilds] = guildsWithPermissions;

  if (guild && otherGuilds.length === 0) {
    return (
      <TimerActionConfirmation
        action="delete"
        timerName={timer.npc.name}
        scopeLabel={
          guilds?.find((entry) => entry.id === guild.guildId)?.name ??
          guild.guildId
        }
        pending={pending}
        onConfirm={() => onDeleteTimer(guild.guildId, guild.timerKey)}
      />
    );
  }

  return (
    <Popover open={open} onOpenChange={preservePopoverOnMenuPress(setOpen)}>
      <PopoverTrigger asChild>
        <ContextMenuItem
          disabled={pending}
          className="ll:text-destructive ll:hover:bg-destructive/15 ll:data-[highlighted]:bg-destructive/15 ll:focus-visible:bg-destructive/15"
          onSelect={(e) => {
            e.preventDefault();
            setOpen(true);
          }}
        >
          <Trash2 className="ll:h-4 ll:w-4 ll:mr-2" />
          {t("contextMenu.delete")}
        </ContextMenuItem>
      </PopoverTrigger>
      <PopoverContent
        className="ll-action-menu ll:w-64 ll:p-0 ll:overflow-hidden"
        side="right"
        align="start"
        finalFocus={false}
      >
        <div className="ll:flex ll:flex-col ll:gap-0">
          <p className="ll:text-xs ll:font-semibold ll:m-0 ll:px-2 ll:py-2 ll:text-muted-foreground">
            {t("contextMenu.deleteChooseGuild")}
          </p>
          {guildsWithPermissions.map((guild) => {
            const guildData = guilds?.find((g) => g.id === guild.guildId);

            return (
              <TimerActionConfirmation
                key={guild.guildId}
                action="delete"
                timerName={timer.npc.name}
                scopeLabel={guildData?.name ?? guild.guildId}
                pending={pending}
                onConfirm={() => onDeleteTimer(guild.guildId, guild.timerKey)}
                onConfirmed={() => setOpen(false)}
                trigger={
                  <Button
                    size="xs"
                    type="button"
                    variant="menu-destructive"
                    disabled={pending}
                    className="ll:text-left"
                  >
                    {guildData?.name ?? guild.guildId}
                  </Button>
                }
              />
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
};

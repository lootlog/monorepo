import type { BattlesListResponseDtoBattlesItem } from "@lootlog/client/battlelog";
import type { useBattleTableActions } from "@/features/user/battle-panel/battle-panel-battles-list/hooks/use-battle-table-actions";
import { Button } from "@lootlog/ui/components/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { Copy, Lock, Share2, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LIST_TILE_ACTIONS_CLASS } from "@lootlog/ui/lib/list-tile";

export function DashboardRecentBattleActions({
  battle,
  actions,
}: {
  battle: BattlesListResponseDtoBattlesItem;
  actions: ReturnType<typeof useBattleTableActions>;
}) {
  const { t } = useTranslation();

  const shareAction = battle.public
    ? {
        key: "copyLink",
        icon: Copy,
        onClick: () => actions.handleCopyLink(battle.id),
      }
    : {
        key: "share",
        icon: Share2,
        onClick: () => actions.handleShare(battle.id),
      };

  const buttons = [
    shareAction,
    ...(battle.public
      ? [
          {
            key: "hide",
            icon: Lock,
            onClick: () => actions.handleUnshare(battle.id),
          },
        ]
      : []),
    {
      key: "delete",
      icon: Trash2,
      onClick: () => actions.setSingleDeleteBattle(battle),
    },
  ];

  return (
    <div className={LIST_TILE_ACTIONS_CLASS}>
      {buttons.map(({ key, icon: Icon, onClick }) => (
        <Tooltip key={key}>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant={key === "delete" ? "ghost-destructive" : "ghost"}
                size="icon-sm"
                aria-label={t(`battlePanel.actions.${key}`)}
                disabled={actions.isRowActionBusy}
                onClick={onClick}
                className={
                  key === "delete"
                    ? undefined
                    : "text-muted-foreground hover:text-primary"
                }
              >
                <Icon className="size-3.5" />
              </Button>
            }
          />
          <TooltipContent sideOffset={4}>
            {t(`battlePanel.actions.${key}`)}
          </TooltipContent>
        </Tooltip>
      ))}
    </div>
  );
}

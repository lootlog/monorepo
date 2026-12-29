import { Badge } from "@lootlog/ui/components/badge";
import { badgeVariants } from "@lootlog/ui/lib/badge-variants";
import { ThemedIcon } from "@lootlog/ui/components/themed-icon";
import type { BattleListItem } from "@/lib/api/battlelog-types";
import { upperFirst } from "es-toolkit";
import { useTranslation } from "react-i18next";
import { Award, Globe, Swords } from "lucide-react";
import { cn } from "cn";

export type BattleTagActions = {
  onMatchmakingClick?: () => void;
  onPhClick?: () => void;
  onWorldClick?: (world: string) => void;
};

export const BattleTags = ({
  battle,
  onMatchmakingClick,
  onPhClick,
  onWorldClick,
}: BattleTagActions & { battle: BattleListItem }) => {
  const { t } = useTranslation();

  const ph = battle.warriors.find(
    (warrior) => warrior.originalId === battle.characterId,
  )?.ph;

  const tags = [
    {
      visible: true,
      label: upperFirst(battle.world),
      icon: Globe,
      action: onWorldClick && (() => onWorldClick(battle.world)),
      variant: "outline",
    },
    {
      visible: Boolean(ph),
      label: t("battlePanel.bulk.honorPointsShort"),
      icon: Award,
      action: onPhClick,
      variant: "timer",
    },
    {
      visible: battle.matchmaking,
      label: t("battlePanel.filters.matchmaking"),
      icon: Swords,
      action: onMatchmakingClick,
      variant: "live",
    },
  ] as const;

  return (
    <div className="pointer-events-none relative flex min-w-0 flex-wrap items-center gap-x-1 gap-y-0.5 max-xl:z-10">
      {tags.map(({ visible, label, icon, action, variant }) => {
        if (!visible) return null;

        const content = (
          <>
            <ThemedIcon icon={icon} aria-hidden className="size-3.5 shrink-0" />
            <span className="truncate">{label}</span>
          </>
        );

        return action ? (
          <button
            key={variant}
            type="button"
            data-battle-table-action
            aria-label={t("battlePanel.list.filterBy", { value: label })}
            title={t("battlePanel.list.filterBy", { value: label })}
            onClick={action}
            className={cn(
              badgeVariants({ variant, size: "sm" }),
              "pointer-events-auto min-h-6 max-w-full text-xs cursor-pointer focus-ring hover:bg-primary/10 hover:text-primary",
            )}
          >
            {content}
          </button>
        ) : (
          <Badge
            key={variant}
            variant={variant}
            size="sm"
            className="max-w-full"
          >
            {content}
          </Badge>
        );
      })}
      {battle.public && (
        <Badge variant="tinted" size="sm">
          {t("battleUi.metadata.public")}
        </Badge>
      )}
    </div>
  );
};

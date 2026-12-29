import type { BattleTagActions } from "../../components/battle-tags";
import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { BattlePanelBattleCard } from "@/features/user/battle-panel/components/battle-panel-battle-card";
import { BattlePanelBattleCardSkeleton } from "@/features/user/battle-panel/components/battle-panel-battle-card-skeleton";
import type { BattleListItem } from "@/lib/api/battlelog-types";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

type BattlesCardListProps = {
  tagActions: BattleTagActions;
  battles: BattleListItem[];
  isLoading: boolean;
  isRefreshing: boolean;
  loadingRowCount: number;
  selectedBattleIds: ReadonlySet<string>;
  renderBattleActions: (battle: BattleListItem) => ReactNode;
  handleSelectionChange: ComponentProps<
    typeof BattlePanelBattleCard
  >["onSelectionChange"];
};

export const BattlesCardList = ({
  tagActions,
  battles,
  isLoading,
  isRefreshing,
  loadingRowCount,
  selectedBattleIds,
  renderBattleActions,
  handleSelectionChange,
}: BattlesCardListProps) => {
  return (
    <div
      aria-busy={isLoading || isRefreshing}
      className={cn("flex flex-col", isRefreshing && "opacity-60")}
    >
      {isLoading ? (
        <CardListSkeleton
          rows={loadingRowCount}
          className="flex flex-col"
          card={<BattlePanelBattleCardSkeleton />}
        />
      ) : (
        battles.map((battle) => (
          <BattlePanelBattleCard
            tagActions={tagActions}
            key={battle.id}
            actions={renderBattleActions(battle)}
            battle={battle}
            isChecked={selectedBattleIds.has(battle.id)}
            onSelectionChange={handleSelectionChange}
          />
        ))
      )}
    </div>
  );
};

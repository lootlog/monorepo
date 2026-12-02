import { Swords } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { t } from "@/i18n/messages";

export type FightBlocker = "missingProfession" | "itemsLoading" | "itemsFailed";

export function FightEmptyState({
  blocker,
  onSimulate,
}: {
  blocker: FightBlocker | null;
  onSimulate: () => void;
}) {
  return (
    <EmptyState
      icon={Swords}
      title={t("fightPage.emptyTitle")}
      description={
        blocker === null
          ? t("fightPage.notSimulated")
          : t(`fightPage.${blocker}`)
      }
      action={
        blocker === null ? (
          <Button size="sm" onClick={onSimulate}>
            <Swords aria-hidden="true" />
            {t("fightPage.simulate")}
          </Button>
        ) : null
      }
    />
  );
}

import { ThemedIcon } from "@lootlog/ui/components/themed-icon";
import { Swords } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

export function BattleMatchup({
  team,
  opponents,
}: {
  team: ReactNode;
  opponents: ReactNode;
}) {
  const { t } = useTranslation();

  return (
    <div className="mt-2 grid min-w-0 grid-cols-[1fr_auto_1fr] items-center gap-2">
      <div className="min-w-0">
        <span className="sr-only">
          {t("battlePanel.list.columns.yourTeam")}
        </span>
        {team}
      </div>
      <ThemedIcon
        icon={Swords}
        aria-hidden
        className="size-4 text-muted-foreground"
      />
      <div className="min-w-0">
        <span className="sr-only">
          {t("battlePanel.list.columns.opponents")}
        </span>
        {opponents}
      </div>
    </div>
  );
}

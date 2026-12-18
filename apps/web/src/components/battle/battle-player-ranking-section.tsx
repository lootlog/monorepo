import { BandSection } from "@lootlog/ui/components/band-section";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@lootlog/ui/components/tabs";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import type { Battle } from "@/lib/api/battlelog-types";
import { useId, useState, type FC } from "react";
import { useTranslation } from "react-i18next";
import { BattlePlayerRankingRow } from "./battle-player-ranking-row";
import {
  BATTLE_RANKING_METRICS,
  getBattlePlayerRanking,
  type BattleRankingMetric,
} from "./utils/battle-player-ranking";

export type BattlePlayerRankingSectionProps = {
  battle: Battle;
};

export const BattlePlayerRankingSection: FC<
  BattlePlayerRankingSectionProps
> = ({ battle }) => {
  const { t } = useTranslation();
  const id = useId();
  const [metric, setMetric] = useState<BattleRankingMetric>("damageDealt");
  const ranking = getBattlePlayerRanking(battle, metric);

  return (
    <BandSection id={id} title={t("battleUi.ranking.title")} tiled>
      <Tabs
        value={metric}
        onValueChange={(value: BattleRankingMetric) => setMetric(value)}
        className="gap-0"
      >
        <TabsList
          variant="underline"
          size="band"
          aria-label={t("battleUi.ranking.metricLabel")}
        >
          {BATTLE_RANKING_METRICS.map((value) => (
            <TabsTrigger key={value} value={value}>
              {t(`battleUi.ranking.metrics.${value}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={metric}>
          <ol
            className={cn("flex flex-col gap-1.5 py-4", LIST_TILE_INSET_CLASS)}
          >
            {ranking.map((entry, index) => (
              <BattlePlayerRankingRow
                key={entry.warrior.originalId}
                entry={entry}
                isCurrentCharacter={
                  entry.warrior.originalId === battle.characterId
                }
                position={index + 1}
              />
            ))}
          </ol>
        </TabsContent>
      </Tabs>
    </BandSection>
  );
};

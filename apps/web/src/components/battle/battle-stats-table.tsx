import { ExpandableDataTable } from "./expandable-data-table";
import {
  getBattleStatsTableColumns,
  type BattleStatsExpansionType,
} from "./battle-stats-table-columns-full";
import { BattleStatsTableHeader } from "./battle-stats-table-header";
import { useId, useState } from "react";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { useTranslation } from "react-i18next";
import type { Battle } from "@/lib/api/battlelog-types";

interface BattleStatsTableProps {
  battle: Battle;
  headerTitle: string;
}

export function BattleStatsTable({
  battle,
  headerTitle,
}: BattleStatsTableProps) {
  const { t } = useTranslation();
  const headingId = useId();

  const [expandedRows, setExpandedRows] = useState<
    Map<string, BattleStatsExpansionType>
  >(new Map());

  const userTeam = battle.warriors.find(
    (w) => w.originalId === battle.characterId,
  )?.team;

  const toggleExpansion = (
    warriorId: string,
    expansionType: BattleStatsExpansionType,
  ) => {
    setExpandedRows((prev) => {
      const newMap = new Map(prev);

      if (newMap.get(warriorId) === expansionType) {
        newMap.delete(warriorId);
      } else {
        newMap.set(warriorId, expansionType);
      }

      return newMap;
    });
  };

  const sortedWarriors = [...battle.warriors].sort((a, b) => {
    if (a.team === userTeam && b.team !== userTeam) return -1;

    if (a.team !== userTeam && b.team === userTeam) return 1;

    return a.team - b.team;
  });

  const currentColumns = getBattleStatsTableColumns({
    characterId: battle.characterId,
    expandedRows,
    onToggleExpansion: toggleExpansion,
    rankingMaxima: {
      damageDealt: Math.max(...battle.warriors.map((w) => w.damageDealt)),
      damageTaken: Math.max(...battle.warriors.map((w) => w.damageTaken)),
    },
    t,
    userTeam,
  });

  return (
    <section aria-labelledby={headingId} className="isolate w-full">
      <BattleStatsTableHeader id={headingId} title={headerTitle} />
      <ScrollArea className="min-h-0 w-full max-w-screen">
        <ExpandableDataTable
          columns={currentColumns}
          data={sortedWarriors}
          expandedRows={expandedRows}
        />
      </ScrollArea>
    </section>
  );
}

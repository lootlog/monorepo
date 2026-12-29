import { NpcTypeLabel } from "@/components/common/npc-type-label";
import type { UserKillAnalyticsResponseDto } from "@lootlog/client/main";
import { formatLevel } from "@lootlog/domain/profession";
import { upperFirst } from "es-toolkit";

type StatisticsNpcDetailsProps = {
  npc: UserKillAnalyticsResponseDto["npcs"][number];
  showWorld?: boolean;
};

export function StatisticsNpcDetails({
  npc,
  showWorld,
}: StatisticsNpcDetailsProps) {
  return (
    <>
      <NpcTypeLabel type={npc.npcType} /> {formatLevel(npc.npcLvl, npc.npcProf)}
      {showWorld && ` · ${upperFirst(npc.world)}`}
    </>
  );
}

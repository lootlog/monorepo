export type NpcTileNpc = {
  icon?: string | null;
  lvl?: number | null;
  name: string;
  type?: string | null;
};

export function npcTileData(npc: {
  npcName: string;
  npcIcon?: string | null;
  npcLvl?: number | null;
  npcType?: string | null;
}): NpcTileNpc {
  return {
    name: npc.npcName,
    icon: npc.npcIcon,
    lvl: npc.npcLvl,
    type: npc.npcType,
  };
}

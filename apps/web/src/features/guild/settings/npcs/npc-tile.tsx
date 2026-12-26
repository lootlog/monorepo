import { SettingsTileContent } from "../components/settings-tile-content";
import { MetaItem } from "@/components/common/meta-item";
import {
  getListTileLinkClassName,
  LIST_TILE_RULE_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import type { LootlogConfigNpcResponseDto as LootlogConfigNpc } from "@lootlog/client/main";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { NpcTypeLabel } from "@/components/common/npc-type-label";
import { useTranslation } from "react-i18next";
import { NPC_RARITY_CONFIG } from "./npc-rarity-config";
import { NpcRarityMarks } from "./npc-rarity-marks";

type NpcTileProps = {
  guildId: string;
  npc: LootlogConfigNpc;
};

export const NpcTile = ({ guildId, npc }: NpcTileProps) => {
  const { t } = useTranslation();

  const enabledRarities = NPC_RARITY_CONFIG.filter((rarity) =>
    npc.allowedRarities.includes(rarity.key),
  );

  return (
    <div data-list-tile className={LIST_TILE_RULE_CLASS}>
      <Link
        to="/$guildId/settings/npcs/$npcId"
        params={{ guildId, npcId: String(npc.id) }}
        className={cn(
          getListTileLinkClassName(false),
          LIST_TILE_HOVER_CLASS,
          "group/tile",
        )}
      >
        <SettingsTileContent
          title={<NpcTypeLabel type={npc.npcType} />}
          marks={
            <span className="flex shrink-0 items-center gap-1">
              <NpcRarityMarks rarities={enabledRarities} side="top" />
            </span>
          }
        >
          <MetaItem className="whitespace-normal leading-5">
            {enabledRarities.length > 0
              ? t("settings.npcs.rarityCountCompact", {
                  count: enabledRarities.length,
                  total: NPC_RARITY_CONFIG.length,
                })
              : t("settings.npcs.noRarities")}
          </MetaItem>
        </SettingsTileContent>
      </Link>
    </div>
  );
};

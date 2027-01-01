import { useCharacterTooltipCatchingGuilds } from "@/hooks/game-events/use-character-tooltip-catching-guilds";
import { useCharacterTooltipGameEvents } from "@/hooks/game-events/use-character-tooltip-game-events";
import { useOnlineCharacterOwners } from "@/hooks/game-events/use-online-character-owners";
import { useOtherCatchingGuildGlow } from "@/hooks/game-events/use-other-catching-guild-glow";
import { useWhoIsHereLootlogHighlight } from "@/hooks/game-events/use-who-is-here-lootlog-highlight";
import { usePvpRecordsSync } from "@/store/pvp-records.store";
import { usePvpMarkers } from "@/features/pvp-markers/use-pvp-markers";

export const CharacterTooltips = () => {
  useCharacterTooltipCatchingGuilds();
  useCharacterTooltipGameEvents();
  useOnlineCharacterOwners();
  useOtherCatchingGuildGlow();
  useWhoIsHereLootlogHighlight();
  usePvpRecordsSync();
  usePvpMarkers();

  return null;
};

import { useState } from "react";
import { useGetWorldMap, getGetWorldMapQueryKey } from "@lootlog/client/main";
import type { CatalogNpcDto } from "@lootlog/client/catalog";
import { WorldMap } from "@lootlog/ui/components/world-map";
import { t } from "@/i18n/messages";

export function NpcWorldMap({ npc }: { npc: CatalogNpcDto }) {
  const [open, setOpen] = useState(false);
  const [mapId, setMapId] = useState<number>();
  const params = { npcName: npc.name };

  const maps = useGetWorldMap(params, {
    query: {
      queryKey: getGetWorldMapQueryKey(params),
      enabled: open,
      staleTime: 3600000,
    },
  });

  return (
    <details
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="min-w-0 rounded-md border"
    >
      <summary className="focus-ring-inset cursor-pointer p-3 text-sm font-medium">
        {t("catalog.spawnMaps")}
      </summary>
      {open && (
        <WorldMap
          areas={maps.data}
          npcName={npc.name}
          level={npc.lvl}
          selected={mapId}
          onSelect={setMapId}
          error={maps.isError}
          retry={() => void maps.refetch()}
        />
      )}
    </details>
  );
}

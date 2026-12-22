import { useState } from "react";
import { useGetWorldMap, getGetWorldMapQueryKey } from "@lootlog/client/main";
import type { CatalogNpcDto } from "@lootlog/client/catalog";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@lootlog/ui/components/accordion";
import { WorldMap } from "@lootlog/ui/components/world-map";
import { t } from "@/i18n/messages";

const SPAWN_MAPS = "spawn-maps";

export function NpcWorldMap({ npc }: { npc: CatalogNpcDto }) {
  const [open, setOpen] = useState<string[]>([]);
  const [mapId, setMapId] = useState<number>();
  const params = { npcName: npc.name };

  const maps = useGetWorldMap(params, {
    query: {
      queryKey: getGetWorldMapQueryKey(params),
      enabled: open.length > 0,
      staleTime: 3600000,
    },
  });

  return (
    <Accordion
      value={open}
      onValueChange={setOpen}
      className="min-w-0 rounded-md border"
    >
      <AccordionItem value={SPAWN_MAPS}>
        <AccordionTrigger className="cursor-pointer rounded-md p-3 focus-ring-inset">
          {t("catalog.spawnMaps")}
        </AccordionTrigger>
        <AccordionContent className="pt-0">
          <WorldMap
            className="p-3 pt-0"
            areas={maps.data}
            npcName={npc.name}
            level={npc.lvl}
            selected={mapId}
            onSelect={setMapId}
            error={maps.isError}
            retry={() => void maps.refetch()}
          />
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

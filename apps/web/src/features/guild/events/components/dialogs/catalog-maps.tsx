import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import { useGetWorldMap, getGetWorldMapQueryKey } from "@lootlog/client/main";
import type { DraftTarget } from "./use-event-create-dialog";
import { QueryErrorNotice } from "@/components/common/query-error-notice";

type CatalogMap = { id: number; name: string };

export function CatalogMaps({
  target,
  onAdd,
}: {
  target: DraftTarget;
  onAdd: (added: CatalogMap[]) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const params = { npcName: target.npcName };

  const catalog = useGetWorldMap(params, {
    query: {
      queryKey: getGetWorldMapQueryKey(params),
      enabled: open,
      staleTime: 3600000,
    },
  });

  const assigned = new Set(target.maps.map((map) => map.mapId));

  const matches =
    catalog.data?.filter((area) =>
      area.spawns.some(
        (spawn) =>
          spawn.name === target.npcName &&
          (!target.npcId || spawn.kind === target.policy.npcType) &&
          (!target.npcLvl || spawn.lvl === target.npcLvl),
      ),
    ) ?? [];

  const additions = matches
    .filter((area) => !assigned.has(area.mapId))
    .map((area) => ({ id: area.mapId, name: area.name }));

  return (
    <div className="space-y-2">
      <Button
        variant="chip"
        type="button"
        aria-expanded={open}
        data-active={open || undefined}
        onClick={() => setOpen(!open)}
      >
        {t("events.wizard.lookup")}
      </Button>
      {open &&
        (catalog.isLoading ? (
          <p role="status">{t("common.loading")}</p>
        ) : catalog.error ? (
          <QueryErrorNotice
            message={t("events.error")}
            onRetry={() => void catalog.refetch()}
          />
        ) : (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground" role="status">
              {t(
                !matches.length
                  ? "events.wizard.unresolved"
                  : !additions.length
                    ? "events.wizard.existing"
                    : "events.wizard.catalogHint",
              )}
            </p>
            {additions.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onAdd(additions)}
                >
                  {t("events.wizard.importAll", { count: additions.length })}
                </Button>
                {additions.map((area) => (
                  <Button
                    variant="chip"
                    type="button"
                    key={area.id}
                    className="max-w-full"
                    onClick={() => onAdd([area])}
                  >
                    <Plus aria-hidden />
                    <span className="truncate">{area.name}</span>
                  </Button>
                ))}
              </div>
            )}
          </div>
        ))}
    </div>
  );
}

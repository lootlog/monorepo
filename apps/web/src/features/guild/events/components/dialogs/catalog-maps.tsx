import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import { useGetWorldMap } from "@lootlog/client/main";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { getCatalogMaps, type DraftTarget } from "../../utils/event-draft";

type CatalogMapsProps = {
  target: DraftTarget;
  onAdd: (added: { id: number; name: string }[]) => void;
};

export function CatalogMaps({ target, onAdd }: CatalogMapsProps) {
  const { t } = useTranslation();
  const catalog = useGetWorldMap({ npcName: target.npcName });

  if (catalog.isError)
    return (
      <QueryErrorNotice
        message={t("events.createDialog.catalogError")}
        onRetry={() => void catalog.refetch()}
        isRetrying={catalog.isFetching}
      />
    );

  const assigned = new Set(target.maps.map((map) => map.mapId));

  const additions = getCatalogMaps(target, catalog.data ?? []).filter(
    (map) => !assigned.has(map.id),
  );

  if (!additions.length) return null;

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => onAdd(additions)}
    >
      {t("events.createDialog.catalogAdd", { count: additions.length })}
    </Button>
  );
}

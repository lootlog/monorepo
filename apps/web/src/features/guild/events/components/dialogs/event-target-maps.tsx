import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useGetMaps, useGetMapTemplates } from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import { Label } from "@lootlog/ui/components/label";
import { GameMapPicker } from "@/components/common/game-map-picker";
import { filterAvailableGameMaps } from "@/utils/filter-available-game-maps";
import type { DraftTarget } from "../../utils/event-draft";
import { CatalogMaps } from "./catalog-maps";
import { MapChip } from "./map-chip";

type EventTargetMapsProps = {
  guildId: string;
  target: DraftTarget;
  onChange: (maps: DraftTarget["maps"]) => void;
};

export function EventTargetMaps({
  guildId,
  target,
  onChange,
}: EventTargetMapsProps) {
  const { t } = useTranslation();
  const searchId = useId();
  const [query, setQuery] = useState("");
  const { data: gameMaps } = useGetMaps();
  const { data: templates = [] } = useGetMapTemplates({ guildId });
  const assigned = new Set(target.maps.map((map) => map.mapId));

  const add = (added: { id: number; name: string }[]) =>
    onChange([
      ...target.maps,
      ...added.flatMap((map) =>
        assigned.has(map.id) ? [] : [{ mapId: map.id, mapName: map.name }],
      ),
    ]);

  return (
    <>
      {target.maps.length > 0 && (
        <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto overscroll-contain">
          {target.maps.map((map) => (
            <MapChip
              key={map.mapId}
              map={map}
              onDelete={() =>
                onChange(target.maps.filter((item) => item.mapId !== map.mapId))
              }
            />
          ))}
        </div>
      )}
      <CatalogMaps target={target} onAdd={add} />
      {templates.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">
            {t("events.maps.loadFromTemplate")}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {templates.map((template) => (
              <Button
                type="button"
                className="max-w-full"
                variant="outline"
                size="xs"
                key={template.id}
                onClick={() => add(template.maps)}
              >
                <span className="truncate">{template.name}</span>
              </Button>
            ))}
          </div>
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor={searchId}>{t("events.maps.searchMaps")}</Label>
        <GameMapPicker
          id={searchId}
          search={query}
          onSearchChange={setQuery}
          placeholder={t("events.maps.searchPlaceholder")}
          maps={filterAvailableGameMaps(gameMaps, assigned, query)}
          onAdd={(map) => add([map])}
          onAddAll={add}
          noResultsLabel={t("events.maps.noResults", { query })}
          hintLabel={t("events.maps.searchHint")}
        />
      </div>
    </>
  );
}

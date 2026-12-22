import { Trash2, X } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useGetMaps, useGetMapTemplates } from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import { Label } from "@lootlog/ui/components/label";
import { GameMapPicker } from "@/components/common/game-map-picker";
import { filterAvailableGameMaps } from "@/utils/filter-available-game-maps";
import { CatalogMaps } from "./catalog-maps";
import type { DraftTarget } from "./use-event-create-dialog";

type WizardTargetMapsProps = {
  guildId: string;
  target: DraftTarget;
  onChange: (maps: NonNullable<DraftTarget["maps"]>) => void;
  onRemove: () => void;
};

export function WizardTargetMaps({
  guildId,
  target,
  onChange,
  onRemove,
}: WizardTargetMapsProps) {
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
    <div className="space-y-4 rounded-lg border p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="min-w-0 font-semibold wrap-anywhere">
          {t("events.wizard.mapsFor", { name: target.npcName })}
        </h3>
        <Button
          type="button"
          variant="ghost-destructive"
          size="sm"
          aria-label={t("events.wizard.remove", { name: target.npcName })}
          onClick={onRemove}
        >
          <Trash2 aria-hidden />
          {t("events.wizard.removeTarget")}
        </Button>
      </div>
      <div className="space-y-2">
        <p className="text-xs font-semibold text-muted-foreground tabular-nums">
          {t("events.wizard.assigned", { count: target.maps.length })}
        </p>
        {target.maps.length > 0 ? (
          <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto overscroll-contain">
            {target.maps.map((map) => (
              <Button
                type="button"
                className="max-w-full"
                variant="outline"
                size="xs"
                aria-label={t("events.maps.remove", { name: map.mapName })}
                key={map.mapId}
                onClick={() =>
                  onChange(
                    target.maps.filter((item) => item.mapId !== map.mapId),
                  )
                }
              >
                <span className="truncate">{map.mapName}</span>
                <X aria-hidden />
              </Button>
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground">
            {t("events.maps.noMapsAssigned")}
          </p>
        )}
      </div>
      <CatalogMaps key={target.npcName} target={target} onAdd={add} />
      {templates.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground">
            {t("events.maps.loadFromTemplate")}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {templates.map((template) => (
              <Button
                type="button"
                className="max-w-full"
                variant="outline"
                size="sm"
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
        <Label htmlFor={searchId}>{t("events.wizard.maps")}</Label>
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
    </div>
  );
}

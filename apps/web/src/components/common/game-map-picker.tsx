import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { Spinner } from "@lootlog/ui/components/spinner";
import { MapPin, Plus, Search } from "lucide-react";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { SearchInput } from "@/components/ui/search-input";

const VISIBLE_MAPS = 50;

type GameMap = { id: number; name: string };

type GameMapPickerProps<Map extends GameMap> = {
  id: string;
  search: string;
  onSearchChange: (search: string) => void;
  placeholder: string;
  maps: Map[];
  onAdd: (map: Map) => void;
  onAddAll?: (maps: Map[]) => void;
  noResultsLabel: string;
  hintLabel: string;
  isAdding?: boolean;
};

export const GameMapPicker = <Map extends GameMap>({
  id,
  search,
  onSearchChange,
  placeholder,
  maps,
  onAdd,
  onAddAll,
  noResultsLabel,
  hintLabel,
  isAdding = false,
}: GameMapPickerProps<Map>) => {
  const { t } = useTranslation();
  const truncated = maps.length > VISIBLE_MAPS;

  return (
    <div className="space-y-2">
      <SearchInput
        id={id}
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
        placeholder={placeholder}
      />
      <ScrollArea className="relative h-48 rounded-lg border">
        {isAdding && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/80">
            <Spinner className="size-5 text-primary" />
          </div>
        )}
        {maps.length > 0 ? (
          <div className="divide-y">
            {maps.slice(0, VISIBLE_MAPS).map((map) => (
              <button
                key={map.id}
                type="button"
                disabled={isAdding}
                onClick={() => onAdd(map)}
                className="flex w-full items-center gap-3 px-3 py-2 text-left focus-ring-inset transition-colors enabled:cursor-pointer enabled:hover:bg-muted/40 disabled:cursor-default motion-reduce:transition-none"
              >
                <MapPin
                  aria-hidden
                  className="size-4 shrink-0 text-muted-foreground"
                />
                <span className="min-w-0 flex-1 text-sm break-words">
                  {map.name}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {map.id}
                </span>
                <Plus
                  aria-hidden
                  className="size-4 shrink-0 text-muted-foreground"
                />
              </button>
            ))}
          </div>
        ) : (
          <EmptyState
            compact
            scene={search ? "search" : undefined}
            icon={search ? Search : MapPin}
            title={search ? noResultsLabel : hintLabel}
          />
        )}
      </ScrollArea>
      {truncated && (
        <p role="status" className="text-xs text-muted-foreground tabular-nums">
          {t("common.mapPicker.truncated", {
            visible: VISIBLE_MAPS,
            total: maps.length,
          })}
        </p>
      )}
      {onAddAll && search.trim() && maps.length > 1 && !truncated && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isAdding}
          onClick={() => onAddAll(maps)}
        >
          <Plus aria-hidden />
          {t("common.mapPicker.addAll", { total: maps.length })}
        </Button>
      )}
    </div>
  );
};

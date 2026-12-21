import { Button } from "@lootlog/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import { MapPin, X } from "lucide-react";
import type { LocationData } from "./map-manage-dialog.types";
import { useTranslation } from "react-i18next";

interface MapChipProps {
  map: { id: string; mapId: number; mapName: string };
  locations: LocationData[];
  onDelete: () => void;
  onLocationChange: (locationId: string | null) => void;
  isDeleting: boolean;
  deletionDisabled: boolean;
}

export const MapChip = ({
  map,
  locations,
  onDelete,
  onLocationChange,
  isDeleting,
  deletionDisabled,
}: MapChipProps) => {
  const { t } = useTranslation();

  return (
    <div className="inline-flex max-w-full min-h-7 items-center gap-1 rounded-control border bg-muted pr-0.5 pl-2">
      <span className="min-w-0 wrap-anywhere text-xs font-medium">
        {map.mapName}
      </span>

      {locations.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-xs"
                type="button"
                aria-label={`${t("events.locations.addTo")}: ${map.mapName}`}
              />
            }
          >
            <MapPin className="size-3" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className="max-w-(--available-width) wrap-anywhere"
          >
            <DropdownMenuItem onClick={() => onLocationChange(null)}>
              {t("events.locations.noLocation")}
            </DropdownMenuItem>
            {locations.map((location) => (
              <DropdownMenuItem
                key={location.id}
                onClick={() => onLocationChange(location.id)}
              >
                {location.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      <Button
        variant="ghost-destructive"
        size="icon-xs"
        type="button"
        aria-label={t("events.maps.remove", { name: map.mapName })}
        icon=<X className="size-3" />
        onClick={onDelete}

        disabled={deletionDisabled}
        loading={isDeleting}
      />
    </div>
  );
};

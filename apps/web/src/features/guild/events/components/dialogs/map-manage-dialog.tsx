import { ScrollableDialogContent } from "@/components/common/scrollable-dialog-content";
import { IconDialogHeader } from "@/components/common/icon-dialog-header";
import { GameMapPicker } from "@/components/common/game-map-picker";
import { Button } from "@lootlog/ui/components/button";
import { Dialog, DialogFooter } from "@lootlog/ui/components/dialog";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { EventSelect } from "../shared/event-select";
import { Reorder } from "framer-motion";
import { useId } from "react";
import { FolderPlus, MapPin } from "lucide-react";
import { AssignedEventMaps } from "./assigned-event-maps";
import { EventMapTemplates } from "./event-map-templates";
import {
  useMapManageDialog,
  type MapManageDialogProps,
} from "./use-map-manage-dialog";

import { LocationItem } from "./location-item";

export const MapManageDialog = ({
  open,
  onOpenChange,
  guildId,
  eventId,
  hero,
}: MapManageDialogProps) => {
  const {
    t,
    newLocationName,
    setNewLocationName,
    handleCreateLocation,
    createLocation,
    displayedLocations,
    handleReorder,
    editingLocation,
    setEditingLocation,
    handleUpdateLocation,
    handleDeleteLocation,
    deleteLocation,
    isReordering,
    handleDragEnd,
    handleMoveLocation,
    heroLocations,
    handleDeleteMap,
    handleMapLocationChange,
    deleteMap,
    templates,
    isAdding,
    pendingTemplate,
    handleLoadTemplate,
    selectedLocationId,
    setSelectedLocationId,
    searchQuery,
    setSearchQuery,
    filteredGameMaps,
    handleAddMapFromGame,
  } = useMapManageDialog({ open, onOpenChange, guildId, eventId, hero });

  const locationNameInputId = useId();
  const mapSearchInputId = useId();

  const locationNames = new Map(
    heroLocations.map((location) => [location.id, location.name]),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <ScrollableDialogContent width="2xl">
        <IconDialogHeader
          icon={MapPin}
          title={t("events.maps.manage")}
          description={hero.npcName}
        />

        <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5">
          <div className="space-y-2">
            <Label htmlFor={locationNameInputId}>
              {t("events.locations.title")}
            </Label>

            <div className="flex gap-2">
              <Input
                id={locationNameInputId}
                value={newLocationName}
                onChange={(e) => setNewLocationName(e.target.value)}
                placeholder={t("events.locations.namePlaceholder")}
                className="min-w-0 flex-1"
                onKeyDown={(e) => {
                  if (
                    !createLocation.isPending &&
                    e.key === "Enter" &&
                    !e.nativeEvent.isComposing
                  )
                    handleCreateLocation();
                }}
              />
              <Button
                variant="outline"

                onClick={handleCreateLocation}
                loading={createLocation.isPending}
                icon=<FolderPlus />
                disabled={!newLocationName.trim()}
              >
                {t("events.locations.create")}
              </Button>
            </div>

            {displayedLocations.length > 0 && (
              <Reorder.Group
                axis="y"
                values={displayedLocations}
                onReorder={handleReorder}
                className="space-y-1.5"
              >
                {displayedLocations.map((location) => (
                  <LocationItem
                    key={location.id}
                    location={location}
                    editingLocation={editingLocation}
                    setEditingLocation={setEditingLocation}
                    handleUpdateLocation={handleUpdateLocation}
                    handleDeleteLocation={handleDeleteLocation}
                    isDeleting={
                      deleteLocation.isPending &&
                      deleteLocation.variables?.pathParams.locationId ===
                        location.id
                    }
                    deletionDisabled={deleteLocation.isPending}
                    isReordering={isReordering}
                    onDragEnd={handleDragEnd}
                    onMove={(offset) => handleMoveLocation(location.id, offset)}
                  />
                ))}
              </Reorder.Group>
            )}
          </div>

          <AssignedEventMaps
            maps={hero.maps}
            locations={heroLocations}
            deletingMapId={deleteMap.variables?.pathParams.mapId}
            deletionPending={deleteMap.isPending}
            onDelete={handleDeleteMap}
            onLocationChange={handleMapLocationChange}
          />
          <EventMapTemplates
            guildId={guildId}
            templates={templates}
            heroLocations={heroLocations}
            isAdding={isAdding}
            pendingTemplate={pendingTemplate}
            handleLoadTemplate={handleLoadTemplate}
          />
          {heroLocations.length > 0 && (
            <EventSelect
              label={t("events.locations.addTo")}
              value={selectedLocationId ?? ""}
              values={["", ...locationNames.keys()]}
              describe={(id) =>
                locationNames.get(id) ?? t("events.locations.noLocation")
              }
              onChange={(id) => setSelectedLocationId(id || null)}
            />
          )}
          <div className="space-y-2">
            <Label htmlFor={mapSearchInputId}>
              {t("events.maps.searchMaps")}
            </Label>
            <GameMapPicker
              id={mapSearchInputId}
              search={searchQuery}
              onSearchChange={setSearchQuery}
              placeholder={t("events.maps.searchPlaceholder")}
              maps={filteredGameMaps}
              onAdd={handleAddMapFromGame}
              noResultsLabel={t("events.maps.noResults", {
                query: searchQuery,
              })}
              hintLabel={t("events.maps.searchHint")}
              isAdding={isAdding}
            />
          </div>
        </div>

        <DialogFooter className="border-t bg-muted/30 px-5 py-3">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="w-full"
          >
            {t("events.common.close")}
          </Button>
        </DialogFooter>
      </ScrollableDialogContent>
    </Dialog>
  );
};

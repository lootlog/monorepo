import { Button } from "@lootlog/ui/components/button";
import { ConfirmDialog } from "@lootlog/ui/components/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import { QuickFilterPill } from "@lootlog/ui/components/quick-filter-pill";
import { QUICK_FILTER_COLORS } from "./quick-filter-colors";
import { cn } from "cn";
import {
  ArrowDown,
  ArrowUp,
  EllipsisVertical,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import type { LootFiltersState } from "./loot-filter-sections";

type LootQuickFiltersProps = {
  state: LootFiltersState;
  onEdit: (id: string | null) => void;
};

export const LootQuickFilters = ({ state, onEdit }: LootQuickFiltersProps) => {
  const { t, allQuickFilters, moveQuickFilter } = state;
  const [menuId, setMenuId] = useState<string | null>(null);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [targetId, setTargetId] = useState<string | null>(null);
  const removing = allQuickFilters.find((filter) => filter.id === removeId);

  return (
    <div className="space-y-2 px-4 pt-1 pb-4">
      <ul className="flex flex-wrap gap-1.5">
        {allQuickFilters.map((filter, index) => {
          const { id, label, icon, filters, isDefault } = filter;
          const previous = allQuickFilters[index - 1];
          const next = allQuickFilters[index + 1];
          const isApplied = state.isQuickFilterApplied(filters);

          return (
            <li
              key={id}
              className={cn(
                "flex min-w-0 grow items-center rounded-lg",
                !filter.isDefault && QUICK_FILTER_COLORS[filter.color],
                dragId === id && "opacity-50",
                dragId &&
                  targetId === id &&
                  dragId !== id &&
                  "ring-2 ring-ring",
              )}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("application/x-loot-filter", id);
                setDragId(id);
              }}
              onDragOver={(event) => {
                if (!dragId) return;

                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
              }}
              onDragEnter={() => setTargetId(id)}
              onDragEnd={() => {
                setDragId(null);
                setTargetId(null);
              }}
              onDrop={(event) => {
                if (!dragId) return;

                event.preventDefault();
                moveQuickFilter(dragId, id);
              }}
              onContextMenu={(event) => {
                event.preventDefault();
                setMenuId(id);
              }}
            >
              <QuickFilterPill
                icon={icon}
                label={label}
                isApplied={isApplied}
                onToggle={() => state.toggleQuickFilter(filters)}
                className="flex-1 rounded-r-none pr-0"
              />
              <DropdownMenu
                open={menuId === id}
                onOpenChange={(open) => setMenuId(open ? id : null)}
              >
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      className={cn(
                        "h-8 rounded-l-none",
                        isApplied
                          ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                          : "bg-primary/10 text-primary",
                      )}
                      aria-label={t("loots.filtersPanel.quickFilters.actions", {
                        label,
                      })}
                    >
                      <EllipsisVertical
                        aria-hidden="true"
                        className="size-3.5"
                      />
                    </Button>
                  }
                />
                <DropdownMenuContent align="end">
                  {!isDefault && (
                    <DropdownMenuItem onClick={() => onEdit(id)}>
                      <Pencil />
                      {t("loots.filtersPanel.quickFilters.edit")}
                    </DropdownMenuItem>
                  )}
                  {previous && (
                    <DropdownMenuItem
                      onClick={() => moveQuickFilter(id, previous.id)}
                    >
                      <ArrowUp />
                      {t("loots.filtersPanel.quickFilters.earlier")}
                    </DropdownMenuItem>
                  )}
                  {next && (
                    <DropdownMenuItem
                      onClick={() => moveQuickFilter(id, next.id)}
                    >
                      <ArrowDown />
                      {t("loots.filtersPanel.quickFilters.later")}
                    </DropdownMenuItem>
                  )}
                  {!isDefault && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setRemoveId(id)}
                      >
                        <Trash2 />
                        {t("common.delete")}
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          );
        })}
      </ul>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full border-dashed"
        onClick={() => onEdit(null)}
      >
        <Plus aria-hidden="true" />
        {t("loots.filtersPanel.quickFilters.create")}
      </Button>
      {removing && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setRemoveId(null);
          }}
          title={t("loots.filtersPanel.quickFilters.deleteTitle", {
            label: removing.label,
          })}
          description={t("loots.filtersPanel.quickFilters.deleteDescription")}
          confirmButtonLabel={t("common.delete")}
          cancelButtonLabel={t("common.cancel")}
          onConfirm={() => state.handleRemoveCustomFilter(removing.id)}
        />
      )}
    </div>
  );
};

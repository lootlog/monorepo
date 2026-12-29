import { Button } from "@lootlog/ui/components/button";
import { ConfirmDialog } from "@lootlog/ui/components/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import {
  ArrowDown,
  ArrowUp,
  EllipsisVertical,
  Pencil,
  Trash2,
} from "lucide-react";
import { useState, useRef, type ReactNode, type RefObject } from "react";
import { cn } from "cn";
import { LootQuickFilterEditor } from "./loot-quick-filter-editor";
import type { LootFiltersState } from "./loot-filter-sections";

type Props = {
  state: LootFiltersState;
  index: number;
  isApplied: boolean;
  rail?: boolean;
  children: ReactNode;
  afterRemoval: RefObject<HTMLButtonElement | null>;
};

export function QuickFilterActions({
  state,
  index,
  isApplied,
  rail = false,
  children,
  afterRemoval,
}: Props) {
  const { t, allQuickFilters, moveQuickFilter } = state;
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<"edit" | "remove" | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const filter = allQuickFilters[index];

  if (!filter || (rail && filter.isDefault)) return children;

  const { id, label, isDefault } = filter;
  const previous = allQuickFilters[index - 1];
  const next = allQuickFilters[index + 1];

  return (
    <>
      <div
        className={
          rail
            ? "flex w-full flex-col items-center rounded-lg bg-foreground/5"
            : "flex min-w-0 flex-1 items-center"
        }
        onContextMenu={(event) => {
          event.preventDefault();
          setOpen(true);
        }}
      >
        {children}
        <DropdownMenu open={open} onOpenChange={setOpen}>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-xs"
                ref={trigger}
                className={
                  rail
                    ? "h-6 w-full text-muted-foreground hover:text-foreground data-popup-open:bg-muted"
                    : cn(
                        "h-8 rounded-l-none",
                        isApplied
                          ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                          : "bg-primary/10 text-primary",
                      )
                }
                aria-label={t("loots.filtersPanel.quickFilters.actions", {
                  label,
                })}
              >
                <EllipsisVertical aria-hidden="true" className="size-3.5" />
              </Button>
            }
          />
          <DropdownMenuContent align="end" side={rail ? "left" : "bottom"}>
            {!isDefault && (
              <DropdownMenuItem onClick={() => setDialog("edit")}>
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
              <DropdownMenuItem onClick={() => moveQuickFilter(id, next.id)}>
                <ArrowDown />
                {t("loots.filtersPanel.quickFilters.later")}
              </DropdownMenuItem>
            )}
            {!isDefault && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => setDialog("remove")}
                >
                  <Trash2 />
                  {t("common.delete")}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {dialog === "edit" && (
        <LootQuickFilterEditor
          state={state}
          editingId={id}
          onClose={() => setDialog(null)}
          finalFocus={trigger}
        />
      )}
      {dialog === "remove" && (
        <ConfirmDialog
          finalFocus={() => trigger.current ?? afterRemoval.current}
          open
          onOpenChange={(open) => {
            if (!open) setDialog(null);
          }}
          title={t("loots.filtersPanel.quickFilters.deleteTitle", {
            label: label,
          })}
          description={t("loots.filtersPanel.quickFilters.deleteDescription")}
          confirmButtonLabel={t("common.delete")}
          cancelButtonLabel={t("common.cancel")}
          onConfirm={() => state.handleRemoveCustomFilter(id)}
        />
      )}
    </>
  );
}

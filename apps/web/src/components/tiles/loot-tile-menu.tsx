import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import { useSharedTooltip } from "@lootlog/ui/components/shared-tooltip-provider";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { cn } from "cn";
import { Ellipsis } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

type TileView = "details" | "actions" | "touch";

type LootTileMenuProps = {
  label: string;
  children: ReactNode;
  details: ReactNode;
  actions: ReactNode;
  className?: string;
  detailClassName?: string;
};

export const LootTileMenu = ({
  label,
  children,
  details,
  actions,
  className,
  detailClassName,
}: LootTileMenuProps) => {
  const { t } = useTranslation();
  const id = useId();
  const sharedTooltip = useSharedTooltip();
  const [view, setView] = useState<TileView>("details");
  const [isOpen, setIsOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const touch = useRef(false);

  const open = (next: TileView) => {
    sharedTooltip?.hideTooltip();
    setHovered(false);
    setView(next);
    setIsOpen(true);
  };

  const trigger = (
    <DropdownMenuTrigger
      id={id}
      aria-label={label}
      className={cn(
        "focus-ring relative inline-flex cursor-pointer touch-manipulation select-none appearance-none rounded-lg border-0 bg-transparent p-0 [-webkit-touch-callout:none]",
        className,
      )}
      onPointerDown={(event) => {
        touch.current =
          event.pointerType === "touch" || event.pointerType === "pen";
      }}
      onClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
        open(actions ? "actions" : "details");
      }}
      onKeyDown={(event) => {
        touch.current = false;

        if (
          event.key === "ContextMenu" ||
          (event.shiftKey && event.key === "F10")
        ) {
          event.preventDefault();
          event.stopPropagation();
          open(actions ? "actions" : "details");
        }
      }}
      onMouseEnter={(event) => {
        if (!isOpen)
          sharedTooltip?.showTooltip(
            details,
            event.currentTarget.getBoundingClientRect(),
            {
              triggerElement: event.currentTarget,
              contentClassName: detailClassName,
            },
          );
      }}
      onMouseLeave={sharedTooltip?.hideTooltip}
    >
      {children}
    </DropdownMenuTrigger>
  );

  return (
    <DropdownMenu
      triggerId={id}
      modal={false}
      open={isOpen}
      onOpenChange={(next) => {
        if (next) open(touch.current ? "touch" : "details");
        else setIsOpen(false);
      }}
    >
      {sharedTooltip ? (
        trigger
      ) : (
        <Tooltip open={!isOpen && hovered} onOpenChange={setHovered}>
          <TooltipTrigger render={trigger} />
          <TooltipContent className={detailClassName}>{details}</TooltipContent>
        </Tooltip>
      )}
      <DropdownMenuContent
        aria-label={label}
        align="center"
        className={cn(
          "w-64 max-w-[calc(100vw-1rem)] overscroll-contain text-left text-wrap",
          view === "touch" && "[&_[role=menuitem]]:min-h-11",
          view !== "actions" && detailClassName,
        )}
        onClick={(event) => event.stopPropagation()}
      >
        {view !== "actions" && details}
        {actions && view !== "actions" && <DropdownMenuSeparator />}
        {actions &&
          (view === "details" ? (
            <DropdownMenuItem
              closeOnClick={false}
              onClick={() => open("actions")}
            >
              <Ellipsis />
              {t("loots.list.tileActions")}
            </DropdownMenuItem>
          ) : (
            actions
          ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

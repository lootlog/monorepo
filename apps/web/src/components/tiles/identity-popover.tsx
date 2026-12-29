import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@lootlog/ui/components/popover";
import { useSharedTooltip } from "@lootlog/ui/components/shared-tooltip-provider";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { cn } from "cn";
import {
  useRef,
  useState,
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
} from "react";

type IdentityPopoverProps = {
  label: string;
  children: ReactNode;
  details: ReactNode;
  actions?: ReactNode;
  className?: string;
  passive?: boolean;
};

export function IdentityPopover({
  label,
  children,
  details,
  actions,
  className,
  passive,
}: IdentityPopoverProps) {
  const sharedTooltip = useSharedTooltip();
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const restoringFocus = useRef(false);
  const [isTooltipOpen, setIsTooltipOpen] = useState(false);

  const handleMouseEnter = (event: MouseEvent<HTMLElement>) => {
    if (isPopoverOpen) return;

    sharedTooltip?.showTooltip(
      details,
      event.currentTarget.getBoundingClientRect(),
      {
        contentClassName: "border-border/50 bg-popover/95",
        triggerElement: event.currentTarget,
      },
    );
  };

  const handleMouseLeave = () => {
    sharedTooltip?.hideTooltip();
  };

  const handlePopoverOpenChange: ComponentProps<
    typeof Popover
  >["onOpenChange"] = (open, { reason }) => {
    restoringFocus.current = reason === "escape-key";
    setIsPopoverOpen(open);

    if (open) {
      sharedTooltip?.hideTooltip();
      setIsTooltipOpen(false);
    }
  };

  const trigger = passive ? (
    <span
      className={className}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {children}
    </span>
  ) : (
    <PopoverTrigger
      aria-label={label}
      className={cn(
        "focus-ring inline-flex cursor-pointer appearance-none rounded-lg border-0 bg-transparent p-0 outline-none",
        className,
      )}
      onClick={(event) => event.stopPropagation()}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {children}
    </PopoverTrigger>
  );

  const tile = sharedTooltip ? (
    trigger
  ) : (
    <Tooltip
      open={isTooltipOpen && !isPopoverOpen}
      onOpenChange={(open, { reason }) => {
        if (open && reason === "trigger-focus" && restoringFocus.current) {
          restoringFocus.current = false;

          return;
        }

        setIsTooltipOpen(open);
      }}
    >
      <TooltipTrigger render={trigger} />
      <TooltipContent className="border-border/50 bg-popover/95">
        {details}
      </TooltipContent>
    </Tooltip>
  );

  if (passive) return tile;

  return (
    <Popover open={isPopoverOpen} onOpenChange={handlePopoverOpenChange}>
      {tile}
      <PopoverContent
        aria-label={label}
        align="start"
        sideOffset={6}
        className="w-60 max-w-[calc(100vw-2rem)] border-border bg-popover p-1.5 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="px-2 py-1.5 text-sm">{details}</div>
        {actions && (
          <div className="mt-1 flex flex-col gap-0.5 border-t border-border/60 pt-1">
            {actions}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

import { Button } from "@lootlog/ui/components/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { X } from "lucide-react";
import type { ReactNode } from "react";

type FilterChipButtonProps = {
  children: ReactNode;
  onRemove: () => void;
  removeLabel?: string;
};

export const FilterChipButton = ({
  children,
  onRemove,
  removeLabel,
}: FilterChipButtonProps) => {
  const chip = (
    <Button
      type="button"
      variant="outline"
      size="xs"
      aria-label={removeLabel}
      className="max-w-full border-primary/25 bg-primary/5 text-muted-foreground hover:border-primary/40 hover:bg-primary/10 hover:text-foreground"
      onClick={onRemove}
    >
      <span className="truncate">{children}</span>
      <X className="size-3" aria-hidden="true" />
    </Button>
  );

  if (!removeLabel) return chip;

  return (
    <Tooltip>
      <TooltipTrigger render={chip} />
      <TooltipContent>{removeLabel}</TooltipContent>
    </Tooltip>
  );
};

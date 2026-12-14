import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { ArchiveX } from "lucide-react";
import { t } from "@/i18n/messages";

export function ItemRetired({ isRetired }: { isRetired: boolean }) {
  if (!isRetired) return null;

  const label = t("catalog.retiredItem");

  return (
    <Tooltip>
      <TooltipTrigger
        render={<span role="img" />}
        aria-label={label}
        className="flex shrink-0 cursor-pointer text-muted-foreground"
      >
        <ArchiveX aria-hidden="true" className="size-3.5" />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

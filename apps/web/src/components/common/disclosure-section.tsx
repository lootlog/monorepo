import { useState, type ReactNode } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@lootlog/ui/components/accordion";
import {
  LIST_BAND_HEADING_CLASS,
  LIST_TILE_INSET_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";

const SECTION = "section";

const TRIGGER_CLASS = {
  section: LIST_BAND_HEADING_CLASS,
  group:
    "h-10 border-b border-sidebar-border bg-muted/20 transition-colors hover:bg-muted/40 motion-reduce:transition-none",
};

type DisclosureSectionProps = {
  title: ReactNode;
  count?: ReactNode;
  level?: keyof typeof TRIGGER_CLASS;
  defaultOpen?: boolean;
  keepMounted?: boolean;
  leading?: ReactNode;
  children: ReactNode;
};

export const DisclosureSection = ({
  title,
  count,
  level = "section",
  defaultOpen = false,
  keepMounted = false,
  leading,
  children,
}: DisclosureSectionProps) => {
  const [open, setOpen] = useState<string[]>(defaultOpen ? [SECTION] : []);

  return (
    <Accordion
      value={open}
      onValueChange={setOpen}
      onInvalidCapture={() => setOpen([SECTION])}
    >
      <AccordionItem value={SECTION} className="relative">
        {leading && (
          <span className="absolute left-3 top-0 z-1 flex h-10 items-center">
            {leading}
          </span>
        )}
        <AccordionTrigger
          className={cn(
            "min-w-0 cursor-pointer gap-3 focus-ring-inset",
            TRIGGER_CLASS[level],
            LIST_TILE_INSET_CLASS,
            leading && "pl-9 sm:pl-9",
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            <span
              className={cn(
                "min-w-0 truncate",
                level === "group" && "text-xs text-foreground/80",
              )}
            >
              {title}
            </span>
            {count !== undefined && (
              <span className="shrink-0 rounded-full bg-foreground/10 px-1.5 text-2xs leading-4 font-medium text-foreground tabular-nums">
                {count}
              </span>
            )}
          </span>
        </AccordionTrigger>
        <AccordionContent className="pt-0" keepMounted={keepMounted}>
          {children}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
};

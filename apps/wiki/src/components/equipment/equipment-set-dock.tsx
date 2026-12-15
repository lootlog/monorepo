import { useState } from "react";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { Link } from "@tanstack/react-router";
import { ChevronUp } from "lucide-react";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { Button } from "@lootlog/ui/components/button";
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
} from "@lootlog/ui/components/drawer";
import { Sheet, SheetContent, SheetTitle } from "@lootlog/ui/components/sheet";
import { useIsMobile } from "@lootlog/ui/hooks/use-mobile";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { useSetSummary } from "@/hooks/use-set-summary";
import { t } from "@/i18n/messages";
import { EQUIPMENT_SLOTS } from "@lootlog/domain/equipment-slots";
import { EquipmentSetCharacter } from "./equipment-set-character";
import { EquipmentSetDockBody } from "./equipment-set-dock-body";
import { EquipmentSetDockPreview } from "./equipment-set-dock-preview";
import { EquipmentSetSlot } from "./equipment-set-slot";
import { SetComparisonSwitch } from "./set-comparison-switch";

export function EquipmentSetDock() {
  const { wornItems } = useSetSummary();
  const { lastEquip } = useEquipmentSet();
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);

  const count = (
    <span className="text-xs font-medium text-muted-foreground tabular-nums">
      {t("equipment.wornCount", {
        worn: wornItems.size,
        total: EQUIPMENT_SLOTS.length,
      })}
    </span>
  );

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-sidebar-border bg-sidebar/90 backdrop-blur-lg">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className="flex h-16 w-full items-center gap-3 px-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:hidden"
        >
          <span className="flex shrink-0 flex-col">
            <span className="text-sm font-semibold text-foreground">
              {t("equipment.title")}
            </span>
            {count}
          </span>
          <span className="flex min-w-0 flex-1 justify-end overflow-hidden">
            <EquipmentSetDockPreview wornItems={wornItems} />
          </span>
          <ChevronUp
            aria-hidden="true"
            className="size-5 shrink-0 text-muted-foreground"
          />
        </button>
        <div className="mx-auto flex h-16 w-full max-w-[100rem] items-center gap-4 px-6 max-md:hidden">
          <div className="flex min-w-fit flex-1 basis-0 items-center gap-4">
            <div className="flex shrink-0 items-baseline gap-2">
              <ChevronLink
                className="text-sm font-semibold text-foreground"
                render={<Link to="/set" />}
              >
                {t("equipment.title")}
              </ChevronLink>
              {count}
            </div>
            <EquipmentSetCharacter className="w-52 shrink-0 max-lg:hidden" />
          </div>
          <ul className="flex min-w-0 gap-1.5 overflow-x-auto py-1 [scrollbar-width:none]">
            {EQUIPMENT_SLOTS.map((slot) => (
              <li key={slot.id} className="relative size-11 shrink-0">
                <EquipmentSetSlot slot={slot} worn={wornItems.get(slot.id)} />
                {lastEquip?.slotId === slot.id ? (
                  <span
                    key={lastEquip.serial}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 animate-arrival rounded-lg motion-reduce:animate-none"
                  />
                ) : null}
              </li>
            ))}
          </ul>
          <div className="flex flex-1 basis-0 items-center justify-end gap-4">
            <div className="shrink-0 whitespace-nowrap max-lg:hidden">
              <SetComparisonSwitch />
            </div>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0"
              icon={<ChevronUp />}
              aria-haspopup="dialog"
              aria-expanded={open}
              onClick={() => setOpen(true)}
            >
              {t("setLayout.openWindow")}
            </Button>
          </div>
        </div>
      </div>
      {isMobile ? (
        <Drawer open={open} onOpenChange={setOpen}>
          <DrawerContent className="max-h-[92dvh] bg-sidebar">
            <ScrollArea orientation="vertical" className="min-h-0 flex-1">
              <EquipmentSetDockBody titleAs={DrawerTitle} count={count} />
            </ScrollArea>
          </DrawerContent>
        </Drawer>
      ) : (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="bottom" className="max-h-[85dvh] gap-0 p-0">
            <ScrollArea orientation="vertical" className="min-h-0 flex-1">
              <EquipmentSetDockBody titleAs={SheetTitle} count={count} />
            </ScrollArea>
          </SheetContent>
        </Sheet>
      )}
    </>
  );
}

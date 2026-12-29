import { Button } from "@lootlog/ui/components/button";
import {
  DrawerClose,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@lootlog/ui/components/drawer";
import { X, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

export function IconDrawerHeader({
  icon: Icon,
  title,
  description,
  showClose = false,
}: {
  icon: LucideIcon;
  title: ReactNode;
  description: ReactNode;
  showClose?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <DrawerHeader className="flex-row items-center gap-3 border-b group-data-[swipe-axis=y]/drawer-popup:text-left">
      <span className="shrink-0 rounded-lg bg-primary/10 p-2">
        <Icon aria-hidden="true" className="size-4 text-primary" />
      </span>
      <div className="min-w-0 flex-1">
        <DrawerTitle>{title}</DrawerTitle>
        <DrawerDescription className="mt-0.5 text-xs">
          {description}
        </DrawerDescription>
      </div>
      {showClose && (
        <DrawerClose
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("common.close")}
            />
          }
        >
          <X />
        </DrawerClose>
      )}
    </DrawerHeader>
  );
}

import { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@lootlog/ui/components/dialog";
import type { MargonemImport } from "@/hooks/use-margonem-import";
import { Hint } from "@/components/common/hint";
import { t } from "@/i18n/messages";
import {
  type MargonemImportAction,
  MargonemImportPanel,
} from "./margonem-import-panel";

type MargonemImportButtonProps = {
  action: MargonemImportAction;
  onImport: (imported: MargonemImport) => Promise<void> | void;
  compact?: boolean;
  size?: "xs" | "sm";
  variant?: "outline" | "ghost";
  className?: string;
  labelClassName?: string;
  disabled?: boolean;
};

export function MargonemImportButton({
  action,
  onImport,
  compact = false,
  size = "sm",
  variant = "outline",
  className,
  labelClassName,
  disabled = false,
}: MargonemImportButtonProps) {
  const [open, setOpen] = useState(false);
  const label = t("margonemImport.open");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Hint label={compact ? label : null}>
        <DialogTrigger
          disabled={disabled}
          render={
            <Button
              type="button"
              variant={compact ? "ghost" : variant}
              size={compact ? "icon-sm" : size}
              aria-label={compact ? label : undefined}
              className={className}
            />
          }
        >
          <Download aria-hidden="true" />
          {compact ? null : <span className={labelClassName}>{label}</span>}
        </DialogTrigger>
      </Hint>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("margonemImport.title")}</DialogTitle>
          <DialogDescription>
            {t("margonemImport.description")}
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <MargonemImportPanel
            action={action}
            onImport={onImport}
            onClose={() => setOpen(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

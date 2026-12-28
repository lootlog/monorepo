import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMediaQuery } from "usehooks-ts";
import { guardianActions, type GuardianAction } from "./guardian";

export function GuardianMenu({
  action,
  onChange,
}: {
  action: GuardianAction;
  onChange: (action: GuardianAction) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");

  if (reduced) return null;

  const label = t("layout.navigation.fox.label");

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        className="garden-fox-trigger focus-ring-inset"
        aria-label={label}
        title={label}
        onContextMenu={(event) => {
          event.preventDefault();
          setOpen(true);
        }}
      />
      <DropdownMenuContent side="top" align="center" aria-label={label}>
        <DropdownMenuRadioGroup
          value={action}
          onValueChange={(value) => {
            const next = guardianActions.find((item) => item === value);

            if (next) onChange(next);
          }}
        >
          {guardianActions.map((item) => (
            <DropdownMenuRadioItem key={item} value={item} closeOnClick>
              {t(`layout.navigation.fox.${item}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

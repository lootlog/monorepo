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
import { useLocalStorage } from "@lootlog/ui/hooks/use-local-storage";
import type { SakuraSettings } from "@lootlog/schema/interactive-theme";
import { Schema } from "effect";
import Garden from "./garden";
import { guardianActions } from "./guardian";

const actionSchema = Schema.Literals(guardianActions);

export default function NavigationGarden({
  settings,
  userId,
}: {
  settings: SakuraSettings;
  userId: string;
}) {
  const [action, setAction] = useLocalStorage(
    `lootlog:user:${userId}:sakura:fox-action`,
    "auto",
    actionSchema,
  );

  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");

  const label = t("layout.navigation.fox.label");

  return (
    <Garden settings={settings} slot="navigation" action={action}>
      {!reduced && (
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

                if (next) setAction(next);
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
      )}
    </Garden>
  );
}

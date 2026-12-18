import { Button } from "@lootlog/ui/components/button";
import { Kbd } from "@lootlog/ui/components/kbd";
import { Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getPrimaryModifierKeyLabel } from "@lootlog/ui/lib/primary-modifier-key";

type GuildSearchButtonProps = {
  onClick: () => void;
};

export const GuildSearchButton = ({ onClick }: GuildSearchButtonProps) => {
  const { t } = useTranslation();

  const shortcut = t("loots.header.shortcut", {
    modifier: getPrimaryModifierKeyLabel(),
  });

  return (
    <>
      <Button
        variant="outline"
        onClick={onClick}
        aria-keyshortcuts="Meta+K Control+K"
        className="w-72 justify-start font-normal text-muted-foreground hover:text-foreground @max-4xl/top-bar:hidden"
      >
        <Search aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-left">
          {t("layout.navigation.searchPlaceholder")}
        </span>
        <Kbd>{shortcut}</Kbd>
      </Button>
      <Button
        variant="outline"
        size="icon"
        onClick={onClick}
        aria-label={t("layout.navigation.search")}
        className="@4xl/top-bar:hidden max-md:size-11 max-md:rounded-full"
      >
        <Search aria-hidden="true" />
      </Button>
    </>
  );
};

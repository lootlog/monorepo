import { TopBarItemGroup } from "./top-bar-item-group";
import { useIsMobile } from "@lootlog/ui/hooks/use-mobile";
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
  const isMobile = useIsMobile();

  const shortcut = t("loots.header.shortcut", {
    modifier: getPrimaryModifierKeyLabel(),
  });

  return (
    <>
      <Button
        variant="toolbar"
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
      <TopBarItemGroup className="@4xl/top-bar:hidden">
        <Button
          variant={isMobile ? "ghost" : "toolbar"}
          size="icon"
          onClick={onClick}
          aria-label={t("layout.navigation.search")}
        >
          <Search aria-hidden="true" />
        </Button>
      </TopBarItemGroup>
    </>
  );
};

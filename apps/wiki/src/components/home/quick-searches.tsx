import { Link } from "@tanstack/react-router";
import { Button } from "@lootlog/ui/components/button";
import { t } from "@/i18n/messages";
import { ITEM_QUICK_SEARCHES } from "@/lib/item-quick-searches";
import { EMPTY_ITEMS_SEARCH } from "@/navigation/wiki-navigation";

export function QuickSearches() {
  return (
    <nav
      aria-label={t("home.quickSearchesLabel")}
      className="-mx-4 flex w-[calc(100%+2rem)] max-w-3xl gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:w-auto sm:flex-wrap sm:overflow-visible sm:px-0"
    >
      {ITEM_QUICK_SEARCHES.map(({ id, search }) => (
        <Button
          key={id}
          variant="outline"
          size="sm"
          className="shrink-0"
          nativeButton={false}
          render={
            <Link to="/items" search={{ ...EMPTY_ITEMS_SEARCH, ...search }} />
          }
        >
          {t(`quickFilters.items.${id}`)}
        </Button>
      ))}
    </nav>
  );
}

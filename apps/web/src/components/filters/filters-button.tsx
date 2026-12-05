import { Button } from "@lootlog/ui/components/button";
import { useIsMobile } from "@lootlog/ui/hooks/use-mobile";
import { SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FilterCount } from "@lootlog/ui/components/filter-count";
import { HeaderSlotPortal } from "@/components/layout/header-slot-portal";
import { TopBarItemGroup } from "@/components/layout/top-bar-item-group";

type FiltersButtonProps = {
  activeFilterCount: number;
  onOpenFilters: () => void;
};

export const FiltersButton = ({
  activeFilterCount,
  onOpenFilters,
}: FiltersButtonProps) => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();

  return (
    <HeaderSlotPortal slot="actions">
      <TopBarItemGroup>
        <Button
          type="button"
          variant={isMobile ? "ghost" : "outline"}
          size="icon"
          onClick={onOpenFilters}
          aria-label={
            activeFilterCount > 0
              ? `${t("common.filters.title")}. ${t("common.filters.activeCount", { count: activeFilterCount })}`
              : t("common.filters.title")
          }
          className="relative"
        >
          <SlidersHorizontal aria-hidden="true" />
          <FilterCount count={activeFilterCount} variant="corner" />
        </Button>
      </TopBarItemGroup>
    </HeaderSlotPortal>
  );
};

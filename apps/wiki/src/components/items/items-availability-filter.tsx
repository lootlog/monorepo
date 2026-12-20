import { useId } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import {
  findMargonemWorld,
  MARGONEM_WORLDS,
} from "@lootlog/domain/margonem-worlds";
import { FilterSection } from "@/components/common/filter-section";
import {
  FILTER_ROW_CLASS,
  TriStateFilter,
} from "@/components/common/tri-state-filter";
import { t } from "@/i18n/messages";
import type { ItemsSearch } from "@/lib/items-search";

type ItemsAvailabilityFilterProps = {
  search: ItemsSearch;
  onChange: (change: Partial<ItemsSearch>) => void;
  showsCreatorSource: boolean;
};

const worldOpeningDate = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  timeZone: "UTC",
});

export function ItemsAvailabilityFilter({
  search,
  onChange,
  showsCreatorSource,
}: ItemsAvailabilityFilterProps) {
  const world = findMargonemWorld(search.world);
  const worldLabelId = useId();

  const worldItems = [
    { value: "", label: t("filters.anyWorld") },
    ...MARGONEM_WORLDS.map(({ id, name }) => ({ value: id, label: name })),
  ];

  return (
    <FilterSection
      title={t("filters.availability")}
      count={
        (search.events ? 1 : 0) +
        (world ? 1 : 0) +
        (search.retired ? 1 : 0) +
        (search.source ? 1 : 0)
      }
      onClear={() =>
        onChange({ events: "", world: "", retired: "", source: "" })
      }
      defaultOpen
    >
      <div className="flex flex-col gap-2">
        {showsCreatorSource || search.source ? (
          <TriStateFilter
            label={t("filters.creatorRow")}
            value={search.source}
            hidden="catalog"
            only="creator"
            onChange={(source) => onChange({ source })}
          />
        ) : null}
        <TriStateFilter
          label={t("filters.eventsRow")}
          value={search.events}
          hidden="exclude"
          only="only"
          onChange={(events) => onChange({ events })}
        />
        <TriStateFilter
          label={t("filters.retiredRow")}
          value={search.retired}
          hidden="exclude"
          only="only"
          onChange={(retired) => onChange({ retired })}
        />
        <div className={FILTER_ROW_CLASS}>
          <span id={worldLabelId} className="text-xs text-muted-foreground">
            {t("filters.worldRow")}
          </span>
          <Select
            value={search.world}
            onValueChange={(value) => onChange({ world: value ?? "" })}
            items={worldItems}
          >
            <SelectTrigger
              size="sm"
              className="w-full"
              aria-labelledby={worldLabelId}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {worldItems.map(({ value, label }) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {world ? (
            <p className="col-span-2 text-xs text-muted-foreground">
              {t("filters.worldHint", {
                date: world.isApproximate
                  ? t("filters.worldOpenedAbout", {
                      year: world.openedOn.slice(0, 4),
                    })
                  : worldOpeningDate.format(new Date(world.openedOn)),
              })}
            </p>
          ) : null}
        </div>
      </div>
    </FilterSection>
  );
}

import type { ReactNode } from "react";
import { FilterSection as UiFilterSection } from "@lootlog/ui/components/filter-section";
import { t } from "@/i18n/messages";

type FilterSectionProps = {
  title: string;
  count: number;
  onClear: () => void;
  defaultOpen?: boolean;
  children: ReactNode;
};

export function FilterSection({
  title,
  count,
  onClear,
  defaultOpen = false,
  children,
}: FilterSectionProps) {
  return (
    <UiFilterSection
      title={title}
      count={count}
      clearLabel={t("filters.clear")}
      clearSectionLabel={t("filters.clearSection", { section: title })}
      onClear={onClear}
      defaultOpen={defaultOpen || count > 0}
    >
      {children}
    </UiFilterSection>
  );
}

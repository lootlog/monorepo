import { Pencil, X } from "lucide-react";
import { useId } from "react";
import { ItemStatLine } from "@lootlog/ui/components/item-stat-line";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardContent } from "@lootlog/ui/components/section-card-content";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { ItemPageTooltip } from "@/components/items/item-page-tooltip";
import { useTestItems } from "@/hooks/use-test-items";
import { t } from "@/i18n/messages";
import { useTestItemStore } from "@/lib/test-item-store";
import { testItemCatalogItem } from "@/lib/test-items";
import { ItemPropertySelect } from "./item-property-select";
import { TestItemAction } from "./test-item-action";

type TestItemCompareProps = {
  editedId: number | undefined;
  onEdit: (id: number) => void;
};

const NO_ITEM = "none";

export function TestItemCompare({ editedId, onEdit }: TestItemCompareProps) {
  const id = useId();
  const items = useTestItems();
  const comparedIds = useTestItemStore((state) => state.comparedIds);
  const compare = useTestItemStore((state) => state.compare);
  const stopComparing = useTestItemStore((state) => state.stopComparing);

  const compared = comparedIds.flatMap((comparedId) => {
    const item = items.find((stored) => stored.id === comparedId);

    return item && item.id !== editedId ? [item] : [];
  });

  const candidates = items.filter(
    (item) => item.id !== editedId && !comparedIds.includes(item.id),
  );

  if (items.length === 0) return null;

  return (
    <SectionCard aria-labelledby={`${id}-title`}>
      <SectionCardHeader id={`${id}-title`} title={t("itemCreator.compared")} />
      <SectionCardContent className="flex flex-col gap-3">
        {candidates.length > 0 ? (
          <ItemPropertySelect
            label={t("itemCreator.compareWith")}
            value={NO_ITEM}
            options={[
              {
                value: NO_ITEM,
                label: t("itemCreator.compareWithPlaceholder"),
              },
              ...candidates.map((item) => ({
                value: String(item.id),
                label: item.folder
                  ? `${item.folder} · ${item.name}`
                  : item.name,
              })),
            ]}
            onChange={(value) => {
              const item = candidates.find(
                (candidate) => String(candidate.id) === value,
              );

              if (item) compare(item.id);
            }}
          />
        ) : null}
        {compared.map((item) => {
          const catalogItem = testItemCatalogItem(item);

          return (
            <div key={item.id} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-end gap-1">
                <TestItemAction
                  label={t("itemCreator.edit", { name: item.name })}
                  icon={<Pencil aria-hidden="true" />}
                  onClick={() => onEdit(item.id)}
                />
                <TestItemAction
                  label={t("itemCreator.stopComparing", { name: item.name })}
                  icon={<X aria-hidden="true" />}
                  onClick={() => stopComparing(item.id)}
                />
              </div>
              <ItemPageTooltip
                item={catalogItem}
                stat={catalogItem.stat}
                renderStat={(displayValue) => (
                  <ItemStatLine displayValue={displayValue} />
                )}
              />
            </div>
          );
        })}
      </SectionCardContent>
    </SectionCard>
  );
}

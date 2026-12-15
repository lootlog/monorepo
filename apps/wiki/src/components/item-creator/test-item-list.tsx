import { Link } from "@tanstack/react-router";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardContent } from "@lootlog/ui/components/section-card-content";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { EmptyNotice } from "@/components/common/empty-notice";
import type { TestItemEquip } from "@/hooks/use-equip-test-item";
import { useTestItems } from "@/hooks/use-test-items";
import { t } from "@/i18n/messages";
import { TestItemRows } from "./test-item-rows";

const RECENT_ITEMS = 8;

type TestItemListProps = {
  editedId: number | undefined;
  equip: TestItemEquip;
  onRemoved: (id: number) => void;
};

export function TestItemList({
  editedId,
  equip,
  onRemoved,
}: TestItemListProps) {
  const items = useTestItems();
  const recent = items.slice(0, RECENT_ITEMS);

  return (
    <SectionCard variant="band">
      <SectionCardHeader
        variant="band"
        title={t("itemCreator.savedItems")}
        description={
          items.length > recent.length
            ? t("itemCreator.recentItems", {
                shown: recent.length,
                count: items.length,
              })
            : undefined
        }
        actions={
          items.length > 0 ? (
            <ChevronLink render={<Link to="/item-creator/items" />}>
              {t("itemCreator.allItems", { count: items.length })}
            </ChevronLink>
          ) : null
        }
      />
      <SectionCardContent variant="band">
        {items.length === 0 ? (
          <EmptyNotice>{t("itemCreator.noSavedItems")}</EmptyNotice>
        ) : (
          <TestItemRows
            items={recent}
            editedId={editedId}
            equip={equip}
            onRemoved={onRemoved}
          />
        )}
      </SectionCardContent>
    </SectionCard>
  );
}

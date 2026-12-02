import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardContent } from "@lootlog/ui/components/section-card-content";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { EmptyNotice } from "@/components/common/empty-notice";
import { useTestItems } from "@/hooks/use-test-items";
import { t } from "@/i18n/messages";
import { type TestItem, testItemFolders } from "@/lib/test-items";
import { TestItemRow } from "./test-item-row";

type TestItemListProps = {
  editedId: number | undefined;
  onEdit: (id: number) => void;
  onEquip: (item: TestItem) => void;
  onRemoved: (id: number) => void;
};

export function TestItemList({
  editedId,
  onEdit,
  onEquip,
  onRemoved,
}: TestItemListProps) {
  const items = useTestItems();
  const folders = testItemFolders(items);

  return (
    <SectionCard>
      <SectionCardHeader
        title={t("itemCreator.savedItems")}
        actions={
          items.length > 0 ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {t("itemCreator.savedItemsCount", { count: items.length })}
            </span>
          ) : null
        }
      />
      <SectionCardContent>
        {items.length === 0 ? (
          <EmptyNotice>{t("itemCreator.noSavedItems")}</EmptyNotice>
        ) : (
          <div className="flex flex-col gap-3">
            {["", ...folders].map((folder) => {
              const inFolder = items.filter(
                (item) => (item.folder ?? "") === folder,
              );

              if (inFolder.length === 0) return null;

              return (
                <section
                  key={folder}
                  aria-label={folder || t("itemCreator.noFolder")}
                  className="flex flex-col gap-1"
                >
                  {folders.length > 0 ? (
                    <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      {folder || t("itemCreator.noFolder")}
                    </h3>
                  ) : null}
                  <ul className="-mx-1 flex flex-col">
                    {inFolder.map((item) => (
                      <TestItemRow
                        key={item.id}
                        item={item}
                        isEdited={item.id === editedId}
                        onEdit={() => onEdit(item.id)}
                        onEquip={() => onEquip(item)}
                        onRemoved={() => onRemoved(item.id)}
                      />
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </SectionCardContent>
    </SectionCard>
  );
}

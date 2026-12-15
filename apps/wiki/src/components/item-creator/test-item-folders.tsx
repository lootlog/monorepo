import type { TestItemEquip } from "@/hooks/use-equip-test-item";
import { t } from "@/i18n/messages";
import { type TestItem, testItemFolders } from "@/lib/test-items";
import { TestItemRows } from "./test-item-rows";
import { cn } from "cn";
import { OVERLINE_CLASS } from "@lootlog/ui/lib/overline";

export const TEST_ITEM_GRID_CLASS =
  "md:grid md:grid-cols-2 md:gap-x-4 xl:grid-cols-3";

type TestItemFoldersProps = {
  items: ReadonlyArray<TestItem>;
  equip: TestItemEquip;
};

export function TestItemFolders({ items, equip }: TestItemFoldersProps) {
  const folders = testItemFolders(items);

  return (
    <div className="flex flex-col gap-6">
      {["", ...folders].map((folder) => {
        const inFolder = items.filter((item) => (item.folder ?? "") === folder);

        if (inFolder.length === 0) return null;

        const name = folder || t("itemCreator.noFolder");

        return (
          <section
            key={folder}
            aria-label={name}
            className="flex flex-col gap-1"
          >
            {folders.length > 0 ? (
              <h2 className={cn("flex items-baseline gap-2", OVERLINE_CLASS)}>
                {name}
                <span className="font-normal tabular-nums">
                  {inFolder.length}
                </span>
              </h2>
            ) : null}
            <TestItemRows
              items={inFolder}
              equip={equip}
              className={TEST_ITEM_GRID_CLASS}
            />
          </section>
        );
      })}
    </div>
  );
}

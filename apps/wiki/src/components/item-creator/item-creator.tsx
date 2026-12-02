import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { createdItemValue } from "@lootlog/domain/item-creation";
import { ItemStatLine } from "@lootlog/ui/components/item-stat-line";
import { ItemPageTooltip } from "@/components/items/item-page-tooltip";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { t } from "@/i18n/messages";
import { FIRST_TEST_ITEM_ID } from "@/lib/catalog-links";
import { useTestItemStore } from "@/lib/test-item-store";
import { formatGold } from "@/lib/upgrade-cost-format";
import {
  draftOf,
  EMPTY_TEST_ITEM_DRAFT,
  findTestItemDraftIssues,
  type TestItem,
  testItemCatalogItem,
  toCatalogItem,
} from "@/lib/test-items";
import { ItemBonusEditor } from "./item-bonus-editor";
import { ItemCreatorSources } from "./item-creator-sources";
import { ItemCreatorToolbar } from "./item-creator-toolbar";
import { ItemGameCode } from "./item-game-code";
import { ItemPropertiesPanel } from "./item-properties-panel";
import { ItemSaveDialog } from "./item-save-dialog";
import { ItemStatField } from "./item-stat-field";
import { TestItemCompare } from "./test-item-compare";
import { TestItemList } from "./test-item-list";

type ItemCreatorProps = {
  edited: TestItem | undefined;
};

export function ItemCreator({ edited }: ItemCreatorProps) {
  const navigate = useNavigate();
  const { equip } = useEquipmentSet();
  const save = useTestItemStore((state) => state.save);
  const [engineNames, setEngineNames] = useState(false);
  const [isSaveOpen, setSaveOpen] = useState(false);

  const [draft, setDraft] = useState(() =>
    edited ? draftOf(edited) : EMPTY_TEST_ITEM_DRAFT,
  );

  const preview = toCatalogItem({
    ...draft,
    id: edited?.id ?? FIRST_TEST_ITEM_ID,
  });

  const canSave = findTestItemDraftIssues(draft).length === 0;

  const open = (id: number | undefined) =>
    void navigate({
      to: "/item-creator",
      search: id === undefined ? {} : { item: id },
    });

  const startNew = () => {
    setDraft(EMPTY_TEST_ITEM_DRAFT);
    open(undefined);
  };

  const equipItem = (item: TestItem) => {
    equip(testItemCatalogItem(item));
    void navigate({ to: "/set" });
  };

  return (
    <div className="pb-10">
      <ItemCreatorToolbar
        title={edited ? edited.name : t("itemCreator.newItem")}
        folder={edited?.folder ?? ""}
        item={draft.item}
        allowNonstandard={draft.allowNonstandard}
        engineNames={engineNames}
        canSave={canSave}
        isEditing={edited !== undefined}
        onAllowNonstandardChange={(allowNonstandard) =>
          setDraft({ ...draft, allowNonstandard })
        }
        onEngineNamesChange={setEngineNames}
        onResetBonuses={() =>
          setDraft({ ...draft, item: { ...draft.item, bonuses: {} } })
        }
        onNew={startNew}
        onSave={() => open(save(draft, edited?.id ?? null))}
        onSaveAs={() => setSaveOpen(true)}
      />

      <div className="grid items-start gap-3 pt-3 lg:grid-cols-[20rem_minmax(0,1fr)] min-[100rem]:grid-cols-[20rem_minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-[6.75rem] lg:row-span-2 lg:max-h-[calc(100dvh-7.75rem)] lg:overflow-y-auto lg:[scrollbar-width:thin]">
          <ItemPageTooltip
            item={preview}
            stat={preview.stat}
            renderStat={(displayValue) => (
              <ItemStatLine displayValue={displayValue} />
            )}
            footerNote={t("itemCreator.itemValue", {
              value: formatGold(createdItemValue(draft.item)),
            })}
          />
          <TestItemCompare editedId={edited?.id} onEdit={open} />
          <TestItemList
            editedId={edited?.id}
            onEdit={open}
            onEquip={equipItem}
            onRemoved={(id) => {
              if (id === edited?.id) startNew();
            }}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <ItemPropertiesPanel
            draft={draft}
            engineNames={engineNames}
            onChange={setDraft}
          />
          <ItemBonusEditor
            item={draft.item}
            stat={preview.stat}
            engineNames={engineNames}
            allowNonstandard={draft.allowNonstandard}
            onChange={(item) => setDraft({ ...draft, item })}
          />
        </div>

        <div className="grid min-w-0 items-start gap-3 lg:col-start-2 md:grid-cols-2 min-[100rem]:col-start-3 min-[100rem]:row-start-1 min-[100rem]:grid-cols-1">
          <ItemStatField
            item={draft.item}
            stat={preview.stat}
            onLoad={(item) => setDraft({ ...draft, item })}
          />
          <ItemGameCode draft={draft} />
          <ItemCreatorSources />
        </div>
      </div>

      {isSaveOpen ? (
        <ItemSaveDialog
          open
          name={draft.name}
          folder={draft.folder}
          onOpenChange={setSaveOpen}
          onSave={({ name, folder }) => {
            setSaveOpen(false);
            open(save({ ...draft, name, folder }, null));
          }}
        />
      ) : null}
    </div>
  );
}

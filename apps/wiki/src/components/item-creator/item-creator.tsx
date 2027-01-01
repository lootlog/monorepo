import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  CREATED_ITEM_TYPES,
  createdItemValue,
} from "@lootlog/domain/item-creation";
import {
  type ItemUpgrade,
  NO_UPGRADE,
  upgradeItemStat,
} from "@lootlog/domain/item-upgrade";
import { ItemStatLine } from "@lootlog/ui/components/item-stat-line";
import { ITEM_STAT_TAG_CLASS_NAMES } from "@lootlog/ui/components/item-stat-utils";
import { useMaxWidth } from "@lootlog/ui/hooks/use-max-width";
import { ItemPageTooltip } from "@/components/items/item-page-tooltip";
import { useEquipTestItem } from "@/hooks/use-equip-test-item";
import { t } from "@/i18n/messages";
import { FIRST_TEST_ITEM_ID } from "@/lib/catalog-links";
import { useTestItemStore } from "@/lib/test-item-store";
import { formatGold } from "@/lib/upgrade-cost-format";
import {
  type BaseItemDraft,
  draftOf,
  EMPTY_TEST_ITEM_DRAFT,
  findTestItemDraftIssues,
  type TestItem,
  toCatalogItem,
} from "@/lib/test-items";
import { CatalogItemPicker } from "@/components/common/catalog-item-picker";
import { ItemBonusControls } from "./item-bonus-controls";
import { ItemBonusEditor } from "./item-bonus-editor";
import { ItemCreatorToolbar } from "./item-creator-toolbar";
import { ItemGameCode } from "./item-game-code";
import { ItemPropertiesPanel } from "./item-properties-panel";
import { ItemSaveDialog } from "./item-save-dialog";
import { ItemStatField } from "./item-stat-field";
import { ItemUpgradePreview } from "./item-upgrade-preview";
import { TestItemList } from "./test-item-list";

const OUTPUT_COLUMN_MIN_WIDTH = 1600;

type ItemCreatorProps = {
  edited?: TestItem;
  based?: BaseItemDraft;
};

export function ItemCreator({ edited, based }: ItemCreatorProps) {
  const navigate = useNavigate();
  const equip = useEquipTestItem();
  const save = useTestItemStore((state) => state.save);
  const [engineNames, setEngineNames] = useState(false);
  const [isSaveOpen, setSaveOpen] = useState(false);
  const [isBasePickerOpen, setBasePickerOpen] = useState(false);
  const hasOutputColumn = !useMaxWidth(OUTPUT_COLUMN_MIN_WIDTH);

  const [draft, setDraft] = useState(() =>
    edited ? draftOf(edited) : (based?.draft ?? EMPTY_TEST_ITEM_DRAFT),
  );

  const preview = toCatalogItem({
    ...draft,
    id: edited?.id ?? FIRST_TEST_ITEM_ID,
  });

  const [upgrade, setUpgrade] = useState<ItemUpgrade>(NO_UPGRADE);
  const upgradedStat = upgradeItemStat(preview, upgrade);

  const canSave = findTestItemDraftIssues(draft).length === 0;

  const open = (id: number | undefined) =>
    void navigate(
      id === undefined
        ? { to: "/item-creator" }
        : { to: "/item-creator/items/$itemId", params: { itemId: id } },
    );

  const startNew = () => {
    setDraft(EMPTY_TEST_ITEM_DRAFT);
    open(undefined);
  };

  const outputs = (
    <>
      <ItemStatField
        item={draft.item}
        stat={preview.stat}
        initialUnmatched={based?.unmatched}
        onLoad={(item) => setDraft({ ...draft, item })}
      />
      <ItemGameCode draft={draft} />
    </>
  );

  return (
    <div className="-mx-4 md:-mx-6 [--page-column-top:calc(var(--page-sticky-top)+var(--filter-bar-height,0px))]">
      <ItemCreatorToolbar
        title={
          edited
            ? edited.name
            : based
              ? t("itemCreator.basedOn", { name: based.draft.name })
              : t("itemCreator.newItem")
        }
        folder={edited?.folder ?? ""}
        item={draft.item}
        canSave={canSave}
        isEditing={edited !== undefined}
        onNew={startNew}
        onPickBase={() => setBasePickerOpen(true)}
        onSave={() => open(save(draft, edited?.id ?? null))}
        onSaveAs={() => setSaveOpen(true)}
      />

      <div className="grid items-start lg:grid-cols-[20rem_minmax(0,1fr)] min-[100rem]:grid-cols-[20rem_minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col *:shrink-0 lg:sticky lg:top-(--page-column-top) lg:h-[calc(100dvh-var(--page-column-top))] lg:overflow-y-auto lg:border-r lg:border-border lg:[scrollbar-width:thin]">
          <div className="px-3 py-4 sm:px-4">
            <ItemPageTooltip
              item={preview}
              stat={upgradedStat}
              renderStat={(displayValue) => (
                <ItemStatLine displayValue={displayValue} />
              )}
              footerNote={
                <>
                  {t("itemCreator.itemValue")}{" "}
                  <span className={ITEM_STAT_TAG_CLASS_NAMES.value}>
                    {formatGold(createdItemValue(draft.item))}
                  </span>
                </>
              }
            />
          </div>
          <ItemUpgradePreview
            item={preview}
            upgrade={upgrade}
            onChange={setUpgrade}
          />
          {hasOutputColumn ? null : outputs}
          <TestItemList
            editedId={edited?.id}
            equip={equip}
            onRemoved={(id) => {
              if (id === edited?.id) startNew();
            }}
          />
        </div>

        <div className="flex min-w-0 flex-col">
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
            actions={
              <ItemBonusControls
                item={draft.item}
                allowNonstandard={draft.allowNonstandard}
                engineNames={engineNames}
                onAllowNonstandardChange={(allowNonstandard) =>
                  setDraft({ ...draft, allowNonstandard })
                }
                onEngineNamesChange={setEngineNames}
                onResetBonuses={() =>
                  setDraft({ ...draft, item: { ...draft.item, bonuses: {} } })
                }
              />
            }
            onChange={(item) => setDraft({ ...draft, item })}
          />
        </div>

        {hasOutputColumn ? (
          <div className="sticky top-(--page-column-top) flex h-[calc(100dvh-var(--page-column-top))] min-w-0 flex-col overflow-y-auto border-l border-border [scrollbar-width:thin] *:shrink-0">
            {outputs}
          </div>
        ) : null}
      </div>

      <CatalogItemPicker
        types={CREATED_ITEM_TYPES}
        title={t("itemCreator.basePickerTitle")}
        description={t("itemCreator.basePickerDescription")}
        open={isBasePickerOpen}
        onOpenChange={setBasePickerOpen}
        onPick={(item) => {
          setBasePickerOpen(false);
          void navigate({ to: "/item-creator", search: { base: item.id } });
        }}
      />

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

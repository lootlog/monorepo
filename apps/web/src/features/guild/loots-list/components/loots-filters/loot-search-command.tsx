import {
  CommandDialog,
  CommandInput,
  CommandList,
} from "@lootlog/ui/components/command";
import { LootSearchResults } from "./loot-search-results";
import { GuildSearchPages } from "./guild-search-pages";

import { AnimatePresence } from "framer-motion";
import * as m from "framer-motion/m";
import { Kbd } from "@lootlog/ui/components/kbd";
import { useIsMobile } from "@lootlog/ui/hooks/use-mobile";
import { useRef } from "react";
import { LootDirectSearchNotice } from "./loot-direct-search-notice";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { AnimatedToggleGroup } from "@lootlog/ui/components/animated-toggle-group";
import { ClipboardPaste, SearchX } from "lucide-react";
import { lootSearchStatusPanels } from "./loot-search-status-panels";
import { useLootSearchCommand } from "./use-loot-search-command";
import { useVisualViewportHeight } from "@/hooks/use-visual-viewport-height";

import {
  allTrue,
  containerVariants,
  getPlayerRowValue,
  isInScope,
  renderIf,
  type GuildSearchScope,
} from "./loot-search-presentation";
import { useGuildSearchRows } from "./use-guild-search-rows";
import { GuildSearchFooter } from "./guild-search-footer";
import { GuildSearchDirectRow } from "./guild-search-direct-row";

export const LootSearchCommand = (
  props: Parameters<typeof useLootSearchCommand>[0],
) => {
  const command = useLootSearchCommand(props);

  const {
    t,
    activeDirectSearch,
    canSearchDirectly,
    handleDirectSearch,
    handleClearDirectSearch,
    searchQuery,
    setSearchQuery,
    trimmedSearch,
    canSearchLoots,
    world,
    pageResults,
    handleSelectPage,
    isHid,
    hidItem,
    showSearchResults,
    npcResults,
    handleSelectNpc,
    itemResults,
    handleSelectItem,
    playerResults,
    handleSelectPlayer,
    showNoResults,
    open,
    handleOpenChange,
  } = command;

  const isMobile = useIsMobile();
  const inputRef = useRef<HTMLInputElement>(null);

  useVisualViewportHeight(open && isMobile);

  const {
    activeScope,
    setScope,
    scopeOptions,
    showDirectSearch,
    selectedValue,
    selectValue,
  } = useGuildSearchRows({
    trimmedSearch,
    pageResults,
    showSearchResults,
    npcValues: npcResults.map((npc) => `npc-${npc.name}`),
    itemValues: itemResults.map((item) => `item-${item.name}`),
    playerValues: playerResults.map(getPlayerRowValue),
    hidValue: isHid && hidItem ? `hid-${hidItem.hid}` : null,
    canSearchDirectly,
  });

  const handleScopeChange = (nextScope: GuildSearchScope) => {
    setScope(nextScope);
    inputRef.current?.focus();
  };

  const handlePaletteOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) setScope("all");

    handleOpenChange(nextOpen);
  };

  const dialogContent = (
    <>
      <div className="relative">
        <CommandInput
          ref={inputRef}
          placeholder={t(
            isMobile
              ? "layout.navigation.searchPlaceholder"
              : "loots.searchCommand.placeholder",
          )}
          value={searchQuery}
          onValueChange={setSearchQuery}
          className="pr-14 md:text-base"
        />
        <Kbd className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 max-md:hidden">
          Esc
        </Kbd>
      </div>
      {scopeOptions.length > 1 && (
        <div className="border-b border-border px-2.5 py-2 max-md:hidden">
          <AnimatedToggleGroup
            size="sm"
            label={t("loots.searchCommand.scopeLabel")}
            value={activeScope}
            onValueChange={handleScopeChange}
            options={[
              { value: "all", label: t("loots.searchCommand.scopeAll") },
              ...scopeOptions.map(({ group, count }) => ({
                value: group,
                label: `${t(`loots.searchCommand.${group}`)} ${count}`,
              })),
            ]}
          />
        </div>
      )}
      <CommandList className="custom-scrollbar max-h-[min(60dvh,30rem)] min-h-48 p-1.5">
        {pageResults.length > 0 && isInScope(activeScope, "pages") && (
          <GuildSearchPages pages={pageResults} onSelect={handleSelectPage} />
        )}
        {renderIf(
          allTrue(!trimmedSearch, pageResults.length > 0, canSearchLoots),
          <div className="mx-1 mt-1 flex items-center gap-3 px-2.5 py-2 text-sm text-muted-foreground">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-secondary">
              <ClipboardPaste className="size-4 text-primary" />
            </span>
            <span className="min-w-0">
              {t("loots.searchCommand.hidHint")}{" "}
              <code className="font-mono text-foreground">
                {t("loots.searchCommand.hidExample")}
              </code>
            </span>
          </div>,
        )}
        <AnimatePresence mode="wait" initial={false}>
          {lootSearchStatusPanels(command)}

          {renderIf(
            showSearchResults,
            <LootSearchResults
              key="search-results"
              world={world}
              scope={activeScope}
              npcResults={npcResults}
              t={t}
              handleSelectNpc={handleSelectNpc}
              itemResults={itemResults}
              handleSelectItem={handleSelectItem}
              playerResults={playerResults}
              handleSelectPlayer={handleSelectPlayer}
            />,
          )}

          {renderIf(
            showNoResults,
            <m.div
              key="no-results"
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="flex h-full flex-col"
            >
              <EmptyState
                compact
                scene="search"
                icon={SearchX}
                title={t("loots.searchCommand.noResults")}
                description={t("loots.searchCommand.noResultsDescription")}
                className="flex-1"
              />
            </m.div>,
          )}
        </AnimatePresence>

        {showDirectSearch && (
          <GuildSearchDirectRow
            term={trimmedSearch}
            onSelect={handleDirectSearch}
          />
        )}
      </CommandList>

      {activeDirectSearch && (
        <div className="border-t border-border p-2">
          <LootDirectSearchNotice
            term={activeDirectSearch}
            onClear={handleClearDirectSearch}
          />
        </div>
      )}

      <GuildSearchFooter world={world} />
    </>
  );

  return (
    <CommandDialog
      shouldFilter={false}
      open={open}
      onOpenChange={handlePaletteOpenChange}
      value={selectedValue}
      onValueChange={selectValue}
      title={t("loots.searchCommand.dialogTitle")}
      description={t("loots.searchCommand.dialogDescription")}
      showCloseButton={isMobile}
      className="top-[12vh] w-[calc(100%-1rem)] max-w-[600px] translate-y-0 rounded-xl border-border bg-card shadow-[0_24px_64px_rgba(0,0,0,0.55)] max-md:top-2 max-md:flex max-md:max-h-[calc(var(--visual-viewport-height,100dvh)-1rem)] max-md:flex-col sm:max-w-[600px] [&_[data-slot=command]]:rounded-xl [&_[data-slot=command]]:bg-card"
    >
      {dialogContent}
    </CommandDialog>
  );
};

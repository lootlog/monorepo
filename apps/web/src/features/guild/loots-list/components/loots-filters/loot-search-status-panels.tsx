import { CommandGroup, CommandItem } from "@lootlog/ui/components/command";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import * as m from "framer-motion/m";
import {
  ArrowRight,
  CircleAlert,
  ClipboardPaste,
  PackageSearch,
  SearchX,
} from "lucide-react";
import { LoadingSlot } from "@/components/common/loading-slot";
import { LootSearchHitContent } from "./loot-search-hit-content";
import {
  allTrue,
  containerVariants,
  renderIf,
} from "./loot-search-presentation";
import type { useLootSearchCommand } from "./use-loot-search-command";

export const lootSearchStatusPanels = ({
  t,
  trimmedSearch,
  pageResults,
  showKeepTyping,
  isHidInput,
  isHid,
  isHidLoading,
  isHidError,
  showHidNotFound,
  hidItem,
  handleSelectItemByHid,
  showSearchLoading,
  showSearchError,
}: ReturnType<typeof useLootSearchCommand>) => [
  renderIf(
    allTrue(!trimmedSearch, pageResults.length === 0),
    <m.div
      key="idle"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="flex h-full flex-col"
    >
      <EmptyState
        compact
        scene="search"
        icon={PackageSearch}
        title={t("loots.searchCommand.idleTitle")}
        description={t("loots.searchCommand.startTyping")}
        className="flex-1"
        action={
          <div className="grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1.5 rounded-lg border border-border bg-background px-3 py-2 text-left text-xs text-muted-foreground sm:flex">
            <ClipboardPaste className="size-4 text-primary" />
            <span>{t("loots.searchCommand.hidHint")}</span>
            <code className="col-span-2 font-mono text-foreground sm:col-auto">
              {t("loots.searchCommand.hidExample")}
            </code>
          </div>
        }
      />
    </m.div>,
  ),

  renderIf(
    showKeepTyping,
    <m.div
      key="keep-typing"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="flex h-full flex-col"
    >
      <EmptyState
        compact
        scene="search"
        icon={PackageSearch}
        title={t("loots.searchCommand.keepTyping")}
        className="flex-1"
      />
    </m.div>,
  ),

  renderIf(
    allTrue(isHidInput, !isHid),
    <m.div
      key="invalid-hid"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="flex h-full flex-col"
    >
      <EmptyState
        compact
        icon={CircleAlert}
        title={t("loots.searchCommand.hidInvalidTitle")}
        description={t("loots.searchCommand.hidInvalidDescription")}
        action={
          <code className="rounded-md bg-background px-2.5 py-1.5 font-mono text-xs text-foreground">
            {t("loots.searchCommand.hidExample")}
          </code>
        }
        className="flex-1"
      />
    </m.div>,
  ),

  renderIf(
    allTrue(isHid, isHidLoading),
    <m.div
      key="hid-loading"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="flex h-full flex-col"
    >
      <EmptyState
        compact
        media={<LoadingSlot size="small" />}
        title={t("loots.searchCommand.hidLoadingTitle")}
        action={
          <code className="max-w-full truncate font-mono text-xs text-muted-foreground">
            {trimmedSearch}
          </code>
        }
        className="flex-1"
      />
    </m.div>,
  ),

  renderIf(
    allTrue(isHid, isHidError),
    <m.div
      key="hid-error"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="flex h-full flex-col"
    >
      <EmptyState
        compact
        icon={CircleAlert}
        title={t("loots.searchCommand.hidErrorTitle")}
        description={t("loots.searchCommand.hidErrorDescription")}
        className="flex-1"
      />
    </m.div>,
  ),

  renderIf(
    showHidNotFound,
    <m.div
      key="hid-not-found"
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
        title={t("loots.searchCommand.hidNotFoundTitle")}
        description={t("loots.searchCommand.hidNotFoundDescription")}
        action={
          <code className="max-w-full truncate font-mono text-xs text-muted-foreground">
            {trimmedSearch}
          </code>
        }
        className="flex-1"
      />
    </m.div>,
  ),

  isHid && hidItem && (
    <m.div
      key="hid-result"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
    >
      <CommandGroup heading={t("loots.searchCommand.itemById")}>
        <CommandItem
          value={`hid-${hidItem.hid}`}
          onSelect={() => handleSelectItemByHid(hidItem.hid)}
          className="min-h-14 rounded-lg px-3 py-2"
        >
          <LootSearchHitContent
            hit={{ kind: "hid", item: hidItem, term: trimmedSearch }}
          />
          <ArrowRight className="size-4 text-primary" />
        </CommandItem>
      </CommandGroup>
    </m.div>
  ),

  renderIf(
    showSearchLoading,
    <m.div
      key="search-loading"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="flex h-full flex-col items-center justify-center py-10 text-muted-foreground"
    >
      <LoadingSlot size="small" className="mb-3" />
      <span className="text-sm">{t("loots.searchCommand.loading")}</span>
    </m.div>,
  ),

  renderIf(
    showSearchError,
    <m.div
      key="search-error"
      role="alert"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="flex h-full flex-col"
    >
      <EmptyState
        compact
        icon={CircleAlert}
        title={t("common.searchUnavailable")}
        className="flex-1"
      />
    </m.div>,
  ),
];

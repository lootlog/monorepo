import { ItemSearchHitContent } from "@/components/tiles/item-search-hit-content";
import {
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@lootlog/ui/components/command";
import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import type {
  ItemCandidate,
  useGuildDocItemCandidates,
} from "./use-guild-doc-item-candidates";

type GuildDocItemCandidateListProps = {
  candidates: ReturnType<typeof useGuildDocItemCandidates>;
  chosenKey: string | undefined;
  onSelect: (candidate: ItemCandidate) => void;
};

export const GuildDocItemCandidateList = ({
  candidates,
  chosenKey,
  onSelect,
}: GuildDocItemCandidateListProps) => {
  const { t } = useTranslation();

  const renderCandidate = (candidate: ItemCandidate) => (
    <CommandItem
      key={candidate.key}
      value={candidate.key}
      onSelect={() => onSelect(candidate)}
      className="min-h-11"
    >
      <ItemSearchHitContent item={{ ...candidate.item, lvl: candidate.lvl }} />
      <Check
        aria-hidden="true"
        className={
          chosenKey === candidate.key
            ? "size-4 text-primary"
            : "size-4 opacity-0"
        }
      />
    </CommandItem>
  );

  return (
    <CommandList className="max-h-64">
      {candidates.showEmpty && (
        <CommandEmpty>{t("docs.itemDialog.empty")}</CommandEmpty>
      )}
      {candidates.current && (
        <CommandGroup heading={t("docs.itemDialog.current")}>
          {renderCandidate(candidates.current)}
        </CommandGroup>
      )}
      {candidates.loot && (
        <CommandGroup heading={t("docs.itemDialog.fromLoots")}>
          {renderCandidate(candidates.loot)}
        </CommandGroup>
      )}
      {candidates.catalog.length > 0 && (
        <CommandGroup heading={t("docs.itemDialog.fromCatalog")}>
          {candidates.catalog.map(renderCandidate)}
        </CommandGroup>
      )}
      {candidates.catalogError && (
        <p className="px-3 py-6 text-center text-sm text-muted-foreground">
          {t("docs.itemDialog.searchError")}
        </p>
      )}
    </CommandList>
  );
};

import {
  defineSearchParams,
  SearchParamInteger,
  useSearchParamsState,
} from "@/lib/router/search-params";

export const selectedLootSearchParams = defineSearchParams({
  lootId: SearchParamInteger,
});

export const useSelectedLoot = () => {
  const [{ lootId: selectedLootId = null }, setSearch] = useSearchParamsState(
    selectedLootSearchParams,
  );

  const openLootDetails = (lootId: number) => {
    setSearch({ lootId });
  };

  const closeLootDetails = () => {
    setSearch({ lootId: null });
  };

  return {
    selectedLootId,
    openLootDetails,
    closeLootDetails,
    isOpen: selectedLootId !== null,
  };
};

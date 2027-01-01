import { formatLevel } from "@lootlog/domain/profession";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import type { SearchTimersNpcResponseDto } from "@lootlog/client/main";
import { AutocompleteSuggestions } from "@/components/ui/autocomplete-suggestions";
import { getNpcTypeNames } from "@/constants/margonem";
import { formFieldLabelClassName } from "@/components/ui/form-field";
import type { useAddTimerForm } from "./use-add-timer-form";

export function TimerNpcSearch({
  form,
}: {
  form: ReturnType<typeof useAddTimerForm>;
}) {
  const {
    t,
    forgetNpc,
    searchQuery,
    setSearchQuery,
    showSuggestions,
    suggestions,
    npcResults,
    npcSearchFailed,
    npcSearchLoading,
    retryNpcSearch,
    handleNpcSelect,
    handleSearchKeyDown,
    hasSearchResults,
    showNoResults,
  } = form;

  return (
    <div className="ll:relative ll:w-full">
      <Label htmlFor="npcSearch" className={formFieldLabelClassName}>
        {t("addForm.searchNpcLabel")}
      </Label>
      <Input
        id="npcSearch"
        autoComplete="off"
        autoFocus
        placeholder={t("addForm.searchNpcPlaceholder")}
        value={searchQuery}
        onChange={(e) => {
          setSearchQuery(e.target.value);
          forgetNpc();
          suggestions.open();
        }}
        onKeyDown={handleSearchKeyDown}
        onBlur={suggestions.closeAfterBlur}
      />
      <AutocompleteSuggestions<SearchTimersNpcResponseDto>
        items={npcResults ?? []}
        errorMessage={
          showSuggestions && npcSearchFailed
            ? t("addForm.npcSearchError")
            : undefined
        }
        isLoading={showSuggestions && npcSearchLoading}
        isOpen={showSuggestions && !!hasSearchResults}
        loadingMessage={t("addForm.npcSearching")}
        onRetry={() => {
          void retryNpcSearch();
        }}
        onSelect={handleNpcSelect}
        selectedIndex={suggestions.selectedIndex}
        keyExtractor={(npc) => npc.timerKey}
        renderItem={(npc) => {
          const longname = getNpcTypeNames(npc.type)
            ? t(`npcType:${npc.type}`)
            : t("addForm.mobFallback");

          const npcDetails =
            npc.lvl > 0 && npc.prof ? formatLevel(npc.lvl, npc.prof) : "";

          return (
            <>
              <span className="ll:block ll:font-semibold">{npc.name}</span>
              <span className="ll:block ll:text-[10px] ll:text-muted-foreground">
                {[longname, npcDetails].filter(Boolean).join(" • ")}
              </span>
            </>
          );
        }}
        noResultsMessage={t("addForm.npcNotFound")}
        showNoResults={showNoResults}
      />
    </div>
  );
}

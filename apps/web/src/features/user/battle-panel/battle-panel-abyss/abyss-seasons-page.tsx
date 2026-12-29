import { BattleCharacterFallback } from "../components/battle-character-fallback";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { ResultsSurface } from "@/components/common/results-surface";
import { StatisticsQueryPanel } from "@/features/user/battle-panel/battle-panel-statistics/components/statistics-query-panel";
import {
  battlePanelAbyssSearchParams,
  normalizeBattlePanelCharacterId,
} from "@/features/user/battle-panel/battle-panel-search";
import { BattleCharacterSelect } from "@/features/user/battle-panel/components/battle-character-select";
import {
  useGetAbyssSeasons,
  useGetUserCharacters,
} from "@lootlog/client/battlelog";
import { Swords } from "lucide-react";
import { useSearchParamsState } from "@/lib/router/search-params";
import { useTranslation } from "react-i18next";
import { AbyssSeasonsList } from "./abyss-seasons-list";
import { AbyssSeasonsListSkeleton } from "./abyss-seasons-list-skeleton";

export function AbyssSeasonsPage() {
  const { t } = useTranslation();

  const [queryState, setQueryState] = useSearchParamsState(
    battlePanelAbyssSearchParams,
  );

  const charactersQuery = useGetUserCharacters();

  const characterId =
    normalizeBattlePanelCharacterId(queryState.characterId) ??
    charactersQuery.data?.characters[0]?.id;

  const seasonsQuery = useGetAbyssSeasons(
    { characterId: characterId ?? "" },
    { query: { enabled: Boolean(characterId) } },
  );

  const seasons = seasonsQuery.data;

  const renderSeasons = () => {
    if (!characterId) {
      return (
        <BattleCharacterFallback
          query={charactersQuery}
          loading={<AbyssSeasonsListSkeleton />}
        />
      );
    }

    if (seasonsQuery.isPending) return <AbyssSeasonsListSkeleton />;

    return (
      <StatisticsQueryPanel query={seasonsQuery}>
        {seasons && seasons.length > 0 ? (
          <AbyssSeasonsList characterId={characterId} seasons={seasons} />
        ) : (
          <div className="p-3">
            <EmptyState
              fill
              scene="battle"
              icon={Swords}
              title={t("battlePanel.abyss.emptyTitle")}
              description={t("battlePanel.abyss.emptyDescription")}
            />
          </div>
        )}
      </StatisticsQueryPanel>
    );
  };

  return (
    <>
      <h1 className="sr-only">{t("battlePanel.abyss.title")}</h1>
      <ResultsSurface
        search={
          <BattleCharacterSelect
            characterId={characterId}
            onCharacterChange={(nextCharacterId) =>
              setQueryState({ characterId: nextCharacterId ?? null })
            }
          />
        }
        filtersLabel={t("battlePanel.filters.title")}
      >
        {renderSeasons()}
      </ResultsSurface>
    </>
  );
}

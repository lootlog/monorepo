import { NPC_RARITY_CONFIG } from "./npc-rarity-config";

import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { ResultsSurface } from "@/components/common/results-surface";
import { useFilteredListSurface } from "@/components/common/use-filtered-list-surface";
import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";
import { useGuildId } from "@/hooks/context/use-guild-id";
import { useGetLootlogConfig, NpcType } from "@lootlog/client/main";
import { Gem, SearchX, Settings2 } from "lucide-react";

import { useTranslation } from "react-i18next";
import { ClearFiltersButton } from "@/components/common/clear-filters-button";
import { SettingsListEmpty } from "@/components/common/settings-list-empty";
import { SettingsListError } from "@/components/common/settings-list-error";
import { SettingsTabPage } from "@/components/common/settings-tab-page";
import { NpcTile } from "./npc-tile";

export const NpcsSettingsContent = () => {
  const { t } = useTranslation();
  const guildId = useGuildId() ?? "";

  const {
    data: config,
    isError,
    isFetching,
    refetch,
  } = useGetLootlogConfig({ guildId });

  const configuredNpcs = (config?.npcs ?? []).filter(
    (npc) => npc.npcType !== NpcType.COMMON,
  );

  const { visible, clear, surface } = useFilteredListSurface({
    items: configuredNpcs,
    searchLabel: t("settings.npcs.searchPlaceholder"),
    searchText: (npc) =>
      [
        t(`npcType.${npc.npcType}`),
        ...npc.allowedRarities.map((rarity) => t(`itemRarity.${rarity}`)),
      ].join(" "),
    filterLabel: t("settings.npcs.raritiesTitle"),
    filterIcon: Gem,
    group: (npc) =>
      !npc.allowedRarities.length
        ? "none"
        : NPC_RARITY_CONFIG.every(({ key }) =>
              npc.allowedRarities.includes(key),
            )
          ? "all"
          : "some",
    describe: (key) => t(`settings.npcs.scope.${key}`),
  });

  const filteredNpcs = [...visible].sort((a, b) =>
    t(`npcType.${a.npcType}`).localeCompare(t(`npcType.${b.npcType}`)),
  );

  const renderContent = () => {
    if (!config && isError) {
      return (
        <SettingsListError
          title={t("settings.npcs.empty.loadError")}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      );
    }

    if (!config) {
      return (
        <CardListSkeleton rows={8} card={<ListTileSkeleton media="box" />} />
      );
    }

    if (configuredNpcs.length === 0) {
      return (
        <SettingsListEmpty
          scene="hunt"
          icon={Settings2}
          title={t("settings.npcs.empty.title")}
          description={t("settings.npcs.empty.description")}
        />
      );
    }

    if (filteredNpcs.length === 0) {
      return (
        <SettingsListEmpty
          scene="search"
          icon={SearchX}
          title={t("settings.npcs.empty.filteredTitle")}
          description={t("settings.npcs.empty.filteredDescription")}
          action={<ClearFiltersButton onClear={clear} />}
        />
      );
    }

    return filteredNpcs.map((npc) => (
      <NpcTile key={npc.id} guildId={guildId} npc={npc} />
    ));
  };

  return (
    <SettingsTabPage title={t("settings.npcs.title")}>
      <ResultsSurface {...surface} filtersLabel={t("settings.npcs.title")}>
        {renderContent()}
      </ResultsSurface>
    </SettingsTabPage>
  );
};

import { Schema } from "effect";
import {
  getRecentWorldGroups,
  WorldCombobox,
} from "@/components/world-combobox";
import { addRecentWorld } from "@/lib/recent-worlds";
import { useGetWorldsByGuildId } from "@lootlog/client/main";
import { useSettingsStore } from "@/store/settings.store";
import { useGameStore } from "@/store/game.store";
import { type FC, useEffect } from "react";
import { useLocalStorage } from "@lootlog/ui/hooks/use-local-storage";
import { storageKey } from "@/lib/storage-key";
import { getFixedT } from "@/i18n/translation";
import { useSelectedLootlogGuildId } from "@/hooks/use-selected-lootlog-guild";
import { useDelayedVisibility } from "@/hooks/ui/use-delayed-visibility";
import { useLootlogGuilds } from "@/hooks/use-lootlog-guilds";

const t = getFixedT("common");

const recentWorldsSchema = Schema.mutable(Schema.Array(Schema.String));

const DEFAULT_RECENT_WORLDS: string[] = [];

const recentWorldsKey = (accountId: string, characterId: string) =>
  storageKey(`ll:recent-worlds:${accountId}:${characterId}`);

type WorldSelectorProps = {
  disabled?: boolean;
  className?: string;
  variant?: "default" | "strip";
};

export const WorldSelector: FC<WorldSelectorProps> = ({
  disabled = false,
  className = "",
  variant = "default",
}) => {
  const { guildsQuery, preferencesQuery, visibleGuilds } = useLootlogGuilds();

  const characterId = useGameStore(
    (state) => state.game?.hero.characterId ?? "",
  );

  const accountId = useGameStore((state) => state.game?.hero.accountId ?? "");
  const gameWorld = useGameStore((state) => state.game?.world);
  const guildId = useSelectedLootlogGuildId();

  const world = useSettingsStore((state) =>
    guildId ? state.worldByGuildId[guildId] : undefined,
  );

  const setWorld = useSettingsStore((state) => state.setWorld);

  const {
    data: worlds,
    isFetching,
    isSuccess,
    isLoading,
  } = useGetWorldsByGuildId(
    { guildId: guildId ?? "" },
    {
      query: {
        enabled: !!guildId,
      },
    },
  );

  const [recentWorlds, setRecentWorlds] = useLocalStorage<string[]>(
    recentWorldsKey(accountId, characterId),
    DEFAULT_RECENT_WORLDS,
    recentWorldsSchema,
  );

  const showLoading = useDelayedVisibility(isLoading);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- clear an unavailable override from persisted preferences after the guild worlds load
  useEffect(() => {
    if (
      isSuccess &&
      !isFetching &&
      guildId &&
      world &&
      world !== gameWorld &&
      !worlds.includes(world)
    ) {
      setWorld(guildId, undefined);
    }
  }, [guildId, isFetching, isSuccess, worlds, world, gameWorld, setWorld]);

  const options = worlds ?? [];

  const availableWorlds =
    gameWorld && !options.includes(gameWorld)
      ? [gameWorld, ...options]
      : options;

  const worldGroups = getRecentWorldGroups(availableWorlds, recentWorlds, {
    recent: t("worldSelector.recent"),
    rest: t("worldSelector.allWorlds"),
  });

  const handleWorldChange = (newWorld: string) => {
    if (!guildId) return;

    setRecentWorlds(addRecentWorld(recentWorlds, newWorld));
    setWorld(guildId, newWorld === gameWorld ? undefined : newWorld);
  };

  if (
    !guildsQuery.isFetched ||
    !preferencesQuery.isFetched ||
    visibleGuilds.length === 0
  ) {
    return null;
  }

  const placeholder = showLoading
    ? t("async.loading")
    : t("worldSelector.placeholder");

  return (
    <WorldCombobox
      groups={worldGroups}
      value={world || gameWorld}
      onValueChange={handleWorldChange}
      placeholder={placeholder}
      disabled={disabled || isLoading}
      variant={variant}
      className={className}
    />
  );
};

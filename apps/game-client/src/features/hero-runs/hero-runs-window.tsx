import { useState } from "react";
import { ListPlus, MapPin } from "lucide-react";
import type { UseQueryResult } from "@tanstack/react-query";
import type { HeroRunResponseDto } from "@lootlog/client/main";
import { Capability } from "@lootlog/schema/permissions";
import { AsyncContent } from "@/components/async-content";
import { DraggableWindow } from "@/components/draggable-window/draggable-window";
import { EmptyState } from "@/components/empty-state";
import { GuildSwitcher } from "@/components/guild-switcher";
import { toolbarStripClassName } from "@/components/ui/toolbar-strip";
import { IconButton } from "@/components/ui/icon-button";
import { useGuildsAllowing } from "@/hooks/api/use-guilds-allowing";
import { useSelectedLootlogGuildId } from "@/hooks/use-selected-lootlog-guild";
import { getFixedT } from "@/i18n/translation";
import { useWindowsStore } from "@/store/windows.store";
import { HeroPicker } from "./components/hero-picker";
import { HeroRunsList } from "./components/hero-runs-list";
import { useHeroRunsStore } from "./hero-runs.store";

const t = getFixedT("heroRuns");

type HeroRunsWindowProps = {
  isOpen: boolean;
  world: string;
  query: UseQueryResult<HeroRunResponseDto[]>;
  runs: readonly HeroRunResponseDto[];
};

export const HeroRunsWindow = ({
  isOpen,
  world,
  query,
  runs,
}: HeroRunsWindowProps) => {
  const setOpen = useWindowsStore((state) => state.setOpen);
  const showSpots = useHeroRunsStore((state) => state.showSpots);
  const guildId = useSelectedLootlogGuildId();
  const [picking, setPicking] = useState(false);

  const { allowed } = useGuildsAllowing(guildId ? [guildId] : [], [
    Capability.LOOTLOG_HERO_SIGHTINGS_WRITE,
  ]);

  return (
    <DraggableWindow
      isOpen={isOpen}
      id="hero-runs"
      title={t("window.title")}
      onClose={() => setOpen("hero-runs", false)}
      contentClassName="ll:-mx-1 ll:-mb-1"
      resizable
      minHeight={82}
      minWidth={242}
      actions={
        <>
          <IconButton
            label={t("actions.showSpots")}
            active={showSpots}
            onClick={() => useHeroRunsStore.setState({ showSpots: !showSpots })}
          >
            <MapPin size={14} aria-hidden="true" />
          </IconButton>
          <IconButton
            label={t("actions.pickHeroes")}
            active={picking}
            onClick={() => setPicking(!picking)}
          >
            <ListPlus size={14} aria-hidden="true" />
          </IconButton>
        </>
      }
    >
      <div className="ll:relative ll:flex ll:h-full ll:flex-col">
        <div className={toolbarStripClassName}>
          <GuildSwitcher />
        </div>
        <div className="ll:min-h-0 ll:flex-1">
          {guildId ? (
            <AsyncContent
              error={query.data ? null : query.error}
              errorLabel={t("states.loadError")}
              isLoading={query.data === undefined && !query.error}
              loadingLabel={t("states.loading")}
              onRetry={() => void query.refetch()}
              retryLabel={t("actions.retry", { ns: "common" })}
            >
              <HeroRunsList
                guildId={guildId}
                world={world}
                runs={runs}
                canRun={allowed.has(guildId)}
                onPick={() => setPicking(true)}
              />
            </AsyncContent>
          ) : (
            <EmptyState
              title={t("errors.noLootlogSelected", { ns: "common" })}
            />
          )}
        </div>
        {picking && guildId ? (
          <HeroPicker
            guildId={guildId}
            world={world}
            onClose={() => setPicking(false)}
          />
        ) : null}
      </div>
    </DraggableWindow>
  );
};

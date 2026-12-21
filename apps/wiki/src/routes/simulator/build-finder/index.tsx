import { createFileRoute } from "@tanstack/react-router";
import { BuildFinderOptions } from "@/components/build-finder/build-finder-options";
import { BuildSearchToolbar } from "@/components/build-finder/build-search-toolbar";
import { buildSearchSummary } from "@/components/build-finder/build-search-summary";
import { FightFighters } from "@/components/fight/fight-fighters";
import { useBuildFinderSearch } from "@/hooks/use-build-finder-search";
import { t } from "@/i18n/messages";
import { BUILD_SLOTS } from "@/lib/build-finder/build-pool";
import type { BuildRival } from "@/lib/build-finder/build-run";
import {
  tunesItems,
  withSlotLockToggled,
  withSlotsLocked,
} from "@/lib/build-finder/build-settings";
import { useBuildSearchStore } from "@/lib/build-finder/build-search-store";
import type { FightSide } from "@/lib/fight/fight-run";
import { wikiPageHead } from "@/lib/link-preview";

type BuildFinderSearch = { for?: "opponent"; against?: BuildRival };

export const Route = createFileRoute("/simulator/build-finder/")({
  component: BuildFinderRoute,
  validateSearch: (search: {
    for?: unknown;
    against?: unknown;
  }): BuildFinderSearch => ({
    for: search.for === "opponent" ? search.for : undefined,
    against:
      search.against === "references" || search.against === "opponent"
        ? search.against
        : undefined,
  }),
  head: () =>
    wikiPageHead({
      path: "/simulator/build-finder",
      title: t("buildFinder.title"),
      description: t("buildFinder.description"),
      noindex: true,
    }),
});

function BuildFinderRoute() {
  const navigate = Route.useNavigate();
  const search = Route.useSearch();
  const side: FightSide = search.for ?? "mine";
  const cancel = useBuildSearchStore((state) => state.cancel);

  const {
    against,
    availableLevel,
    settings,
    changeSettings,
    searchedSet,
    active,
    notice,
    find,
  } = useBuildFinderSearch(side, search.against);

  const isRunning = active !== undefined;

  const start = () => {
    const id = find(settings);

    if (id !== null)
      void navigate({
        to: "/simulator/build-finder/results/$runId",
        params: { runId: id },
      });
  };

  return (
    <>
      <h1 className="sr-only">{t("buildFinder.title")}</h1>
      <BuildSearchToolbar
        summary={buildSearchSummary(side, against, settings, searchedSet.level)}
        settings={settings}
        onSettingsChange={changeSettings}
        running={active}
        notice={notice}
        onStart={start}
        onCancel={cancel}
      />
      <div className="grid items-start xl:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="min-w-0 xl:sticky xl:top-(--page-column-top) xl:h-[calc(100dvh-var(--page-column-top))] xl:overflow-y-auto xl:border-r xl:border-border xl:[scrollbar-width:thin]">
          <FightFighters
            slotLocks={
              settings.startFromScratch || !tunesItems(settings)
                ? undefined
                : {
                    side,
                    locks: {
                      locked: settings.lockedSlots,
                      disabled: isRunning,
                      toggle: (slotId) =>
                        changeSettings(withSlotLockToggled(settings, slotId)),
                      setAll: (isLocked) =>
                        changeSettings(
                          withSlotsLocked(
                            settings,
                            isLocked ? BUILD_SLOTS : [],
                          ),
                        ),
                    },
                  }
            }
          />
        </div>
        <div className="flex min-w-0 flex-col">
          <BuildFinderOptions
            side={side}
            onSideChange={(next) =>
              void navigate({
                search: {
                  ...search,
                  for: next === "opponent" ? next : undefined,
                },
                replace: true,
              })
            }
            rival={against}
            onRivalChange={(next) =>
              void navigate({
                search: {
                  ...search,
                  against: next,
                },
                replace: true,
              })
            }
            referenceLevel={availableLevel}
            level={searchedSet.level}
            settings={settings}
            onChange={changeSettings}
            isRunning={isRunning}
          />
        </div>
      </div>
    </>
  );
}

import {
  useLootsControllerGetWrappedTitles,
  type WrappedTitlesResponseDtoOutput,
} from "@lootlog/client/main";
import type { WrappedTitle } from "@lootlog/domain/wrapped";
import type { RuntimeOther } from "@/lib/margonem-runtime/runtime.types";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { auraRuntimeAdapter } from "@/lib/margonem-runtime/adapters/aura-runtime-adapter";
import { rendererRuntimeAdapter } from "@/lib/margonem-runtime/adapters/renderer-runtime-adapter";
import { subscribeCharacterTipUpdates } from "@/lib/margonem-runtime/adapters/tooltip-runtime-adapter";
import { useGameStore } from "@/store/game.store";
import { useOthersStore } from "@/store/others.store";
import { useSettingsStore } from "@/store/settings.store";
import { HERO_TITLE_KEY, titleLabelRenderer } from "./wrapped-title-labels";
import { titleTipLine } from "./wrapped-title-tip";

const TITLES_REFRESH_INTERVAL_MS = 5 * 60_000;

const NO_TITLES: ReadonlyMap<string, string> = new Map();

function resolveWrappedTitleTargets(
  listed: WrappedTitlesResponseDtoOutput["titles"],
  othersById: Readonly<Record<string, RuntimeOther>>,
  heroAccountId: string | undefined,
  nameOf: (title: WrappedTitle) => string,
): ReadonlyMap<string, string> {
  const titleByAccountId = new Map(
    listed.map(({ gameAccountId, title }) => [gameAccountId, title]),
  );

  const titlesByCharacterId = new Map<string, string>();
  const heroTitle = heroAccountId && titleByAccountId.get(heroAccountId);

  if (heroTitle) titlesByCharacterId.set(HERO_TITLE_KEY, nameOf(heroTitle));

  for (const other of Object.values(othersById)) {
    const title = titleByAccountId.get(other.accountId);

    if (title) titlesByCharacterId.set(other.characterId, nameOf(title));
  }

  return titlesByCharacterId;
}

export const useWrappedTitles = () => {
  const { t } = useTranslation();
  const renderer = titleLabelRenderer();
  const canvas = rendererRuntimeAdapter.isAvailable();
  const shown = useSettingsStore((state) => state.wrappedTitlesShown);
  const othersById = useOthersStore((state) => state.othersById);
  const heroAccountId = useGameStore((state) => state.game?.hero.accountId);

  const heroCharacterId = useGameStore((state) => state.game?.hero.characterId);

  const { data: list } = useLootsControllerGetWrappedTitles({
    query: {
      enabled: shown && renderer !== null,
      refetchInterval: TITLES_REFRESH_INTERVAL_MS,
      refetchOnWindowFocus: false,
      staleTime: TITLES_REFRESH_INTERVAL_MS,
    },
  });

  const titlesByCharacterId = resolveWrappedTitleTargets(
    shown ? (list?.titles ?? []) : [],
    othersById,
    heroAccountId,
    (title) => t(`wrappedTitles:${title}`),
  );

  const hasTitles = titlesByCharacterId.size > 0;
  const tipTitles = useRef(NO_TITLES);
  const drawn = useRef(NO_TITLES);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- adds the title line to Margonem's player tooltips while titles are on the map
  useEffect(() => {
    if (!canvas || !hasTitles) return;

    const unsubscribe = subscribeCharacterTipUpdates((update) => {
      const owner = auraRuntimeAdapter.getTipOwner(update.object);

      const title =
        owner &&
        tipTitles.current.get(
          owner.characterId === heroCharacterId
            ? HERO_TITLE_KEY
            : owner.characterId,
        );

      if (title) update.text += titleTipLine(title);
    });

    return () => unsubscribe?.();
  }, [canvas, hasTitles, heroCharacterId]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- keeps the labels drawn in Margonem in step with the titled players on the map
  useEffect(() => {
    if (!renderer) return;
    tipTitles.current = titlesByCharacterId;
    renderer.setTargets(titlesByCharacterId);

    if (!canvas) return;

    const changed = new Set<string>();

    for (const characterId of new Set([
      ...drawn.current.keys(),
      ...titlesByCharacterId.keys(),
    ])) {
      if (
        drawn.current.get(characterId) !== titlesByCharacterId.get(characterId)
      ) {
        changed.add(characterId);
      }
    }

    drawn.current = titlesByCharacterId;
    const heroChanged = changed.delete(HERO_TITLE_KEY);
    auraRuntimeAdapter.refreshTips(changed, heroChanged);
  }, [renderer, canvas, titlesByCharacterId]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- removes the labels from Margonem when the add-on unmounts
  useEffect(() => {
    if (!renderer) return;

    return () => renderer.setTargets(NO_TITLES);
  }, [renderer]);
};

import {
  useLootsControllerGetWrappedTitles,
  type WrappedTitlesResponseDtoOutput,
} from "@lootlog/client/main";
import type { WrappedTitle } from "@lootlog/domain/wrapped";
import { GameVersion } from "@lootlog/schema/game-version";
import type { RuntimeOther } from "@/lib/margonem-runtime/runtime.types";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { auraRuntimeAdapter } from "@/lib/margonem-runtime/adapters/aura-runtime-adapter";
import { rendererRuntimeAdapter } from "@/lib/margonem-runtime/adapters/renderer-runtime-adapter";
import { subscribeCharacterTipUpdates } from "@/lib/margonem-runtime/adapters/tooltip-runtime-adapter";
import { useGameStore } from "@/store/game.store";
import { useOthersStore } from "@/store/others.store";
import { useSettingsStore } from "@/store/settings.store";
import {
  legacyTitleTipsOf,
  NO_TITLE_TARGETS,
  type TitleTargets,
} from "./legacy-title-tips";
import { titleTipLine } from "./wrapped-title-tip";

const TITLES_REFRESH_INTERVAL_MS = 5 * 60_000;

const NO_TITLES_REFRESH_INTERVAL_MS = 60 * 60_000;

type TitleByAccountId = ReadonlyMap<string, WrappedTitle>;

const NO_ACCOUNT_TITLES: TitleByAccountId = new Map();

const titleByAccountIdOf = (
  { titles }: WrappedTitlesResponseDtoOutput,
  gameVersion: GameVersion,
): TitleByAccountId =>
  new Map(
    titles.flatMap((entry) =>
      entry.gameVersion === gameVersion
        ? [[entry.gameAccountId, entry.title]]
        : [],
    ),
  );

const refreshIntervalOf = (
  response: WrappedTitlesResponseDtoOutput | undefined,
) =>
  response?.titles.length === 0
    ? NO_TITLES_REFRESH_INTERVAL_MS
    : TITLES_REFRESH_INTERVAL_MS;

function resolveWrappedTitleTargets(
  titleByAccountId: TitleByAccountId,
  othersById: Readonly<Record<string, RuntimeOther>>,
  heroAccountId: string | undefined,
  nameOf: (title: WrappedTitle) => string,
): TitleTargets {
  if (titleByAccountId.size === 0) return NO_TITLE_TARGETS;

  const heroTitle = heroAccountId && titleByAccountId.get(heroAccountId);
  const others = new Map<string, string>();

  for (const other of Object.values(othersById)) {
    const title = titleByAccountId.get(other.accountId);

    if (title) others.set(other.characterId, nameOf(title));
  }

  return { hero: heroTitle ? nameOf(heroTitle) : null, others };
}

export const useWrappedTitles = () => {
  const { t } = useTranslation();
  const canvas = rendererRuntimeAdapter.isAvailable();
  const legacyTips = canvas ? null : legacyTitleTipsOf();
  const shown = useSettingsStore((state) => state.wrappedTitlesShown);
  const othersById = useOthersStore((state) => state.othersById);
  const heroAccountId = useGameStore((state) => state.game?.hero.accountId);

  const heroCharacterId = useGameStore((state) => state.game?.hero.characterId);

  const gameVersion =
    useGameStore((state) => state.game?.gameVersion) ?? GameVersion.PL;

  const { data: titleByAccountId = NO_ACCOUNT_TITLES } =
    useLootsControllerGetWrappedTitles({
      query: {
        enabled: shown && (canvas || legacyTips !== null),
        refetchInterval: (query) => refreshIntervalOf(query.state.data),
        refetchOnWindowFocus: false,
        select: (response) => titleByAccountIdOf(response, gameVersion),
        staleTime: TITLES_REFRESH_INTERVAL_MS,
      },
    });

  const targets = resolveWrappedTitleTargets(
    shown ? titleByAccountId : NO_ACCOUNT_TITLES,
    othersById,
    heroAccountId,
    (title) => t(`wrappedTitles:${title}`),
  );

  const hasTitles = targets.hero !== null || targets.others.size > 0;
  const tipTargets = useRef(NO_TITLE_TARGETS);
  const drawn = useRef(NO_TITLE_TARGETS);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- adds the title line to Margonem's player tooltips while titles are on the map
  useEffect(() => {
    if (!canvas || !hasTitles) return;

    const unsubscribe = subscribeCharacterTipUpdates((update) => {
      const owner = auraRuntimeAdapter.getTipOwner(update.object);

      if (!owner) return;

      const title =
        owner.characterId === heroCharacterId
          ? tipTargets.current.hero
          : tipTargets.current.others.get(owner.characterId);

      if (title) update.text += titleTipLine(title);
    });

    return () => unsubscribe?.();
  }, [canvas, hasTitles, heroCharacterId]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- keeps the title line of Margonem's player tooltips in step with the titled players on the map
  useEffect(() => {
    tipTargets.current = targets;
    legacyTips?.setTargets(targets);

    if (!canvas) return;

    const previous = drawn.current;
    const changed = new Set<string>();

    for (const [characterId, title] of targets.others) {
      if (previous.others.get(characterId) !== title) changed.add(characterId);
    }

    for (const characterId of previous.others.keys()) {
      if (!targets.others.has(characterId)) changed.add(characterId);
    }

    drawn.current = targets;
    auraRuntimeAdapter.refreshTips(changed, previous.hero !== targets.hero);
  }, [legacyTips, canvas, targets]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- removes the title lines from Margonem's tooltips when the add-on unmounts
  useEffect(() => {
    if (!legacyTips) return;

    return () => legacyTips.setTargets(NO_TITLE_TARGETS);
  }, [legacyTips]);
};

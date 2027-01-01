import {
  useGetWrappedTitles,
  type WrappedTitlesResponseDto,
} from "@lootlog/client/main";
import type { WrappedTitle } from "@lootlog/domain/wrapped";
import { GameVersion } from "@lootlog/schema/game-version";
import { useShallow } from "zustand/react/shallow";
import type { RuntimeOther } from "@/lib/margonem-runtime/runtime.types";
import { useEffect, useRef } from "react";
import { getFixedT } from "@/i18n/translation";
import { changedCharacterTipIds } from "@/lib/margonem-tooltips/changed-character-tip-ids";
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

const t = getFixedT();

const TITLES_REFRESH_INTERVAL_MS = 5 * 60_000;

const NO_TITLES_REFRESH_INTERVAL_MS = 60 * 60_000;

type TitleByAccountId = ReadonlyMap<string, string>;

const NO_ACCOUNT_TITLES: TitleByAccountId = new Map();

const titleByAccountIdOf = (
  { titles }: WrappedTitlesResponseDto,
  gameVersion: GameVersion,
): TitleByAccountId => {
  const byAccount = new Map<string, string>();
  const labels = new Map<WrappedTitle, string>();

  for (const entry of titles) {
    if (entry.gameVersion !== gameVersion) continue;
    const label = labels.get(entry.title) ?? t(`wrappedTitles:${entry.title}`);
    labels.set(entry.title, label);
    byAccount.set(entry.gameAccountId, label);
  }

  return byAccount;
};

const refreshIntervalOf = (response: WrappedTitlesResponseDto | undefined) =>
  response?.titles.length === 0
    ? NO_TITLES_REFRESH_INTERVAL_MS
    : TITLES_REFRESH_INTERVAL_MS;

function otherTitles(
  titleByAccountId: TitleByAccountId,
  othersById: Readonly<Record<string, RuntimeOther>>,
): TitleTargets["others"] {
  if (titleByAccountId.size === 0) return NO_TITLE_TARGETS.others;

  const others = new Map<string, string>();

  for (const other of Object.values(othersById)) {
    const title = titleByAccountId.get(other.accountId);

    if (title) others.set(other.characterId, title);
  }

  return others;
}

export const useWrappedTitles = () => {
  const canvas = rendererRuntimeAdapter.isAvailable();
  const legacyTips = canvas ? null : legacyTitleTipsOf();
  const shown = useSettingsStore((state) => state.wrappedTitlesShown);
  const heroAccountId = useGameStore((state) => state.game?.hero.accountId);

  const heroCharacterId = useGameStore((state) => state.game?.hero.characterId);

  const gameVersion =
    useGameStore((state) => state.game?.gameVersion) ?? GameVersion.PL;

  const { data: titleByAccountId = NO_ACCOUNT_TITLES } = useGetWrappedTitles({
    query: {
      enabled: shown && (canvas || legacyTips !== null),
      refetchInterval: (query) => refreshIntervalOf(query.state.data),
      refetchOnWindowFocus: false,
      select: (response) => titleByAccountIdOf(response, gameVersion),
      staleTime: TITLES_REFRESH_INTERVAL_MS,
    },
  });

  const titles = shown ? titleByAccountId : NO_ACCOUNT_TITLES;
  const hero = heroAccountId ? (titles.get(heroAccountId) ?? null) : null;

  const others = useOthersStore(
    useShallow(({ othersById }) => otherTitles(titles, othersById)),
  );

  const hasTitles = hero !== null || others.size > 0;
  const tipTargets = useRef(NO_TITLE_TARGETS);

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
    const previous = tipTargets.current;
    const targets = { hero, others };
    tipTargets.current = targets;
    legacyTips?.setTargets(targets);

    if (!canvas) return;

    const changed = changedCharacterTipIds(previous.others, others);
    auraRuntimeAdapter.refreshTips(changed, previous.hero !== targets.hero);
  }, [legacyTips, canvas, hero, others]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- removes the title lines from Margonem's tooltips when the add-on unmounts
  useEffect(() => {
    if (!legacyTips) return;

    return () => legacyTips.setTargets(NO_TITLE_TARGETS);
  }, [legacyTips]);
};

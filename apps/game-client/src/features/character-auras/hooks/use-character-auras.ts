import { useQueryClient } from "@tanstack/react-query";
import { GameVersion } from "@lootlog/schema/game-version";
import { useEffect, useRef } from "react";
import {
  characterAurasControllerGetAuras,
  type CharacterAurasResponseDto,
  getCharacterAurasControllerGetAurasQueryKey,
  getCharacterAurasControllerGetOwnAuraQueryKey,
  type OwnCharacterAuraResponseDto,
  useCharacterAurasControllerGetAuras,
} from "@lootlog/client/main";
import type {
  CharacterAuraId,
  CharacterAurasChanged,
} from "@lootlog/schema/character-aura";
import { useSocket } from "@/contexts/socket-context";
import { readGameClientBootstrap } from "@/lib/game-client-bootstrap";
import { auraRuntimeAdapter } from "@/lib/margonem-runtime/adapters/aura-runtime-adapter";
import { legacyAuraRuntimeAdapter } from "@/lib/margonem-runtime/adapters/legacy-aura-runtime-adapter";
import { subscribeCharacterTipUpdates } from "@/lib/margonem-runtime/adapters/tooltip-runtime-adapter";
import { useGameStore } from "@/store/game.store";
import { useOthersStore } from "@/store/others.store";
import { useSettingsStore } from "@/store/settings.store";
import { canvasAuraRenderer } from "../canvas-aura-surface";
import { applyCharacterAuraChanges } from "../character-aura-changes";
import { HERO_AURA_KEY } from "../character-aura-renderer";
import {
  characterAuraKey,
  ownAuraOf,
  resolveCharacterAuraTargets,
} from "../character-aura-targets";
import { auraMark, CharacterAuraTooltip } from "../engine/tooltip";
import { legacyAuraRenderer } from "../legacy-aura-surface";
import { NEARBY_AURA_LIMIT, resolveMapAuraMode } from "../map-aura-mode";
import { useOwnCharacterAura } from "./use-own-character-aura";

const AURAS_REFRESH_INTERVAL_MS = 5 * 60_000;

export const useCharacterAuras = () => {
  const canvas = auraRuntimeAdapter.isAvailable();

  const renderer = canvas
    ? canvasAuraRenderer
    : legacyAuraRuntimeAdapter.isAvailable()
      ? legacyAuraRenderer
      : null;

  const available = renderer !== null;
  const heroAccountId = useGameStore((state) => state.game?.hero.accountId);

  const heroCharacterId = useGameStore((state) => state.game?.hero.characterId);

  const gameVersion =
    useGameStore((state) => state.game?.gameVersion) ?? GameVersion.PL;

  const hero =
    heroAccountId && heroCharacterId
      ? { accountId: heroAccountId, characterId: heroCharacterId, gameVersion }
      : undefined;

  const heroKey = hero && characterAuraKey(hero);
  const othersById = useOthersStore((state) => state.othersById);
  const { data: own } = useOwnCharacterAura();
  const { socket } = useSocket();
  const queryClient = useQueryClient();

  const listKey = getCharacterAurasControllerGetAurasQueryKey();

  const { data: list } = useCharacterAurasControllerGetAuras({
    query: {
      queryKey: listKey,
      queryFn: async ({ signal }) =>
        (await readGameClientBootstrap("characterAuras", listKey)) ??
        characterAurasControllerGetAuras({ signal }),
      enabled: available,
      refetchInterval: AURAS_REFRESH_INTERVAL_MS,
      refetchOnWindowFocus: false,
      staleTime: AURAS_REFRESH_INTERVAL_MS,
    },
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- gateway socket listener for character aura changes
  useEffect(() => {
    if (!available || !socket) return;

    const onChanged = (change: CharacterAurasChanged) => {
      queryClient.setQueryData<CharacterAurasResponseDto>(
        getCharacterAurasControllerGetAurasQueryKey(),
        (current) => applyCharacterAuraChanges(current, change),
      );

      const game = useGameStore.getState().game;

      const current = game
        ? { ...game.hero, gameVersion: game.gameVersion ?? GameVersion.PL }
        : undefined;

      const ownKey = getCharacterAurasControllerGetOwnAuraQueryKey();

      const own = queryClient.getQueryData<OwnCharacterAuraResponseDto>(ownKey);

      const heroChange = change.auras.find(
        ({
          gameVersion: changed = GameVersion.PL,
          gameAccountId,
          characterId,
        }) =>
          changed === current?.gameVersion &&
          gameAccountId === current.accountId &&
          characterId === current.characterId,
      );

      if (heroChange && heroChange.auraId !== ownAuraOf(own, current))
        void queryClient.invalidateQueries({ queryKey: ownKey });
    };

    socket.on("character-auras.changed", onChanged);

    return () => {
      socket.off("character-auras.changed", onChanged);
    };
  }, [available, socket, queryClient]);

  const heroAura = own?.canChange ? ownAuraOf(own, hero) : null;

  const mapAuras = resolveMapAuraMode(
    useSettingsStore((state) => state.mapAuras),
  );

  const targets = resolveCharacterAuraTargets({
    listed: list?.auras ?? [],
    hero,
    heroAura,
    othersById,
  });

  const tipAuras = useRef(targets.byKey);
  const drawn = useRef<ReadonlyMap<string, CharacterAuraId>>(new Map());
  const heroMark = useRef<string | null>(null);

  const hasAuras = targets.byCharacter.size > 0;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- sets the nearby limit on the aura renderer
  useEffect(() => {
    renderer?.setOthersLimit(mapAuras === "nearby" ? NEARBY_AURA_LIMIT : null);
  }, [renderer, mapAuras]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- Margonem tooltip subscription that adds aura details
  useEffect(() => {
    if (!canvas || !hasAuras) return;
    const layer = auraRuntimeAdapter.getTipLayer();
    const tooltip = layer ? new CharacterAuraTooltip(layer) : null;

    const unsubscribe = subscribeCharacterTipUpdates((update) => {
      const owner = auraRuntimeAdapter.getTipOwner(update.object);
      const auraId = owner && tipAuras.current.get(characterAuraKey(owner));

      if (auraId) update.text += auraMark(auraId);
    });

    return () => {
      unsubscribe?.();
      tooltip?.dispose();
    };
  }, [canvas, hasAuras]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- pushes the aura targets into the aura renderer
  useEffect(() => {
    if (!renderer) return;
    tipAuras.current = targets.byKey;
    renderer.setTargets(mapAuras === "off" ? new Map() : targets.byCharacter);

    if (!canvas) return;

    const changed = new Set<string>();

    for (const key of new Set([
      ...drawn.current.keys(),
      ...targets.byCharacter.keys(),
    ])) {
      if (
        key !== HERO_AURA_KEY &&
        drawn.current.get(key) !== targets.byCharacter.get(key)
      ) {
        changed.add(key);
      }
    }

    const nextHeroMark = heroKey ? `${heroKey}:${heroAura}` : null;

    const heroChanged =
      nextHeroMark === null || heroMark.current !== nextHeroMark;

    heroMark.current = nextHeroMark;
    drawn.current = targets.byCharacter;

    auraRuntimeAdapter.refreshTips(changed, heroChanged);
  }, [renderer, canvas, targets, mapAuras, heroKey, heroAura]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- clears the aura renderer targets on unmount
  useEffect(() => {
    if (!renderer) return;

    return () => renderer.setTargets(new Map());
  }, [renderer]);
};

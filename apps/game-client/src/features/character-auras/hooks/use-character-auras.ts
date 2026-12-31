import { useQueryClient } from "@tanstack/react-query";
import { GameVersion } from "@lootlog/schema/game-version";
import { useEffect, useRef } from "react";
import {
  getAuras,
  type CharacterAurasResponseDto,
  type OwnCharacterAuraResponseDto,
  useGetAuras,
} from "@lootlog/client/main";
import type { CharacterAurasChanged } from "@lootlog/schema/character-aura";
import { useSocket } from "@/contexts/socket-context";
import { useAnimationEffects } from "@/hooks/use-animation-effects";
import { readGameClientBootstrap } from "@/lib/game-client-bootstrap";
import { AURA_CATALOG, queryKeys } from "@/lib/query-keys";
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
  type CharacterAuraTargets,
} from "../character-aura-targets";
import { auraMark, CharacterAuraTooltip } from "../engine/tooltip";
import { legacyAuraRenderer } from "../legacy-aura-surface";
import { NEARBY_AURA_LIMIT, resolveMapAuraMode } from "../map-aura-mode";
import { useOwnCharacterAura } from "./use-own-character-aura";

const AURAS_REFRESH_INTERVAL_MS = 5 * 60_000;

const NO_AURAS: CharacterAuraTargets = {
  byKey: new Map(),
  byCharacter: new Map(),
};

export const useCharacterAuras = () => {
  const canvas = auraRuntimeAdapter.isAvailable();

  const renderer = canvas
    ? canvasAuraRenderer
    : legacyAuraRuntimeAdapter.isAvailable()
      ? legacyAuraRenderer
      : null;

  const available = renderer !== null;
  const mode = useSettingsStore((state) => state.mapAuras);
  const mapAuras = useAnimationEffects() ? resolveMapAuraMode(mode) : "off";
  const enabled = available && mapAuras !== "off";
  const { hero, heroAura } = useOwnCharacterAura();

  const othersById = useOthersStore((state) =>
    enabled ? state.othersById : null,
  );

  const { socket } = useSocket();
  const queryClient = useQueryClient();

  const listKey = queryKeys.auras();

  const { data: list } = useGetAuras(AURA_CATALOG, {
    query: {
      queryKey: listKey,
      queryFn: async ({ signal }) =>
        (await readGameClientBootstrap("characterAuras", listKey)) ??
        getAuras(AURA_CATALOG, { signal }),
      enabled,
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
        queryKeys.auras(),
        (current) => applyCharacterAuraChanges(current, change),
      );

      const game = useGameStore.getState().game;

      const current = game
        ? { ...game.hero, gameVersion: game.gameVersion ?? GameVersion.PL }
        : undefined;

      const ownKey = queryKeys.ownAura();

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

  const targets = othersById
    ? resolveCharacterAuraTargets({
        listed: list?.auras ?? [],
        hero,
        heroAura,
        othersById,
      })
    : NO_AURAS;

  const drawn = useRef(NO_AURAS);
  const heroMark = useRef<string | null>(null);

  const nextHeroMark =
    enabled && hero && heroAura
      ? `${characterAuraKey(hero)}:${heroAura}`
      : null;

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
      const auraId = owner && drawn.current.byKey.get(characterAuraKey(owner));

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
    renderer.setTargets(targets.byCharacter);

    if (!canvas) return;

    const previous = drawn.current.byCharacter;
    drawn.current = targets;
    const changed = new Set<string>();

    for (const key of new Set([
      ...previous.keys(),
      ...targets.byCharacter.keys(),
    ])) {
      if (
        key !== HERO_AURA_KEY &&
        previous.get(key) !== targets.byCharacter.get(key)
      ) {
        changed.add(key);
      }
    }

    const heroChanged = heroMark.current !== nextHeroMark;

    heroMark.current = nextHeroMark;

    auraRuntimeAdapter.refreshTips(changed, heroChanged);
  }, [renderer, canvas, targets, nextHeroMark]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- clears the aura renderer targets on unmount
  useEffect(() => {
    if (!renderer) return;

    return () => renderer.setTargets(NO_AURAS.byCharacter);
  }, [renderer]);
};

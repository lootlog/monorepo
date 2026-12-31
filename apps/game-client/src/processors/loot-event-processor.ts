import { getNpcType, MIN_LOOT_NPC_WT } from "@lootlog/domain/npc-type";
import { getProfByShortname } from "@lootlog/domain/profession";
import { resolveLootAcceptance } from "@lootlog/domain/loot-acceptance";
import { capturesMapPlayers } from "@lootlog/domain/loot-draw";
import { getFreshCharacterCatchingGuildIds } from "@/hooks/api/use-lootlog-characters-config";
import {
  CreateLootDtoSource,
  type CreateLootDtoMapPlayersSnapshotItem,
} from "@lootlog/client/main";
import { getApiErrorStringField } from "@lootlog/client/transport";
import { checkLootRejection } from "@/processors/rejected-loot-memory";
import { itemStatValue } from "@lootlog/domain/item-stat";
import { useOthersStore } from "@/store/others.store";
import {
  createLootDebugContext,
  logLootCreateDebug,
  type LootCreateDebugContext,
} from "@/lib/loot-create-debug";
import { logSkippedAction } from "@/lib/logs/log-actions";
import { getLoot } from "@/utils/game/get-loots";
import {
  getBattleParticipants,
  type Npc,
  type PartyMember,
} from "@/utils/game/get-battle-participants";
import type { GameEvent } from "@lootlog/margonem/game-events";
import { createLoot } from "@/api/loot.api";
import { useBattleStore } from "@/store/game-store/battle.store";
import { useLootStore } from "@/store/game-store/loot.store";
import { reportSubmissionOutcome } from "@/store/game-store/submission-feedback.store";
import {
  useDialogStore,
  type DialogNpcContextSource,
} from "@/store/game-store/dialog.store";
import { useNpcsStore } from "@/store/npcs.store";
import type {
  RuntimeGameSnapshot,
  RuntimeIngressSnapshot,
  RuntimeNpc,
} from "@/lib/margonem-runtime/runtime.types";
import { useGameStore } from "@/store/game.store";
import { resolveDialogLootNpcLevel } from "@/utils/game/resolve-dialog-loot-npc-level";

const NO_LOOTLOG_ACCEPTS_LOOT_CODE = "NO_GUILD_CONFIG_ACCEPTS_THIS_LOOT";

type Loots = ReturnType<typeof getLoot>;

function logSkippedLoot(
  debugContext: LootCreateDebugContext,
  loots: Loots,
  reason: string,
  details?: {
    eventNpcDelIds?: number[];
    npcId?: number;
    resolutionSource?: DialogNpcContextSource;
  },
) {
  logLootCreateDebug("skipped", { ...debugContext, ...details, reason });

  if (!loots.length) return;

  logSkippedAction({
    actionType: "create_loot",
    reason,
    payload: {
      source: debugContext.source.toUpperCase(),
      loots: loots.map(({ name, stat }) => ({
        name,
        rarity: itemStatValue(stat, "rarity"),
      })),
    },
  });
}

export class LootEventProcessor {
  handleLootFromBattle(
    event: GameEvent,
    ingress?: RuntimeIngressSnapshot,
    observedAt?: number,
  ): void {
    if (!event.item || event.loot?.source !== "fight") return;

    const debugContext = createLootDebugContext("fight");
    const battleStore = useBattleStore.getState();
    const { battleWarriors } = battleStore.unclaimedLootBattle ?? battleStore;
    const lootStore = useLootStore.getState();
    const game = useGameStore.getState().game ?? ingress?.game;

    logLootCreateDebug("event-detected", {
      ...debugContext,
      battleWarriors,
      event,
    });

    const loots = getLoot(event.item, event.loot);

    const skip = (reason: string) =>
      logSkippedLoot(debugContext, loots, reason);

    lootStore.setLastLootId(null);
    const claimed = battleStore.claimBattleLoot(observedAt ?? Date.now());

    if (Object.keys(battleWarriors).length === 0)
      return skip("missing-battle-warriors");

    if (!claimed) return skip("no-unclaimed-ended-battle");

    if (!game) return skip("missing-runtime-game-snapshot");

    if (!event.f) return skip("missing-fight-data");

    if (!loots.length) return skip("empty-parsed-loots");

    const { npcs, party, map, onBattleMap } = getBattleParticipants(
      claimed,
      game,
    );

    if (!npcs.length) return skip("missing-battle-npcs");

    const acceptance = this.resolveAcceptance(npcs, loots, game, debugContext);

    if (acceptance.rejected) return;

    const { hero, gameVersion } = game;

    if (gameVersion === null) return skip("unknown-game-version");

    const payload = {
      world: game.world,
      gameVersion,
      source: CreateLootDtoSource.FIGHT,
      location: map.name,
      npcs,
      loots,
      players: party,
      ...(onBattleMap &&
        this.captureMapPlayers(CreateLootDtoSource.FIGHT, loots, game)),
      accountId: hero.accountId,
      characterId: hero.characterId,
    };

    logLootCreateDebug("request-prepared", {
      ...debugContext,
      payload,
    });

    this.submit(payload, debugContext, "loot", acceptance.remember);
  }

  handleDialogLoot(event: GameEvent, ingress?: RuntimeIngressSnapshot): void {
    if (!event.item || event.loot?.source !== "dialog") return;

    const debugContext = createLootDebugContext("dialog");
    const dialogStore = useDialogStore.getState();
    const game = ingress?.game ?? useGameStore.getState().game;
    const eventNpcDelIds = (event.npcs_del ?? []).map((npc) => npc.id);
    logLootCreateDebug("event-detected", {
      ...debugContext,
      dialogNpcContext: dialogStore.npcContext,
      event,
      eventNpcDelIds,
    });

    const loots = getLoot(event.item, event.loot);

    if (!dialogStore.npcContext)
      return logSkippedLoot(debugContext, loots, "missing-dialog-npc-context", {
        eventNpcDelIds,
      });

    const lootStore = useLootStore.getState();
    lootStore.setLastLootId(null);

    const { npcContext } = dialogStore;

    const npc =
      npcContext.npc ??
      ingress?.npcsById[npcContext.npcId] ??
      useNpcsStore.getState().getMapNpc(npcContext.npcId);

    const resolutionSource: DialogNpcContextSource = npcContext.npc
      ? npcContext.source
      : "fallback-lookup";

    if (!npc)
      return logSkippedLoot(
        debugContext,
        loots,
        "missing-dialog-npc-snapshot",
        {
          eventNpcDelIds,
          npcId: npcContext.npcId,
          resolutionSource,
        },
      );

    if (!game)
      return logSkippedLoot(
        debugContext,
        loots,
        "missing-runtime-game-snapshot",
      );

    this.createLootFromDialog(loots, {
      debugContext,
      eventNpcDelIds,
      game,
      npcData: npc,
      resolutionSource,
    });
  }

  private submit(
    payload: Parameters<typeof createLoot>[0],
    debugContext: LootCreateDebugContext,
    label: "loot" | "dialog loot",
    remember: (() => void) | undefined,
  ): void {
    const submission = createLoot(payload, debugContext)
      .then((response) => {
        useLootStore.getState().settleLootSubmission(submission, response.id);
        reportSubmissionOutcome("loot", "logged");
        logLootCreateDebug("completed", {
          ...debugContext,
          lastLootId: response.id,
          response,
        });

        return response.id;
      })
      .catch((error) => {
        useLootStore.getState().settleLootSubmission(submission, null);

        const refusedBySettings =
          getApiErrorStringField(error, "code") ===
          NO_LOOTLOG_ACCEPTS_LOOT_CODE;

        if (refusedBySettings) remember?.();
        else reportSubmissionOutcome("loot", "failed");

        logLootCreateDebug("failed", {
          ...debugContext,
          error,
        });
        console.warn(`[LootEventProcessor] Failed to create ${label}:`, error);

        return null;
      });

    useLootStore.getState().trackLootSubmission(submission);
  }

  private resolveAcceptance(
    npcs: readonly Npc[],
    loots: Loots,
    game: RuntimeGameSnapshot,
    debugContext: LootCreateDebugContext,
  ): { rejected: true } | { rejected: false; remember?: () => void } {
    const skip = (reason: string) => {
      logSkippedLoot(debugContext, loots, reason);

      return { rejected: true } as const;
    };

    if (!npcs.some((npc) => npc.wt >= MIN_LOOT_NPC_WT)) {
      return skip("npc-wt-too-low");
    }

    const catchingGuildIds = getFreshCharacterCatchingGuildIds(
      game.hero.accountId,
      game.hero.characterId,
    );

    if (catchingGuildIds === undefined) return { rejected: false };

    if (resolveLootAcceptance({ catchingGuildIds }).accepted.length === 0) {
      return skip("no-catching-organization");
    }

    const guildIds = catchingGuildIds.toSorted();

    const result = checkLootRejection(guildIds, () => {
      const npcTypes = new Set(npcs.map((npc) => getNpcType(npc)));

      return {
        accountId: game.hero.accountId,
        characterId: game.hero.characterId,
        npcTypes: [...npcTypes].toSorted(),
        rarities: loots.map((item) => itemStatValue(item.stat, "rarity") ?? ""),
      };
    });

    return result.rejected
      ? skip("recently-rejected-by-lootlog-settings")
      : result;
  }

  private captureMapPlayers(
    source: string,
    loots: Loots,
    game: RuntimeGameSnapshot,
  ) {
    if (
      !capturesMapPlayers({
        source,
        rarities: loots.map((item) =>
          itemStatValue(item.stat ?? "", "rarity")?.toUpperCase(),
        ),
      })
    )
      return {};

    const others = useOthersStore.getState();
    const currentGame = useGameStore.getState();

    if (
      others.status !== "ready" ||
      currentGame.status !== "ready" ||
      currentGame.game !== game ||
      others.mapEpoch !== currentGame.mapEpoch
    )
      return {};

    const mapPlayersSnapshot: CreateLootDtoMapPlayersSnapshotItem[] = [];
    const seen = new Set<number>();

    for (const character of [game.hero, ...Object.values(others.othersById)]) {
      const accountId = Number(character.accountId);
      const characterId = Number(character.characterId);

      if (
        !Number.isSafeInteger(accountId) ||
        accountId <= 0 ||
        !Number.isSafeInteger(characterId) ||
        characterId <= 0 ||
        !character.name.trim()
      )
        return {};

      if (seen.has(characterId)) continue;
      seen.add(characterId);
      mapPlayersSnapshot.push({
        accountId,
        characterId,
        name: character.name,
        prof: getProfByShortname(character.profession) ?? null,
        icon: character.icon || null,
        lvl: character.level > 0 ? character.level : null,
      });
    }

    return { mapPlayersSnapshot };
  }

  private createLootFromDialog(
    loots: Loots,
    {
      debugContext,
      eventNpcDelIds,
      game,
      npcData,
      resolutionSource,
    }: {
      debugContext: LootCreateDebugContext;
      eventNpcDelIds: number[];
      game: RuntimeGameSnapshot;
      npcData: RuntimeNpc;
      resolutionSource: DialogNpcContextSource;
    },
  ): void {
    if (!loots.length)
      return logSkippedLoot(debugContext, loots, "empty-parsed-loots", {
        eventNpcDelIds,
        npcId: npcData.id,
        resolutionSource,
      });

    const mapName = game.map.name;

    const npcs: Npc[] = [
      {
        icon: npcData.icon,
        id: npcData.templateId ?? npcData.id,
        runtimeId: npcData.id,
        templateId: npcData.templateId,
        name: npcData.name,
        prof: npcData.profession,
        hpp: 0,
        type: npcData.type,
        isHeroFromEvent: npcData.isHeroFromEvent,
        wt: npcData.weight,
        lvl: resolveDialogLootNpcLevel({
          npcName: npcData.name,
          npcLevel: npcData.level,
        }),
        location: mapName,
        mapId: game.map.id,
        x: npcData.x,
        y: npcData.y,
      },
    ];

    const acceptance = this.resolveAcceptance(npcs, loots, game, debugContext);

    if (acceptance.rejected) {
      useDialogStore.getState().clearNpcContext();

      return;
    }

    const { hero, gameVersion } = game;

    if (gameVersion === null) {
      useDialogStore.getState().clearNpcContext();

      return logSkippedLoot(debugContext, loots, "unknown-game-version", {
        npcId: npcData.id,
        resolutionSource,
      });
    }

    const players: PartyMember[] = [
      {
        id: Number(hero.characterId),
        name: hero.name,
        icon: hero.icon,
        prof: hero.profession,
        hpp: Math.floor((hero.currentHp / hero.maxHp) * 100),
        lvl: hero.level,
        accountId: Number(hero.accountId),
      },
    ];

    const payload = {
      world: game.world,
      gameVersion,
      source: CreateLootDtoSource.DIALOG,
      location: mapName,
      loots,
      npcs,
      players,
      accountId: hero.accountId,
      characterId: hero.characterId,
    };

    logLootCreateDebug("request-prepared", {
      ...debugContext,
      eventNpcDelIds,
      payload,
      resolutionSource,
    });

    useDialogStore.getState().clearNpcContext();
    this.submit(payload, debugContext, "dialog loot", acceptance.remember);
  }
}

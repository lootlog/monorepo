import { createSHA256Hash } from "@/helpers/create-sha-256-hash";
import { normalizeNpcIcon } from "@lootlog/domain/npc-icon";
import { mapBattleEventsToPayload } from "@/helpers/mappers/battlelog.mappers";
import { getNpcType, MIN_LOOT_NPC_WT } from "@lootlog/domain/npc-type";
import { NpcType } from "@/api/npcs.api";
import {
  type BattleData,
  getBattleEnding,
  restartsCapturedBattle,
  isWarriorDead,
  mergeBattleWarriorPatches,
} from "@/hooks/game-events/helpers/battle.helpers";
import { useGameStore } from "@/store/game.store";
import type {
  RuntimeGameSnapshot,
  RuntimeIngressSnapshot,
} from "@/lib/margonem-runtime/runtime.types";
import { useBattlePanelStore } from "@/store/battle-panel.store";
import {
  useBattleStore,
  type BattleWarriorsWithAccountId,
} from "@/store/game-store/battle.store";
import type { GameEvent } from "@lootlog/margonem/game-events";
import { reportSubmissionOutcome } from "@/store/game-store/submission-feedback.store";
import { createKill, recordWeaponKills } from "@/api/battle.api";
import { findFinishingBlows } from "@lootlog/battle-processor/finishing-blows";
import { getHeroMainWeaponItemId } from "@/lib/margonem-runtime/adapters/item-tip-runtime-adapter";
import { setWeaponKills } from "@/lib/margonem-tooltips/weapon-kills";
import {
  dismissBattleSummary,
  type SummaryContext,
} from "@/store/battle-summary.store";
import { logSkippedAction } from "@/lib/logs/log-actions";
import { claimBattleSubmission } from "./battle-submission-ledger";
import { submitBattle, type BattleIntent } from "./submit-battle";

const TRACKABLE_NPC_TYPES: ReadonlySet<NpcType> = new Set([
  NpcType.ELITE,
  NpcType.ELITE2,
  NpcType.ELITE3,
  NpcType.HERO,
  NpcType.EVENT_HERO,
  NpcType.COLOSSUS,
  NpcType.TITAN,
]);

type BattleStoreState = ReturnType<typeof useBattleStore.getState>;

type BattleCapture = ReturnType<BattleStoreState["getCaptureSnapshot"]>;

type KillIntent = Parameters<typeof createKill>[0];

type BattleEvents = BattleIntent["events"];

type WeaponKillsIntent = Parameters<typeof recordWeaponKills>[0];

type DeadNpc = {
  id: number;
  name: string;
  lvl: number;
  prof: string;
  icon: string;
  wt: number;
  type: number;
  isHeroFromEvent?: boolean;
};

const toBattleNpc = (
  key: string,
  warrior: BattleWarriorsWithAccountId[string],
): DeadNpc => ({
  id: Number.parseInt(key, 10),
  name: warrior.name,
  lvl: warrior.lvl,
  prof: warrior.prof || "",
  icon: warrior.mapNpc?.icon ?? normalizeNpcIcon(warrior.icon),
  wt: warrior.wt,
  type: warrior.type,
  isHeroFromEvent: warrior.mapNpc?.isHeroFromEvent,
});

const getTrackableNpcType = (npc: DeadNpc): NpcType | null => {
  const npcType = getNpcType(NpcType, npc);

  return TRACKABLE_NPC_TYPES.has(npcType) ? npcType : null;
};

const getNpcBattleSummary = (warriors: BattleWarriorsWithAccountId) => {
  let hasNpcInBattle = false;
  let hasLivingNpc = false;
  let topNpc: DeadNpc | null = null;

  for (const [key, warrior] of Object.entries(warriors)) {
    if (!key.startsWith("-")) {
      continue;
    }

    hasNpcInBattle = true;

    if (!isWarriorDead(warrior)) {
      hasLivingNpc = true;
      continue;
    }

    const deadNpc = toBattleNpc(key, warrior);

    if (!topNpc || deadNpc.wt > topNpc.wt) {
      topNpc = deadNpc;
    }
  }

  return {
    hasLivingNpc,
    hasNpcInBattle,
    topNpc,
  };
};

const getTrackableNpcs = (
  warriors: BattleWarriorsWithAccountId,
  keys: Iterable<string> = Object.keys(warriors),
) =>
  Array.from(keys).flatMap((key) => {
    const warrior = warriors[key];

    if (!key.startsWith("-") || !warrior) return [];

    const npc = toBattleNpc(key, warrior);
    const npcType = getTrackableNpcType(npc);

    if (npcType === null) return [];

    return [
      {
        id: npc.id,
        name: npc.name,
        lvl: npc.lvl,
        type: npcType,
        dead: isWarriorDead(warrior),
      },
    ];
  });

type BattleConclusion = "ended" | "left" | "interrupted";

const MATCHMAKING_BATTLE_STATE = 5;

export const MATCH_SUMMARY_WAIT_MS = 60_000;

type PendingMatchmakingBattle = {
  summary: SummaryContext;
  events: BattleCapture["events"];
  game: RuntimeGameSnapshot;
  turns: string[];
  timeout: ReturnType<typeof setTimeout>;
};

const withMatchSummary = (
  events: BattleCapture["events"],
  matchSummary: GameEvent["match_summary"],
): BattleCapture["events"] => {
  const last = events.at(-1);

  return last
    ? [...events.slice(0, -1), { ...last, match_summary: matchSummary }]
    : events;
};

type KillSkipReason =
  | "battle-start-not-seen"
  | "left-battle"
  | "missing-game"
  | "npc-alive";

const getKillSkipReason = (
  ending: BattleConclusion,
  game: RuntimeGameSnapshot | null,
): KillSkipReason => {
  if (!game) return "missing-game";

  return ending === "left" ? "left-battle" : "npc-alive";
};

export class BattleEventProcessor {
  private sequence = 0;
  private observedTeams = new Set<number>();
  private hasMultipleTeams = false;
  private hasNpcWarrior = false;
  private hasWarnedCaptureOverflow = false;
  private readonly lastEndedBattleNpcKeys = new Set<string>();
  private matchmakingState: number | undefined;
  private inMatchmakingBattle = false;
  private pendingMatchmakingBattle: PendingMatchmakingBattle | null = null;

  handle(
    event: GameEvent,
    ingress?: RuntimeIngressSnapshot,
    observedAt?: number,
  ): Promise<void> | void {
    this.observeMatchmaking(event);

    if (!event.f) return;

    const battlePanelStore = useBattlePanelStore.getState();
    const battleStore = useBattleStore.getState();
    const startsBattle = event.f.init === "1";
    const game = ingress?.game ?? useGameStore.getState().game;

    const interrupted = startsBattle
      ? this.concludeInterruptedBattle(event.f, battleStore, {
          collectsBattles: battlePanelStore.isBattleCollectionEnabled,
          game,
        })
      : undefined;

    this.beginBattleIfNeeded(startsBattle, battleStore);

    const battleWarriors = this.resolveBattleWarriors({
      battleData: event.f,
      continuesBattle: !startsBattle && battleStore.battleState === "in-battle",
      currentWarriors: battleStore.battleWarriors,
      ingress,
      startsBattle,
    });

    const battleState = startsBattle ? "in-battle" : battleStore.battleState;

    const ending =
      battleState === "in-battle"
        ? getBattleEnding(event.f, startsBattle)
        : null;

    if (battleState === "in-battle" && !this.hasNpcWarrior) {
      battleStore.addEvent(event);
    }

    if (battleState !== "in-battle") {
      this.logUnseenBattleStart(event.f, battleWarriors, ingress);
    }

    if (!ending) {
      battleStore.applyBatch({
        battleState: startsBattle ? "in-battle" : undefined,
        battleWarriors: startsBattle || event.f.w ? battleWarriors : undefined,
        unclaimedLootBattleEndedAt: startsBattle ? null : undefined,
      });

      return interrupted;
    }

    const capture = this.captureEndedBattle(battleWarriors, battleStore);
    const hasMultipleTeams = this.hasMultipleTeams;

    battleStore.clearEvents();
    battleStore.applyBatch({
      battleState: "idle",
      battleWarriors,
      unclaimedLootBattleEndedAt:
        ending === "ended" ? (observedAt ?? Date.now()) : null,
    });

    if (!capture) return interrupted;

    const conclusion = this.concludeBattle({
      battleWarriors,
      capture,
      collectsBattles: battlePanelStore.isBattleCollectionEnabled,
      conclusion: ending,
      game,
      hasMultipleTeams,
      awaitsMatchSummary: this.awaitsMatchSummary(ending, capture),
    });

    return interrupted
      ? Promise.all([interrupted, conclusion]).then(() => undefined)
      : conclusion;
  }

  private awaitsMatchSummary(ending: BattleConclusion, capture: BattleCapture) {
    return (
      ending === "ended" &&
      this.inMatchmakingBattle &&
      !capture.events.some((captured) => captured.match_summary)
    );
  }

  private captureEndedBattle(
    battleWarriors: BattleWarriorsWithAccountId,
    battleStore: BattleStoreState,
  ) {
    this.lastEndedBattleNpcKeys.clear();
    let hasTrackableWeight = false;

    for (const key of Object.keys(battleWarriors)) {
      if (!key.startsWith("-")) continue;
      this.lastEndedBattleNpcKeys.add(key);
      const warrior = battleWarriors[key];

      if (warrior && warrior.wt > MIN_LOOT_NPC_WT - 1)
        hasTrackableWeight = true;
    }

    const commonFight =
      this.lastEndedBattleNpcKeys.size > 0 && !hasTrackableWeight;

    return commonFight ? null : battleStore.getCaptureSnapshot();
  }

  private concludeInterruptedBattle(
    battleData: BattleData,
    battleStore: BattleStoreState,
    context: { collectsBattles: boolean; game: RuntimeGameSnapshot | null },
  ): Promise<void> | undefined {
    if (battleStore.battleState !== "in-battle") return undefined;

    const capture = battleStore.getCaptureSnapshot();

    if (
      restartsCapturedBattle(
        battleData,
        capture.turns,
        battleStore.battleWarriors,
      )
    ) {
      return undefined;
    }

    return this.concludeBattle({
      ...context,
      battleWarriors: battleStore.battleWarriors,
      capture,
      conclusion: "interrupted",
      hasMultipleTeams: this.hasMultipleTeams,
    });
  }

  private async concludeBattle(params: {
    battleWarriors: BattleWarriorsWithAccountId;
    capture: BattleCapture;
    collectsBattles: boolean;
    conclusion: BattleConclusion;
    game: RuntimeGameSnapshot | null;
    hasMultipleTeams: boolean;
    awaitsMatchSummary?: boolean;
  }): Promise<void> {
    const { battleWarriors, capture, conclusion, game } = params;

    const { hasLivingNpc, hasNpcInBattle, topNpc } =
      getNpcBattleSummary(battleWarriors);

    const pvpEvents = this.getPvpBattleEvents({
      capture,
      hasNpcInBattle,
      hasMultipleTeams: params.hasMultipleTeams,
    });

    const weaponKillsIntent = this.resolveWeaponKillsIntent(pvpEvents, game);

    const isKill =
      conclusion === "ended" || (conclusion === "interrupted" && !hasLivingNpc);

    const killIntent = this.resolveKillIntent(
      isKill ? topNpc : null,
      game,
      battleWarriors,
    );

    if (!killIntent) {
      this.logSkippedKill(
        getKillSkipReason(conclusion, game),
        getTrackableNpcs(battleWarriors),
        game,
      );
    }

    const ids =
      pvpEvents && params.collectsBattles
        ? Object.values(battleWarriors).map((warrior) => warrior.originalId)
        : [];

    const summary: SummaryContext = {
      sequence: this.sequence,
      abyss:
        this.inMatchmakingBattle ||
        Boolean(pvpEvents?.some((event) => event.match_summary)),
      opponentId:
        game && ids.length === 2 && ids.includes(Number(game.hero.characterId))
          ? (ids.find((id) => id !== Number(game.hero.characterId)) ?? null)
          : null,
    };

    if (
      params.awaitsMatchSummary &&
      params.collectsBattles &&
      pvpEvents &&
      game
    ) {
      this.submitIntents(killIntent, null, weaponKillsIntent);
      this.deferUntilMatchSummary({
        summary,
        events: capture.events,
        game,
        turns: capture.turns,
      });

      return;
    }

    const battleIntent = await this.resolveBattleIntent({
      summary,
      events: params.collectsBattles ? pvpEvents : null,
      turns: capture.turns,
      game,
    });

    this.submitIntents(
      killIntent,
      battleIntent && claimBattleSubmission(battleIntent.submissionId)
        ? battleIntent
        : null,
      weaponKillsIntent,
    );
  }

  private beginBattleIfNeeded(
    startsBattle: boolean,
    battleStore: BattleStoreState,
  ): void {
    if (!startsBattle) return;
    this.sequence++;
    dismissBattleSummary();

    if (this.pendingMatchmakingBattle)
      void this.flushPendingMatchmakingBattle(undefined);
    this.inMatchmakingBattle =
      this.matchmakingState === MATCHMAKING_BATTLE_STATE;
    battleStore.clearEvents();
    this.observedTeams.clear();
    this.hasMultipleTeams = false;
    this.hasNpcWarrior = false;
    this.hasWarnedCaptureOverflow = false;
  }

  private observeMatchmaking(event: GameEvent): void {
    if (event.matchmaking_state !== undefined) {
      this.matchmakingState = event.matchmaking_state;

      if (
        event.matchmaking_state === MATCHMAKING_BATTLE_STATE &&
        useBattleStore.getState().battleState === "in-battle"
      ) {
        this.inMatchmakingBattle = true;
      }
    }

    if (event.match_summary) {
      this.matchmakingState = undefined;
      void this.flushPendingMatchmakingBattle(event.match_summary);
    }
  }

  private deferUntilMatchSummary(
    battle: Omit<PendingMatchmakingBattle, "timeout">,
  ): void {
    void this.flushPendingMatchmakingBattle(undefined);
    this.pendingMatchmakingBattle = {
      ...battle,
      timeout: setTimeout(() => {
        void this.flushPendingMatchmakingBattle(undefined);
      }, MATCH_SUMMARY_WAIT_MS),
    };
  }

  private async flushPendingMatchmakingBattle(
    matchSummary: GameEvent["match_summary"],
  ): Promise<void> {
    const pending = this.pendingMatchmakingBattle;

    if (!pending) return;

    this.pendingMatchmakingBattle = null;
    clearTimeout(pending.timeout);

    const battleIntent = await this.resolveBattleIntent({
      summary: pending.summary,
      events: mapBattleEventsToPayload(
        matchSummary
          ? withMatchSummary(pending.events, matchSummary)
          : pending.events,
      ),
      turns: pending.turns,
      game: pending.game,
    });

    if (battleIntent && claimBattleSubmission(battleIntent.submissionId)) {
      this.submitIntents(null, battleIntent, null);
    }
  }

  private resolveBattleWarriors(params: {
    battleData: BattleData;
    continuesBattle: boolean;
    currentWarriors: BattleWarriorsWithAccountId;
    ingress?: RuntimeIngressSnapshot;
    startsBattle: boolean;
  }): BattleWarriorsWithAccountId {
    let warriors = params.startsBattle ? {} : params.currentWarriors;

    if (!params.battleData.w) return warriors;

    warriors = mergeBattleWarriorPatches(
      params.battleData.w,
      warriors,
      params.ingress,
      params.continuesBattle,
    );
    this.observeNpcWarriors(params.battleData.w);

    if (!this.hasNpcWarrior) this.observeBattleTeams(params.battleData.w);

    return warriors;
  }

  private observeNpcWarriors(warriors: NonNullable<BattleData["w"]>): void {
    if (this.hasNpcWarrior) return;

    for (const key in warriors) {
      if (!key.startsWith("-")) continue;
      this.hasNpcWarrior = true;
      useBattleStore.getState().clearEvents();

      return;
    }
  }

  private observeBattleTeams(warriors: NonNullable<BattleData["w"]>): void {
    if (this.hasMultipleTeams) return;

    for (const warrior of Object.values(warriors)) {
      if (warrior.team === undefined) continue;
      this.observedTeams.add(warrior.team);

      if (this.observedTeams.size > 1) {
        this.hasMultipleTeams = true;

        return;
      }
    }
  }

  private logUnseenBattleStart(
    battleData: BattleData,
    battleWarriors: BattleWarriorsWithAccountId,
    ingress?: RuntimeIngressSnapshot,
  ): void {
    if (battleData.endBattle !== 1 || !battleData.w) return;

    const unseenKeys = Object.keys(battleData.w).filter(
      (key) => !this.lastEndedBattleNpcKeys.has(key),
    );

    this.logSkippedKill(
      "battle-start-not-seen",
      getTrackableNpcs(battleWarriors, unseenKeys),
      ingress?.game ?? useGameStore.getState().game,
    );
  }

  private logSkippedKill(
    reason: KillSkipReason,
    npcs: ReturnType<typeof getTrackableNpcs>,
    game: RuntimeGameSnapshot | null,
  ): void {
    if (npcs.length === 0) return;

    logSkippedAction({
      actionType: "create_kill",
      payload: {
        world: game?.world,
        characterId: game?.hero.characterId,
        npcs,
      },
      reason,
    });
  }

  private resolveKillIntent(
    topNpc: DeadNpc | null,
    game: RuntimeGameSnapshot | null,
    battleWarriors: BattleWarriorsWithAccountId,
  ): KillIntent | null {
    if (!topNpc || !game) return null;

    if (getTrackableNpcType(topNpc) === null) return null;

    const { type: _, ...npcWithoutType } = topNpc;

    return {
      world: game.world,
      npc: npcWithoutType,
      characterId: game.hero.characterId,
      accountId: game.hero.accountId,
      party: Object.entries(battleWarriors).flatMap(([key, warrior]) =>
        key.startsWith("-")
          ? []
          : [
              {
                prof: warrior.prof,
                lvl: warrior.lvl,
                alive: !isWarriorDead(warrior),
              },
            ],
      ),
      character: {
        name: game.hero.name,
        lvl: game.hero.level,
        prof: game.hero.profession,
        icon: game.hero.icon,
      },
    };
  }

  private getPvpBattleEvents(params: {
    capture: BattleCapture;
    hasNpcInBattle: boolean;
    hasMultipleTeams: boolean;
  }): BattleEvents | null {
    if (params.hasNpcInBattle || !params.hasMultipleTeams) return null;

    if (params.capture.overflowed) {
      this.warnCaptureOverflow();

      return null;
    }

    return mapBattleEventsToPayload(params.capture.events);
  }

  private async resolveBattleIntent(params: {
    summary: SummaryContext;
    events: BattleEvents | null;
    turns: string[];
    game: RuntimeGameSnapshot | null;
  }): Promise<BattleIntent | null> {
    const { events, game } = params;

    if (!events || !game) return null;

    const { accountId, characterId } = game.hero;
    const { world } = game;

    const submissionId = await createSHA256Hash(
      JSON.stringify({
        accountId,
        characterId,
        moves: params.turns,
        world,
      }),
    );

    return {
      accountId,
      characterId,
      submissionId,
      events,
      world,
      summary: params.summary,
    };
  }

  private resolveWeaponKillsIntent(
    events: BattleEvents | null,
    game: RuntimeGameSnapshot | null,
  ): WeaponKillsIntent | null {
    if (!events || !game) return null;

    const { accountId, characterId } = game.hero;

    const hasFinishingBlow = findFinishingBlows(events).some(
      (blow) => blow.killerId === characterId,
    );

    if (!hasFinishingBlow) return null;

    const weaponItemId = getHeroMainWeaponItemId();

    if (!weaponItemId) return null;

    return {
      accountId,
      characterId,
      world: game.world,
      weaponItemId,
      events,
    };
  }

  private warnCaptureOverflow(): void {
    if (this.hasWarnedCaptureOverflow) return;
    this.hasWarnedCaptureOverflow = true;
    console.warn(
      "[BattleEventProcessor] Battle capture exceeded its safety budget; skipping the partial payload.",
    );
  }

  private submitIntents(
    killIntent: KillIntent | null,
    battleIntent: BattleIntent | null,
    weaponKillsIntent: WeaponKillsIntent | null,
  ): void {
    if (weaponKillsIntent) {
      recordWeaponKills(weaponKillsIntent)
        .then(({ itemId, kills }) => setWeaponKills(itemId, kills))
        .catch((error) => {
          console.warn(
            "[BattleEventProcessor] Failed to record weapon kills:",
            error,
          );
        });
    }

    if (killIntent) {
      createKill(killIntent)
        .then(() => reportSubmissionOutcome("kill", "logged"))
        .catch((error) => {
          reportSubmissionOutcome("kill", "failed");
          console.warn("[BattleEventProcessor] Failed to create kill:", error);
        });
    }

    if (battleIntent) {
      submitBattle(
        battleIntent,
        () => battleIntent.summary.sequence === this.sequence,
      );
    }
  }
}

import { normalizeNpcIcon } from "@lootlog/domain/npc-icon";
import { isHeroTrackerName } from "@lootlog/domain/npc-type";
import { getEntranceClosesAt } from "@/utils/game/hero-tracker-entrance";
import { createsOther, deletesOther } from "./runtime-event-parser";
import { useGameStore } from "@/store/game.store";
import { useNpcsStore } from "@/store/npcs.store";
import { useOthersStore } from "@/store/others.store";
import { usePartyStore } from "@/store/party.store";
import type {
  GameEvent,
  OtherCreate,
  OtherEntry,
} from "@lootlog/margonem/game-events";
import {
  createRuntimeAdapter,
  isMargonemRuntimeReady,
  readInitialState,
  normalizeNpcTemplateId,
  type MargonemRuntimeAdapter,
} from "./runtime-adapter";
import { runtimeOtherHandles } from "./runtime-other-handles";
import { applyCharacterBuild } from "./character-build-projection";
import { applySocialLists, observeOthers } from "./social-relations-projection";
import type {
  RuntimeEventEnvelope,
  RuntimeGameSnapshot,
  RuntimeIngressSnapshot,
  RuntimeNpc,
  RuntimeOther,
  RuntimePartyMember,
} from "./runtime.types";

type AppliedNpcEntry = NonNullable<GameEvent["npcs"]>[number];

type NpcTemplate = Readonly<
  NonNullable<GameEvent["npc_tpls"]>[number] & { tracker: boolean }
>;

function resolvePacketNpcFields(
  entry: AppliedNpcEntry,
  template: NpcTemplate | undefined,
) {
  const name = entry.nick ?? template?.nick;

  const tracker =
    entry.nick === undefined
      ? template?.tracker
      : isHeroTrackerName(entry.nick);

  return {
    name,
    tracker,
    profession: entry.prof ?? template?.prof ?? (tracker ? "" : undefined),
    type: entry.type ?? template?.type ?? (tracker ? 0 : undefined),
    weight:
      entry.wt ??
      entry.warrior_type ??
      template?.warrior_type ??
      (tracker ? 0 : undefined),
  };
}

function trackerEntrance(entry: AppliedNpcEntry) {
  return getEntranceClosesAt(
    entry.killSeconds,
    useNpcsStore.getState().getNpc(entry.id)?.entranceClosesAt,
  );
}

function changesOtherProjection(others: NonNullable<GameEvent["other"]>) {
  for (const id of Object.keys(others)) {
    const entry = others[id];

    if (entry && ("relation" in entry || "action" in entry || "del" in entry))
      return true;
  }

  return false;
}

function needsGameSnapshot(envelope: RuntimeEventEnvelope) {
  return envelope.facts.some(
    (fact) =>
      fact.kind === "loot" ||
      fact.kind === "npc-delete" ||
      (fact.kind === "battle" && fact.event.f?.endBattle === 1),
  );
}

type Dependencies = {
  adapter: MargonemRuntimeAdapter;
};

const EMPTY_NPCS: Readonly<Record<number, RuntimeNpc>> = Object.freeze({});

const EMPTY_OTHERS: Readonly<Record<string, RuntimeOther>> = Object.freeze({});

function captureNpcs(event: GameEvent) {
  if (!event.npcs_del?.length && !event.d) return EMPTY_NPCS;
  const { npcsById } = useNpcsStore.getState();

  if (!event.npcs?.length && !event.town && event.t !== "reload")
    return npcsById;
  const captured: Record<number, RuntimeNpc> = {};

  for (const { id } of event.npcs_del ?? []) {
    const npc = npcsById[id];

    if (npc) captured[id] = npc;
  }

  const dialogNpcId = Number(event.d?.[2]);

  if (Number.isSafeInteger(dialogNpcId) && dialogNpcId > 0) {
    const npc = npcsById[dialogNpcId];

    if (npc) captured[dialogNpcId] = npc;
  }

  return Object.freeze(captured);
}

function patchHero(
  hero: RuntimeGameSnapshot["hero"],
  patch: GameEvent["h"],
): RuntimeGameSnapshot["hero"] {
  if (!patch) return hero;
  const stats = patch.warrior_stats;

  return {
    accountId: String(patch.account ?? hero.accountId),
    characterId: String(patch.id ?? hero.characterId),
    clan: "clan" in patch ? (patch.clan ?? undefined) : hero.clan,
    icon: patch.img ?? hero.icon,
    level: patch.lvl ?? hero.level,
    dropDestroyLevel: hero.dropDestroyLevel,
    name: patch.nick ?? hero.name,
    profession: patch.prof ?? hero.profession,
    currentHp: stats?.hp ?? patch.hp ?? hero.currentHp,
    maxHp: stats?.maxhp ?? patch.maxhp ?? hero.maxHp,
    stasis: patch.stasis === undefined ? hero.stasis : patch.stasis === 1,
    x: patch.x ?? hero.x,
    y: patch.y ?? hero.y,
  };
}

function patchGame(
  current: RuntimeGameSnapshot,
  event: GameEvent,
  map: RuntimeGameSnapshot["map"],
): RuntimeGameSnapshot {
  return {
    hero: patchHero(current.hero, event.h),
    gameVersion: current.gameVersion,
    interface: current.interface,
    map,
    world: current.world,
  };
}

function normalizeOtherFromEvent(
  characterId: string,
  entry: OtherCreate,
): RuntimeOther {
  return Object.freeze({
    accountId: String(entry.account),
    characterId,
    icon: entry.icon,
    level: entry.lvl,
    name: entry.nick,
    profession: entry.prof,
  });
}

function normalizeParty(
  event: NonNullable<GameEvent["party"]>,
  previous: readonly RuntimePartyMember[],
) {
  const knownProfessions = new Map(
    previous.map((member) => [member.characterId, member.profession]),
  );

  return Object.freeze(
    Object.entries(event.members ?? {}).map<RuntimePartyMember>(
      ([characterId, member]) =>
        Object.freeze({
          accountId: String(member.account),
          characterId,
          currentHp: member.hp_cur ?? 0,
          icon: member.icon,
          isLeader: Boolean(member.commander),
          maxHp: member.hp_max ?? 0,
          name: member.nick,
          profession:
            member.prof || (knownProfessions.get(characterId) ?? null),
        }),
    ),
  );
}

function resolveNpcLevel(
  entry: AppliedNpcEntry,
  template: NpcTemplate | undefined,
  heroLevel: number | undefined,
): number | undefined {
  const explicitLevel = entry.lvl ?? entry.level;

  if (explicitLevel !== undefined) return explicitLevel;

  if (template?.elasticLevelFactor === 0) return heroLevel;

  return template?.level;
}

type MapFields = Partial<Omit<RuntimeGameSnapshot["map"], "id">>;

function mergeMapFields(first: MapFields, second: MapFields): MapFields {
  return {
    name: first.name?.trim() || second.name?.trim() || undefined,
    visibility: first.visibility ?? second.visibility,
    pvp: first.pvp ?? second.pvp,
  };
}

export class RuntimeStateProjection {
  private startupState?: ReturnType<typeof readInitialState>;
  private nativeAdapter?: MargonemRuntimeAdapter;
  private readonly icons = new Map<number, string>();
  private readonly npcTemplates = new Map<number, NpcTemplate>();

  constructor(private readonly dependencies?: Partial<Dependencies>) {}

  private get adapter() {
    return (
      this.dependencies?.adapter ??
      (this.nativeAdapter ??= createRuntimeAdapter())
    );
  }

  captureStartupState(initial?: ReturnType<typeof readInitialState>): boolean {
    if (this.startupState) return true;

    if (initial) {
      this.startupState = initial;

      return true;
    }

    if (!isMargonemRuntimeReady()) return false;

    try {
      this.startupState = readInitialState(this.adapter);

      return true;
    } catch {
      return false;
    }
  }

  discardStartupState(): void {
    this.startupState = undefined;
  }

  bootstrap(): boolean {
    try {
      const { snapshot, otherHandles } =
        this.startupState ?? readInitialState(this.adapter);

      useGameStore.getState().replaceGame(snapshot.game);
      useNpcsStore.getState().replaceNpcs(snapshot.npcs);
      runtimeOtherHandles.replace(otherHandles);
      useOthersStore.getState().replaceOthers(snapshot.others);
      usePartyStore.getState().replaceParty(snapshot.party);
      observeOthers(Object.entries(otherHandles));

      return true;
    } catch {
      this.clearStores();

      return false;
    }
  }

  captureIngress(envelope: RuntimeEventEnvelope): RuntimeEventEnvelope {
    this.startupState = undefined;
    const event = envelope.raw;

    const facts = this.recoverMapFacts(event, envelope.facts);

    const needsGame = needsGameSnapshot(envelope);

    if (!needsGame && !event.d && !event.f?.w && facts === envelope.facts)
      return envelope;

    const ingress: RuntimeIngressSnapshot = Object.freeze({
      game: needsGame ? useGameStore.getState().game : null,
      intent: envelope.ingress.intent,
      npcsById: captureNpcs(event),
      othersById: event.f?.w
        ? useOthersStore.getState().othersById
        : EMPTY_OTHERS,
    });

    return Object.freeze({ ...envelope, facts, ingress });
  }

  apply(envelope: RuntimeEventEnvelope): void {
    const event = envelope.raw;

    const currentGame = useGameStore.getState().game;

    const mapChanged =
      event.town?.id !== undefined && event.town.id !== currentGame?.map.id;

    const reloaded = event.t === "reload";

    if (mapChanged) {
      this.icons.clear();
      this.npcTemplates.clear();
    }

    this.cacheNpcMetadata(event);

    if (currentGame && (event.h || event.town)) {
      useGameStore
        .getState()
        .replaceGame(
          patchGame(
            currentGame,
            event,
            event.town
              ? this.resolveMap(currentGame.map, event.town)
              : currentGame.map,
          ),
          mapChanged,
        );
    }

    if (
      mapChanged ||
      reloaded ||
      (event.other && changesOtherProjection(event.other))
    ) {
      const entries = Object.entries(event.other ?? {});
      this.applyOthers(entries, mapChanged, reloaded);

      if (entries.length) observeOthers(entries);
    }

    if (event.npcs || event.npcs_del || mapChanged) {
      this.applyNpcs(event, mapChanged);
    }

    if (event.party) {
      const party = usePartyStore.getState();
      party.replaceParty(normalizeParty(event.party, party.members));
    }

    applySocialLists(event);
    applyCharacterBuild(event, envelope.observedAt);
  }

  cleanup(): void {
    this.nativeAdapter = undefined;
    this.icons.clear();
    this.npcTemplates.clear();
    this.clearStores();
  }

  private recoverMapFacts(
    event: GameEvent,
    facts: RuntimeEventEnvelope["facts"],
  ): RuntimeEventEnvelope["facts"] {
    const current = useGameStore.getState().game;

    if (!current) return facts;
    const nameMissing = !current.map.name?.trim();

    const pvpMissing =
      current.map.pvp === undefined && current.interface === "ni";

    if (!nameMissing && !pvpMissing) return facts;

    const map = this.resolveMap(current.map);
    useGameStore.getState().replaceGame({ ...current, map });

    if (!nameMissing || !map.name || event.town) return facts;

    return Object.freeze([
      Object.freeze({
        kind: "map" as const,
        event: Object.freeze({ town: map }),
      }),
      ...facts,
    ]);
  }

  private resolveMap(
    current: RuntimeGameSnapshot["map"],
    town: NonNullable<GameEvent["town"]> = {},
  ): RuntimeGameSnapshot["map"] {
    const id = town.id ?? current.id;
    const known = mergeMapFields(town, id === current.id ? current : {});

    const map =
      known.name && known.visibility !== undefined && known.pvp !== undefined
        ? known
        : mergeMapFields(known, this.readNativeMap(id) ?? {});

    return Object.freeze({
      id,
      name: map.name ?? "",
      visibility: map.visibility ?? 0,
      ...(map.pvp !== undefined && { pvp: map.pvp }),
    });
  }

  private readNativeMap(id: number): RuntimeGameSnapshot["map"] | undefined {
    try {
      const nativeMap = this.adapter.getGameSnapshot().map;

      return nativeMap.id === id ? nativeMap : undefined;
    } catch {
      return undefined;
    }
  }

  private cacheNpcMetadata(event: GameEvent): void {
    event.npc_tpls?.forEach((template) => {
      this.npcTemplates.set(
        template.id,
        Object.freeze({
          ...template,
          tracker: isHeroTrackerName(template.nick),
        }),
      );
    });

    event.icons?.forEach((icon) => {
      this.icons.set(icon.id, normalizeNpcIcon(icon.icon));
    });
  }

  private applyOthers(
    others: readonly [string, OtherEntry][],
    mapChanged: boolean,
    reloaded: boolean,
  ): void {
    const removeIds: string[] = [];
    const upserts: Record<string, RuntimeOther> = {};

    const handleUpserts: Record<
      string,
      NonNullable<ReturnType<MargonemRuntimeAdapter["getOtherHandle"]>>
    > = {};

    const pendingHandleIds: string[] = [];

    for (const [characterId, entry] of others) {
      if (deletesOther(entry)) {
        removeIds.push(characterId);
        continue;
      }

      if (!createsOther(entry)) continue;

      upserts[characterId] = normalizeOtherFromEvent(characterId, entry);

      try {
        const handle = this.adapter.getOtherHandle(characterId);

        if (handle) handleUpserts[characterId] = handle;
        else pendingHandleIds.push(characterId);
      } catch {}
    }

    const pending = {
      ids: pendingHandleIds,
      resolve: (id: string) => this.adapter.getOtherHandle(id),
    };

    if (mapChanged || reloaded) {
      runtimeOtherHandles.replace(Object.freeze(handleUpserts), pending);
      useOthersStore.getState().replaceOthers(upserts, mapChanged);

      return;
    }

    runtimeOtherHandles.applyBatch({
      removeIds,
      upserts: handleUpserts,
      pending,
    });
    useOthersStore.getState().applyBatch({ removeIds, upserts });
  }

  private applyNpcs(event: GameEvent, mapChanged: boolean): void {
    const removeIds = event.npcs_del?.map((npc) => npc.id);
    const upserts: RuntimeNpc[] = [];
    const heroLevel = useGameStore.getState().game?.hero.level;

    event.npcs?.forEach((rawNpc) => {
      const npc = this.composeNpc(rawNpc, heroLevel);

      if (npc) upserts.push(npc);
    });

    if (mapChanged) {
      if (!event.npcs) useNpcsStore.getState().clearNpcs(true);
      else useNpcsStore.getState().replaceNpcs(upserts, true);

      return;
    }

    useNpcsStore.getState().applyNpcBatch({ removeIds, upserts });
  }

  private composeNpc(
    entry: AppliedNpcEntry,
    heroLevel: number | undefined,
  ): RuntimeNpc | undefined {
    const templateId = normalizeNpcTemplateId(entry.tpl);

    const template =
      templateId === null ? undefined : this.npcTemplates.get(templateId);

    const icon = this.resolveNpcIcon(entry.icon);

    const { name, tracker, profession, type, weight } = resolvePacketNpcFields(
      entry,
      template,
    );

    const level = resolveNpcLevel(entry, template, heroLevel);
    const entranceClosesAt = tracker ? trackerEntrance(entry) : undefined;
    const { x, y } = entry;

    if (
      icon !== undefined &&
      name !== undefined &&
      profession !== undefined &&
      type !== undefined &&
      level !== undefined &&
      weight !== undefined &&
      x !== undefined &&
      y !== undefined
    ) {
      return Object.freeze({
        icon,
        id: entry.id,
        isHeroFromEvent: template?.isHeroFromEvent,
        ...(entranceClosesAt !== undefined && { entranceClosesAt }),
        level,
        name,
        profession,
        respawnRandomness: entry.resp_rand ?? template?.resp_rand,
        templateId,
        type,
        weight,
        x,
        y,
      });
    }

    return this.readNativeNpc(entry);
  }

  private readNativeNpc(entry: AppliedNpcEntry): RuntimeNpc | undefined {
    let native: RuntimeNpc | undefined;

    try {
      native = this.adapter.getNpc(entry.id);
    } catch {
      return undefined;
    }

    if (!native) return undefined;

    const nativeEntranceClosesAt = isHeroTrackerName(native.name)
      ? trackerEntrance(entry)
      : undefined;

    return nativeEntranceClosesAt === undefined
      ? native
      : Object.freeze({ ...native, entranceClosesAt: nativeEntranceClosesAt });
  }

  private resolveNpcIcon(icon: AppliedNpcEntry["icon"]): string | undefined {
    if (typeof icon === "string") return normalizeNpcIcon(icon);

    return this.icons.get(icon?.id ?? -1);
  }

  private clearStores(): void {
    useGameStore.getState().clearGame();
    useNpcsStore.getState().clearNpcs();
    usePartyStore.getState().clearParty();
    runtimeOtherHandles.clear();
    useOthersStore.getState().clearOthers();
  }
}

export const runtimeStateProjection = new RuntimeStateProjection();

import { getPlayerVsPlayerBattleResult } from "@lootlog/battle-ui/lib/battle-result";
import {
  getHeadToHead,
  getPlayerVsPlayerBattles,
  type GetHeadToHeadPeriod,
  type HeadToHeadPaginatedResponseDtoRecordsItem,
} from "@lootlog/client/battlelog";
import { useEffect } from "react";
import { create } from "zustand";
import { useSession } from "@/hooks/auth/use-session";
import { useBattlePanelStore } from "@/store/battle-panel.store";
import { useWindowsStore } from "@/store/windows.store";
import { useGameStore } from "@/store/game.store";

type Result = "WIN" | "LOSS" | "DRAW";

export type PvpRecord = {
  wins: number;
  losses: number;
  winRate: number;
  lastBattleDate: string;
  recent: readonly Result[];
  streak: number;
  stale: boolean;
};

type Scope = {
  world: string;
  characterId: string;
  period: GetHeadToHeadPeriod;
};

const RECORD_TTL = 15 * 60_000;

const MAX_PAGES = 5;

const RETRY_DELAY = 60_000;

const emptyRecords: ReadonlyMap<number, PvpRecord> = new Map();

export const usePvpRecordsStore = create<{
  records: ReadonlyMap<number, PvpRecord>;
}>(() => ({ records: emptyRecords }));

const getRecords = () => usePvpRecordsStore.getState().records;

function mergePage(
  records: Map<number, PvpRecord>,
  rows: HeadToHeadPaginatedResponseDtoRecordsItem[],
) {
  for (const { opponentId, wins, losses, winRate, lastBattleDate } of rows) {
    const id = Number(opponentId);

    if (!Number.isSafeInteger(id) || wins + losses === 0) continue;
    records.set(id, {
      wins,
      losses,
      winRate,
      lastBattleDate,
      recent: [],
      streak: 0,
      stale: false,
    });
  }
}

function publish(
  pageRecords: Map<number, PvpRecord>,
  full: boolean,
  updated: Set<number>,
) {
  const records = full ? new Map<number, PvpRecord>() : new Map(getRecords());

  for (const [id, row] of pageRecords) {
    const previous = getRecords().get(id);

    const unchanged =
      previous?.lastBattleDate === row.lastBattleDate &&
      previous.wins === row.wins &&
      previous.losses === row.losses;

    records.set(
      id,
      unchanged && !previous.stale && !updated.has(id) ? previous : row,
    );
  }

  usePvpRecordsStore.setState({ records });
}

function markStale(ids: Iterable<number>) {
  const current = getRecords();
  let records: Map<number, PvpRecord> | undefined;

  for (const id of ids) {
    const record = current.get(id);

    if (!record || record.stale) continue;
    records ??= new Map(current);
    records.set(id, { ...record, stale: true });
  }

  if (records) usePvpRecordsStore.setState({ records });
}

function connectRecords(scope: Scope) {
  const lifetime = new AbortController();
  const fetched = new WeakSet<PvpRecord>();
  const requested = new Set<number>();
  let expiry: ReturnType<typeof setTimeout> | undefined;
  let loading = false;
  let loaded = false;
  let failures = 0;
  let expiresAt = 0;

  async function details(id: number) {
    const record = getRecords().get(id);

    if (!record || record.stale || fetched.has(record)) return;
    fetched.add(record);

    try {
      const { battles } = await getPlayerVsPlayerBattles(
        { ...scope, opponentId: String(id), size: 5 },
        { signal: lifetime.signal },
      );

      if (lifetime.signal.aborted || getRecords().get(id) !== record) return;

      const recent: Result[] = [];

      for (const battle of battles) {
        const result = getPlayerVsPlayerBattleResult(battle);

        if (result !== "flee")
          recent.push(
            result === "won" ? "WIN" : result === "lost" ? "LOSS" : "DRAW",
          );
      }

      const first = recent[0];
      const sign = first === "WIN" ? 1 : first === "LOSS" ? -1 : 0;
      const changed = recent.findIndex((result) => result !== first);
      const streak = sign * (changed === -1 ? recent.length : changed);
      const records = new Map(getRecords());
      const next = { ...record, recent, streak };
      fetched.add(next);
      records.set(id, next);
      usePvpRecordsStore.setState({ records });
    } catch {
      fetched.delete(record);
    }
  }

  function scheduleRefresh(delay: number) {
    clearTimeout(expiry);
    expiresAt = Date.now() + delay;
    expiry = setTimeout(onVisible, delay);
  }

  async function load() {
    if (loading) return;
    loading = true;
    const updated = new Set(requested);
    requested.clear();
    const full = !loaded || Date.now() >= expiresAt;
    const pageRecords = new Map<number, PvpRecord>();

    try {
      let cursor: string | undefined;
      let pages = 0;

      do {
        // oxlint-disable-next-line no-await-in-loop -- each page requires the previous page cursor
        const page = await getHeadToHead(
          {
            ...scope,
            sortBy: "lastBattleDate",
            sortOrder: "desc",
            size: full ? 200 : 20,
            ...(cursor && { cursor }),
          },
          { signal: lifetime.signal },
        );

        if (lifetime.signal.aborted) return;
        mergePage(pageRecords, page.records);
        cursor = page.pagination.nextCursor;
        pages++;
      } while (full && cursor && pages < MAX_PAGES);

      publish(pageRecords, full, updated);
      loaded = true;
      failures = 0;

      if (full) scheduleRefresh(RECORD_TTL);
    } catch {
      if (lifetime.signal.aborted) return;
      markStale(full ? getRecords().keys() : updated);
      loaded = false;
      scheduleRefresh(Math.min(RECORD_TTL, RETRY_DELAY * 2 ** failures));
      failures++;
    } finally {
      loading = false;

      if (requested.size && !lifetime.signal.aborted) void load();
    }
  }

  function onVisible() {
    if (!document.hidden && Date.now() >= expiresAt) void load();
  }

  void load();
  document.addEventListener("visibilitychange", onVisible);

  return {
    details,
    refresh(id: number) {
      requested.add(id);
      void load();
    },
    close() {
      clearTimeout(expiry);
      lifetime.abort();
      document.removeEventListener("visibilitychange", onVisible);
      usePvpRecordsStore.setState({ records: emptyRecords });
    },
  };
}

let active: ReturnType<typeof connectRecords> | undefined;

export function refreshPvpRecords(opponentId: number) {
  active?.refresh(opponentId);
}

export function usePvpDetails(opponentId: number | null) {
  const record = usePvpRecordsStore((state) =>
    opponentId === null ? undefined : state.records.get(opponentId),
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- fetches recent results while a tooltip or expanded summary is showing this opponent
  useEffect(() => {
    if (opponentId !== null && record && !record.recent.length)
      void active?.details(opponentId);
  }, [opponentId, record]);
}

export function usePvpRecordsSync() {
  const userId = useSession().data?.user.id;
  const accountId = useGameStore((state) => state.game?.hero.accountId);
  const characterId = useGameStore((state) => state.game?.hero.characterId);
  const world = useGameStore((state) => state.game?.world);
  const period = useBattlePanelStore((state) => state.pvp.period);

  const summaryOpen = useWindowsStore((state) => state["battle-summary"].open);

  const enabled = useBattlePanelStore(
    ({ isBattleCollectionEnabled, pvp }) =>
      isBattleCollectionEnabled &&
      (pvp.tooltipEnabled ||
        pvp.mapEnabled ||
        pvp.whoEnabled ||
        pvp.summaryEnabled ||
        summaryOpen),
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- scopes the tooltip and map cache to the active player and Battlelog session
  useEffect(() => {
    if (!enabled || !userId || !accountId || !characterId || !world) return;
    active = connectRecords({ characterId, world, period });

    return () => {
      active?.close();
      active = undefined;
    };
  }, [enabled, userId, accountId, characterId, world, period]);
}

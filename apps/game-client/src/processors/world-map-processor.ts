import { createSHA256Hash } from "@/helpers/create-sha-256-hash";
import { reportWorldMap, type WorldMapObservation } from "@lootlog/client/main";
import type { GameEvent } from "@lootlog/margonem/game-events";
import { create } from "zustand";
import { storageKey } from "@/lib/storage-key";
import { useGameStore } from "@/store/game.store";
import { isSignedOut } from "@/lib/auth-client";

type Spawn = Omit<WorldMapObservation["spawns"][number], "pos"> & {
  pos: [number, number][];
};

type Observation = Omit<WorldMapObservation, "spawns" | "gateways"> & {
  gateways?: WorldMapObservation["gateways"];
  spawns: Spawn[];
};

export const useObservedWorldMap = create<{ map: Observation | null }>(() => ({
  map: null,
}));

const acknowledged = new Map<number, string>();

const key = (id: number) => storageKey(`ll:world-map:v1:${id}`);

function alreadySent(id: number, content: string, partial: boolean) {
  const same = (previous: string | null | undefined) =>
    previous === content ||
    Boolean(previous && partial && previous.startsWith(content));

  if (same(acknowledged.get(id))) return true;

  try {
    return same(localStorage.getItem(key(id)));
  } catch {
    return false;
  }
}

function remember(id: number, content: string) {
  if (acknowledged.size >= 128) acknowledged.clear();
  acknowledged.set(id, content);

  try {
    const indexKey = storageKey("ll:world-map:index:v1");

    const keys = (localStorage.getItem(indexKey) ?? "")
      .split(",")
      .filter((value) => /^\d+$/.test(value) && value !== String(id));

    if (keys.length >= 512) localStorage.removeItem(key(Number(keys.shift())));
    localStorage.setItem(indexKey, [...keys.slice(-511), id].join(","));
    localStorage.setItem(key(id), content);
  } catch {
    acknowledged.set(id, content);
  }
}

type Upload = (observation: WorldMapObservation) => Promise<void>;

function cacheValue(value: Omit<Observation, "spawns"> | Spawn[]) {
  const text = JSON.stringify(value);

  return globalThis.crypto?.subtle ? createSHA256Hash(text) : text;
}

const send = async (
  observation: Observation,
  upload: Upload,
  attempt = 0,
): Promise<void> => {
  const report = { ...observation, gateways: observation.gateways ?? [] };
  const { spawns, ...geometry } = report;

  try {
    const [base, points] = await Promise.all([
      cacheValue(geometry),
      spawns.length ? cacheValue(spawns) : "",
    ]);

    const content = base + "\n" + points;

    if (
      useObservedWorldMap.getState().map !== observation ||
      alreadySent(observation.mapId, content, !spawns.length)
    )
      return;
    await upload(report);
    remember(observation.mapId, content);
  } catch {
    if (attempt < 2 && useObservedWorldMap.getState().map === observation)
      setTimeout(
        () => {
          if (useObservedWorldMap.getState().map === observation)
            void send(observation, upload, attempt + 1);
        },
        2000 * 2 ** attempt,
      );
  }
};

function collectSpawns(
  map: Observation,
  entries: NonNullable<
    NonNullable<GameEvent["handheld_minimap"]>["hero_localizations"]
  >,
) {
  const spawns: Spawn[] = [];

  for (const entry of entries) {
    const kind =
      entry.wtype > 99
        ? "TITAN"
        : entry.wtype > 89
          ? "COLOSSUS"
          : entry.kind === "Event"
            ? "EVENT_HERO"
            : "HERO";

    const coordinates = new Set<number>();

    for (const [x, y] of entry.pos) {
      if (x >= map.width || y >= map.height) return;
      coordinates.add(y * map.width + x);
    }

    const pos = [...coordinates]
      .toSorted((a, b) => a - b)
      .map((index): [number, number] => [
        index % map.width,
        Math.floor(index / map.width),
      ]);

    spawns.push({ name: entry.name.trim(), lvl: entry.lvl, kind, pos });
  }

  return spawns.toSorted(
    (a, b) =>
      a.name.localeCompare(b.name) ||
      a.lvl - b.lvl ||
      a.kind.localeCompare(b.kind),
  );
}

function initialMap(
  town: NonNullable<GameEvent["town"]>,
  currentId: number,
): Observation | undefined {
  if (
    town.id === undefined ||
    !Number.isSafeInteger(town.id) ||
    town.id <= 0 ||
    town.id > 2147483647 ||
    town.id !== currentId ||
    !town.name ||
    town.name.length > 160 ||
    !town.file ||
    town.file.length > 256 ||
    !/^[a-zA-Z0-9_-]+(?:[./][a-zA-Z0-9_-]+)*\.(?:jpg|jpeg|png|webp|gif)$/iu.test(
      town.file,
    ) ||
    !town.x ||
    !town.y ||
    town.x < 1 ||
    town.y < 1 ||
    town.x > 1024 ||
    town.y > 1024 ||
    !Number.isSafeInteger(town.x) ||
    !Number.isSafeInteger(town.y)
  )
    return;

  return {
    mapId: town.id,
    name: town.name,
    file: town.file,
    width: town.x,
    height: town.y,
    spawns: [],
  };
}

const uploadMap: Upload = async (observation) => {
  if (isSignedOut()) throw new Error("Not signed in");
  await reportWorldMap(observation);
};

export class WorldMapProcessor {
  constructor(private readonly upload: Upload = uploadMap) {}
  private uploading = false;
  private next?: Observation;

  private async flush(observation: Observation) {
    this.next = observation;

    if (this.uploading) return;
    this.uploading = true;

    try {
      while (this.next) {
        const map = this.next;
        this.next = undefined;
        // oxlint-disable-next-line no-await-in-loop -- acknowledge each upload before deduplicating the latest map packet
        await send(map, this.upload);
      }
    } finally {
      this.uploading = false;
    }
  }

  private epoch = -1;
  private world = "";
  private scheduled?: ReturnType<typeof setTimeout>;

  reset() {
    clearTimeout(this.scheduled);
    this.next = undefined;
    this.epoch = -1;
    useObservedWorldMap.setState({ map: null });
  }

  handle(event: GameEvent) {
    const { game, mapEpoch } = useGameStore.getState();

    if (!game) return;
    const town = event.town;
    let map = useObservedWorldMap.getState().map;

    if (
      town?.id !== undefined &&
      (this.epoch !== mapEpoch ||
        this.world !== game.world ||
        town.file !== undefined)
    ) {
      this.reset();

      map = initialMap(town, game.map.id) ?? null;

      if (!map) return;
      this.epoch = mapEpoch;
      this.world = game.world;
    }

    if (
      !map ||
      map.mapId !== game.map.id ||
      this.epoch !== mapEpoch ||
      this.world !== game.world
    )
      return;

    if (event.gw2) {
      const { width, height, mapId } = map;

      const gateways = event.gw2
        .filter((g) => g.id !== mapId && g.x < width && g.y < height)
        .sort((a, b) => a.id - b.id || a.x - b.x || a.y - b.y);

      map = { ...map, gateways };
    }

    const entries = event.handheld_minimap?.hero_localizations;

    if (entries?.length) {
      const spawns = collectSpawns(map, entries);

      if (!spawns) return;
      map = { ...map, spawns };
    }

    useObservedWorldMap.setState({ map });

    if (map.gateways === undefined && !map.spawns.length) return;
    clearTimeout(this.scheduled);
    const observation = map;
    this.scheduled = setTimeout(() => void this.flush(observation), 350);
  }
}

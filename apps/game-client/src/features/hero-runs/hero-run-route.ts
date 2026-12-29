import type { HeroRunResponseDto } from "@lootlog/client/main";
import { comparePolish } from "@lootlog/domain/locale";
import { planLongRoute } from "./hero-run-long-route";

type HeroMap = HeroRunResponseDto["maps"][number];

type Gateways = readonly { readonly id: number }[];

type Area = { readonly name: string; readonly gateways: Gateways };

type Position = {
  currentMapId: number | undefined;
  gateways?: Gateways | undefined;
  atlas?: ReadonlyMap<number, Area> | undefined;
  sightedMap?: string | undefined;
};

const EXACT_LIMIT = 10;

const ROUTE_LIMIT = 32;

const pathsFrom = (
  start: number,
  targets: readonly HeroMap[],
  position: Position,
) => {
  const paths = new Map<number, { distance: number; first: number }>();
  const pending = new Set(targets.map((map) => map.mapId));
  const queue = [start];
  paths.set(start, { distance: 0, first: start });
  pending.delete(start);
  const nearestOnly = pending.size > ROUTE_LIMIT;
  let stopAt = Infinity;

  for (const id of queue) {
    if (!pending.size) break;
    const path = paths.get(id);

    if (!path) continue;

    if (path.distance >= stopAt) break;

    const exits =
      id === position.currentMapId && position.gateways !== undefined
        ? position.gateways
        : position.atlas?.get(id)?.gateways;

    for (const { id: next } of exits ?? []) {
      if (paths.has(next)) continue;
      paths.set(next, {
        distance: path.distance + 1,
        first: id === start ? next : path.first,
      });

      if (pending.delete(next) && nearestOnly) stopAt = path.distance + 1;
      queue.push(next);
    }
  }

  return paths;
};

const shortestOrder = (distances: number[][], count: number) => {
  const states = 1 << count;
  const lengths = new Int32Array(states * (count + 1));
  const visits = new Uint8Array(lengths.length);
  const next = new Int8Array(lengths.length).fill(-1);

  for (let mask = 1; mask < states; mask++) {
    for (const [from, costs] of distances.entries()) {
      if (mask & (1 << from)) continue;
      const state = from * states + mask;

      for (const [to, cost] of costs.entries()) {
        const bit = 1 << to;

        if (!(mask & bit) || !Number.isFinite(cost)) continue;
        const rest = to * states + (mask ^ bit);
        const length = cost + (lengths[rest] ?? 0);
        const visited = 1 + (visits[rest] ?? 0);

        if (
          visited > (visits[state] ?? 0) ||
          (visited === visits[state] && length < (lengths[state] ?? Infinity))
        ) {
          next[state] = to;
          visits[state] = visited;
          lengths[state] = length;
        }
      }
    }
  }

  const order: number[] = [];
  let mask = states - 1;
  let from = count;

  while (mask) {
    const to = next[from * states + mask] ?? -1;

    if (to < 0) break;
    order.push(to);
    mask ^= 1 << to;
    from = to;
  }

  return order;
};

const planRemaining = (
  remaining: HeroMap[],
  origin: number | undefined,
  position: Position,
) => {
  const route: HeroMap[] = [];
  let start = origin;
  let initial: ReturnType<typeof pathsFrom> | undefined;

  while (start !== undefined && remaining.length) {
    const paths = pathsFrom(start, remaining, position);
    const reachable = remaining.filter((map) => paths.has(map.mapId));

    initial ??= paths;

    if (!reachable.length) break;

    if (remaining.length <= ROUTE_LIMIT) {
      const costs = (from: typeof paths) =>
        reachable.map((map) => from.get(map.mapId)?.distance ?? Infinity);

      const matrix = reachable.map((map) =>
        costs(pathsFrom(map.mapId, reachable, position)),
      );

      matrix.push(costs(paths));

      const order =
        reachable.length <= EXACT_LIMIT ? shortestOrder : planLongRoute;

      for (const index of order(matrix, reachable.length)) {
        const map = reachable[index];

        if (map) route.push(map);
      }

      break;
    }

    const nearest = reachable[0];

    if (!nearest) break;

    route.push(nearest);
    remaining.splice(remaining.indexOf(nearest), 1);
    start = nearest.mapId;
  }

  return { route, initial };
};

export const planHeroRunRoute = (
  maps: readonly HeroMap[],
  position: Position,
) => {
  const { currentMapId, sightedMap, atlas } = position;
  const left = maps.filter((map) => map.visitedAt === null);

  const priority =
    left.find((map) => map.name === sightedMap) ??
    left.find((map) => map.mapId === currentMapId);

  const remaining = left
    .filter((map) => map !== priority)
    .sort((a, b) => comparePolish(a.name, b.name));

  const plan = planRemaining(
    remaining,
    priority?.mapId ?? currentMapId,
    position,
  );

  const route = priority ? [priority, ...plan.route] : plan.route;
  const next = route[0];

  const paths =
    priority && currentMapId !== undefined
      ? pathsFrom(currentMapId, [priority], position)
      : plan.initial;

  const first =
    next && currentMapId !== undefined
      ? paths?.get(next.mapId)?.first
      : undefined;

  const via =
    first !== undefined && first !== next?.mapId
      ? atlas?.get(first)?.name
      : undefined;

  const planned = new Set(route);

  return {
    next,
    via,
    maps: [
      ...route,
      ...remaining.filter((map) => !planned.has(map)),
      ...maps.filter((map) => map.visitedAt !== null),
    ],
  };
};

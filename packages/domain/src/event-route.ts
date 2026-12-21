export type EventRoute = { maps: number[]; points: Record<string, number[]> };

export function sortByEventRoute<T>(
  items: readonly T[],
  route: readonly number[],
  id: (item: T) => number,
): T[] {
  const order = new Map(route.map((key, index) => [key, index]));

  return [...items].sort(
    (a, b) =>
      (order.get(id(a)) ?? route.length) - (order.get(id(b)) ?? route.length),
  );
}

export function moveEventRouteItem(
  ids: readonly number[],
  id: number,
  offset: -1 | 1,
): number[] {
  const result = [...ids];
  const start = result.indexOf(id);
  const destination = start + offset;

  if (start >= 0 && destination >= 0 && destination < result.length) {
    result.splice(start, 1);
    result.splice(destination, 0, id);
  }

  return result;
}

export const eventSpotId = (x: number, y: number) => y * 1024 + x;

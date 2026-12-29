type Distance = (from: number | undefined, to: number | undefined) => number;

const nearestOrder = (origin: number, first: number, distance: Distance) => {
  const path = [origin, first];
  const visited = new Set(path);

  while (path.length <= origin) {
    const current = path.at(-1);
    let shortest = Infinity;
    let next: number | undefined;

    for (let candidate = 0; candidate < origin; candidate++) {
      if (visited.has(candidate)) continue;
      const length = distance(current, candidate);

      if (length < shortest) {
        shortest = length;
        next = candidate;
      }
    }

    if (next === undefined) break;
    path.push(next);
    visited.add(next);
  }

  return path;
};

const improveOrder = (path: number[], distance: Distance) => {
  let saving = 0;
  let start = 0;
  let end = 0;

  for (let i = 1; i < path.length - 1; i++) {
    const before = path[i - 1];
    const first = path[i];
    let reversalSaving = 0;

    for (let j = i + 1; j < path.length; j++) {
      const previous = path[j - 1];
      const last = path[j];
      const after = path[j + 1];
      reversalSaving += distance(previous, last) - distance(last, previous);
      const entrySaving = distance(before, first) - distance(before, last);

      const exitSaving =
        after === undefined
          ? 0
          : distance(last, after) - distance(first, after);

      const gain = entrySaving + reversalSaving + exitSaving;

      if (gain > saving) {
        saving = gain;
        start = i;
        end = j;
      }
    }
  }

  if (!saving) return false;
  const reversed = path.slice(start, end + 1).reverse();
  path.splice(start, reversed.length, ...reversed);

  return true;
};

export const planLongRoute = (matrix: number[][], count: number) => {
  const distance: Distance = (from, to) =>
    from === undefined || to === undefined
      ? Infinity
      : (matrix[from]?.[to] ?? Infinity);

  let best: number[] = [];
  let shortest = Infinity;

  for (let first = 0; first < count; first++) {
    const path = nearestOrder(count, first, distance);

    for (let pass = 0; pass < count; pass++) {
      if (!improveOrder(path, distance)) break;
    }

    const length = path.reduce(
      (sum, id, i) => (i ? sum + distance(path[i - 1], id) : 0),
      0,
    );

    if (
      path.length > best.length ||
      (path.length === best.length && length < shortest)
    ) {
      best = path;
      shortest = length;
    }
  }

  return best.slice(1);
};

import type { CurveProps } from "recharts";

type Points = NonNullable<CurveProps["points"]>;

export function sampleGrowthLine(points: Points) {
  const first = points[0];
  const last = points[points.length - 1];

  if (
    !first ||
    !last ||
    first.x === null ||
    last.x === null ||
    points.length <= last.x - first.x + 1
  )
    return points;

  const sampled = [first];
  let low = first;
  let high = first;
  let column = Math.floor(first.x);

  function flush() {
    const [start, end] =
      Number(low.x) <= Number(high.x) ? [low, high] : [high, low];

    if (sampled[sampled.length - 1] !== start) sampled.push(start);

    if (end !== start) sampled.push(end);
  }

  for (const point of points) {
    if (point.x === null || point.y === null) return points;

    const pixel = Math.floor(point.x);

    if (column !== pixel) {
      flush();
      column = pixel;
      low = point;
      high = point;
    } else {
      if (point.y < Number(low.y)) low = point;

      if (point.y > Number(high.y)) high = point;
    }
  }

  flush();

  if (sampled[sampled.length - 1] !== last) sampled.push(last);

  return sampled;
}

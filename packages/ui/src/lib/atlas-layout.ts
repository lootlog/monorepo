export interface Region {
  mapId: number;
  name: string;
  width: number;
  height: number;
  gateways: readonly { id: number; x: number; y: number }[];
}

interface Cell {
  x: number;
  y: number;
}

const toKey = ({ x, y }: Cell) => x + "," + y;

interface Path extends Cell {
  id: number;
  interior: boolean;
}

function exitDirection(
  area: Region,
  { x, y, id }: Region["gateways"][number],
): Path {
  const dx = (2 * x + 1) / area.width - 1,
    dy = (2 * y + 1) / area.height - 1;

  const interior = Math.max(Math.abs(dx), Math.abs(dy)) < 0.82;

  return {
    id,
    interior,
    x: Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0,
    y: Math.abs(dx) > Math.abs(dy) ? 0 : Math.sign(dy) || 1,
  };
}

function connect(areas: readonly Region[]) {
  const paths = new Map(areas.map((a) => [a.mapId, new Map<number, Path>()]));

  for (const area of areas) {
    const from = paths.get(area.mapId);

    for (const gate of area.gateways) {
      const to = paths.get(gate.id);

      if (!to || gate.id === area.mapId || !from) continue;
      const edge = exitDirection(area, gate);

      if (!from.has(gate.id) || !edge.interior) from.set(gate.id, edge);

      if (!to.has(area.mapId))
        to.set(area.mapId, { ...edge, id: area.mapId, x: -edge.x, y: -edge.y });
    }
  }

  return paths;
}

function freeCell(used: Set<string>, wanted: Cell) {
  if (!used.has(toKey(wanted))) return wanted;

  for (let r = 1; ; r++) {
    for (let i = -r; i < r; i++) {
      for (const [x, y] of [
        [i, -r],
        [r, i],
        [-i, r],
        [-r, -i],
      ] as const) {
        const cell = { x: wanted.x + x, y: wanted.y + y };

        if (!used.has(toKey(cell))) return cell;
      }
    }
  }
}

function component(
  id: number,
  paths: ReturnType<typeof connect>,
  placed: Set<number>,
) {
  const cells = new Map<number, Cell>([[id, { x: 0, y: 0 }]]);
  const used = new Set(["0,0"]);
  placed.add(id);

  for (const [key, point] of cells) {
    const edges = Array.from(paths.get(key)?.values() ?? []).sort(
      (a, b) => Number(a.interior) - Number(b.interior) || a.id - b.id,
    );

    for (const edge of edges) {
      if (placed.has(edge.id)) continue;
      const cell = freeCell(used, { x: point.x + edge.x, y: point.y + edge.y });
      used.add(toKey(cell));
      placed.add(edge.id);
      cells.set(edge.id, cell);
    }
  }

  return cells;
}

export function atlasLayout(areas: readonly Region[]) {
  const paths = connect(areas);
  const used = new Set<number>();
  const positions = new Map<number, Cell>();
  const limit = Math.ceil(Math.sqrt(areas.length) * 1.5);

  let left = 0,
    top = 0,
    nextRow = 0;

  for (const [id] of Array.from(paths).sort(
    ([a, x], [b, y]) => y.size - x.size || a - b,
  )) {
    if (used.has(id)) continue;
    const cells = component(id, paths, used);

    const xs = Array.from(cells.values(), (c) => c.x),
      ys = Array.from(cells.values(), (c) => c.y);

    const start = Math.min(...xs),
      up = Math.min(...ys);

    const width = Math.max(...xs) - start + 1;

    if (left && left + width > limit) {
      top = nextRow;
      left = 0;
    }

    for (const [key, p] of cells)
      positions.set(key, {
        x: (p.x - start + left) * 180 + 90,
        y: (p.y - up + top) * 94 + 47,
      });
    left += width + 1;
    nextRow = Math.max(nextRow, top + Math.max(...ys) - up + 2);
  }

  return { positions, paths };
}

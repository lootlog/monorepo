import sharp from "sharp";
import { Effect } from "effect";

const truncate = (value: string, max: number) =>
  value.length <= max ? value : `${value.slice(0, max - 1)}…`;

const wrapLines = (text: string, maxChars: number, maxLines: number) => {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;

    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);

      current = word.slice(0, maxChars);

      if (lines.length === maxLines - 1) break;
    }
  }

  if (current && lines.length < maxLines) lines.push(current);

  if (
    lines.length === maxLines &&
    words.join(" ").length > lines.join(" ").length
  ) {
    const last = lines[maxLines - 1] ?? "";

    lines[maxLines - 1] = truncate(last, maxChars);
  }

  return lines;
};

type BingoTileInput = {
  readonly row: number;
  readonly col: number;
  readonly title: string;
  readonly lockedByMemberId: number | null;
  readonly viewerProgress: {
    readonly currentCount: number;
    readonly targetCount: number;
    readonly completedAt: string | null;
  } | null;
};

export interface BingoBoardImageInput {
  readonly name: string;
  readonly world: string | null;
  readonly mode: string;
  readonly size: number;
  readonly viewerCompletedTiles: number;
  readonly viewerCompletedLines: number;
  readonly viewerTotalPoints: number;
  readonly viewerMemberId: number;
  readonly tiles: ReadonlyArray<BingoTileInput>;
}

const cellPalette = (
  tile: BingoTileInput | undefined,
  mode: string,
  viewerMemberId: number,
) => {
  const isLocked =
    mode === "LOCKOUT" &&
    tile?.lockedByMemberId !== null &&
    tile?.lockedByMemberId !== undefined &&
    tile.lockedByMemberId !== viewerMemberId;

  if (isLocked) {
    return {
      fill: "#27272a",
      stroke: "#52525b",
      badgeColor: "#a1a1aa",
      statusText: "Zablokowane",
    };
  }

  const progress = tile?.viewerProgress;

  const statusText = progress
    ? `${progress.currentCount}/${progress.targetCount}`
    : tile
      ? "0/1"
      : "";

  if (progress?.completedAt) {
    return {
      fill: "#14532d",
      stroke: "#22c55e",
      badgeColor: "#86efac",
      statusText,
    };
  }

  if ((progress?.currentCount ?? 0) > 0) {
    return {
      fill: "#451a03",
      stroke: "#f59e0b",
      badgeColor: "#fcd34d",
      statusText,
    };
  }

  return {
    fill: "#18181b",
    stroke: "#3f3f46",
    badgeColor: "#71717a",
    statusText,
  };
};

const renderBingoCellSvg = (options: {
  readonly row: number;
  readonly col: number;
  readonly x: number;
  readonly y: number;
  readonly cellSize: number;
  readonly maxChars: number;
  readonly tile: BingoTileInput | undefined;
  readonly mode: string;
  readonly viewerMemberId: number;
}) => {
  const palette = cellPalette(
    options.tile,
    options.mode,
    options.viewerMemberId,
  );

  const titleLines = wrapLines(
    options.tile?.title ?? "Puste pole",
    options.maxChars,
    3,
  );

  const textElements = titleLines
    .map(
      (line, index) =>
        `<text x="${options.x + options.cellSize / 2}" y="${options.y + 42 + index * 18}" text-anchor="middle" fill="#f4f4f5" font-family="DejaVu Sans, sans-serif" font-size="13" font-weight="600">${Bun.escapeHTML(line)}</text>`,
    )
    .join("");

  return `<g>
    <rect x="${options.x}" y="${options.y}" width="${options.cellSize}" height="${options.cellSize}" rx="12" fill="${palette.fill}" stroke="${palette.stroke}" stroke-width="2" />
    <text x="${options.x + 10}" y="${options.y + 18}" fill="#71717a" font-family="DejaVu Sans, sans-serif" font-size="11">${options.row + 1},${options.col + 1}</text>
    ${textElements}
    <text x="${options.x + options.cellSize / 2}" y="${options.y + options.cellSize - 14}" text-anchor="middle" fill="${palette.badgeColor}" font-family="DejaVu Sans, sans-serif" font-size="12" font-weight="700">${Bun.escapeHTML(palette.statusText)}</text>
  </g>`;
};

export const renderBingoBoardPng = (input: BingoBoardImageInput) =>
  Effect.tryPromise(async () => {
    const padding = 28;
    const headerHeight = 84;
    const gap = 10;
    const cellSize = input.size <= 5 ? 148 : 116;
    const gridPx = input.size * cellSize + (input.size - 1) * gap;
    const width = gridPx + padding * 2;
    const height = headerHeight + gridPx + padding * 2 + 24;
    const maxChars = input.size <= 5 ? 16 : 12;

    const byCoord = new Map(
      input.tiles.map((tile) => [`${tile.row}:${tile.col}`, tile]),
    );

    const cells: string[] = [];

    for (let row = 0; row < input.size; row += 1) {
      for (let col = 0; col < input.size; col += 1) {
        cells.push(
          renderBingoCellSvg({
            row,
            col,
            x: padding + col * (cellSize + gap),
            y: padding + headerHeight + row * (cellSize + gap),
            cellSize,
            maxChars,
            tile: byCoord.get(`${row}:${col}`),
            mode: input.mode,
            viewerMemberId: input.viewerMemberId,
          }),
        );
      }
    }

    const totalTiles = input.size * input.size;
    const subtitle = `${input.world ?? "Wszystkie światy"} · ${input.mode === "LOCKOUT" ? "Lockout" : "Wyścig solo"} · ${input.viewerCompletedTiles}/${totalTiles} pól · ${input.viewerCompletedLines} linii · ${input.viewerTotalPoints} pkt`;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <rect width="${width}" height="${height}" rx="20" fill="#09090b" />
      <text x="${padding}" y="${padding + 30}" fill="#f5a524" font-family="DejaVu Sans, sans-serif" font-size="24" font-weight="700">${Bun.escapeHTML(truncate(input.name, 42))}</text>
      <text x="${padding}" y="${padding + 56}" fill="#a1a1aa" font-family="DejaVu Sans, sans-serif" font-size="14">${Bun.escapeHTML(subtitle)}</text>
      ${cells.join("\n")}
      <text x="${width - padding}" y="${height - 14}" text-anchor="end" fill="#52525b" font-family="DejaVu Sans, sans-serif" font-size="12">lootlog.pl · Clan Bingo</text>
    </svg>`;

    const png = await sharp(Buffer.from(svg)).png().toBuffer();

    return new Uint8Array(png);
  });

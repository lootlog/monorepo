import sharp from "sharp";
import { Effect } from "effect";

const escapeXml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");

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
        `<text x="${options.x + options.cellSize / 2}" y="${options.y + 42 + index * 18}" text-anchor="middle" fill="#f4f4f5" font-family="DejaVu Sans, sans-serif" font-size="13" font-weight="600">${escapeXml(line)}</text>`,
    )
    .join("");

  return `<g>
    <rect x="${options.x}" y="${options.y}" width="${options.cellSize}" height="${options.cellSize}" rx="12" fill="${palette.fill}" stroke="${palette.stroke}" stroke-width="2" />
    <text x="${options.x + 10}" y="${options.y + 18}" fill="#71717a" font-family="DejaVu Sans, sans-serif" font-size="11">${options.row + 1},${options.col + 1}</text>
    ${textElements}
    <text x="${options.x + options.cellSize / 2}" y="${options.y + options.cellSize - 14}" text-anchor="middle" fill="${palette.badgeColor}" font-family="DejaVu Sans, sans-serif" font-size="12" font-weight="700">${escapeXml(palette.statusText)}</text>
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
      <text x="${padding}" y="${padding + 30}" fill="#f5a524" font-family="DejaVu Sans, sans-serif" font-size="24" font-weight="700">${escapeXml(truncate(input.name, 42))}</text>
      <text x="${padding}" y="${padding + 56}" fill="#a1a1aa" font-family="DejaVu Sans, sans-serif" font-size="14">${escapeXml(subtitle)}</text>
      ${cells.join("\n")}
      <text x="${width - padding}" y="${height - 14}" text-anchor="end" fill="#52525b" font-family="DejaVu Sans, sans-serif" font-size="12">lootlog.pl · Clan Bingo</text>
    </svg>`;

    const png = await sharp(Buffer.from(svg)).png().toBuffer();

    return new Uint8Array(png);
  });

export interface EventWrappedCardInput {
  readonly eventName: string;
  readonly world: string;
  readonly totalKills: number;
  readonly participantCount: number;
  readonly totalPoints: number;
  readonly coveragePercentage: number;
  readonly totalLoots: number;
  readonly topHunter: string | null;
  readonly topScorer: string | null;
  readonly longestDuty: string | null;
}

export const renderEventWrappedCardPng = (input: EventWrappedCardInput) =>
  Effect.tryPromise(async () => {
    const width = 880;
    const height = 420;

    const stats = [
      { label: "Bicia", value: String(input.totalKills) },
      { label: "Uczestnicy", value: String(input.participantCount) },
      { label: "Punkty", value: input.totalPoints.toFixed(1) },
      { label: "Pokrycie", value: `${input.coveragePercentage.toFixed(1)}%` },
      { label: "Łupy", value: String(input.totalLoots) },
    ];

    const statBoxes = stats
      .map((stat, index) => {
        const x = 36 + index * 164;

        return `<g>
          <rect x="${x}" y="128" width="150" height="86" rx="14" fill="#18181b" stroke="#27272a" stroke-width="1.5" />
          <text x="${x + 16}" y="158" fill="#a1a1aa" font-family="DejaVu Sans, sans-serif" font-size="13">${escapeXml(stat.label)}</text>
          <text x="${x + 16}" y="196" fill="#fafafa" font-family="DejaVu Sans, sans-serif" font-size="26" font-weight="700">${escapeXml(stat.value)}</text>
        </g>`;
      })
      .join("");

    const leaders = [
      input.topScorer ? `Najwięcej punktów: ${input.topScorer}` : null,
      input.topHunter ? `Najwięcej bić: ${input.topHunter}` : null,
      input.longestDuty ? `Najdłuższa obstawka: ${input.longestDuty}` : null,
    ].filter((line): line is string => line !== null);

    const leaderLines = leaders
      .map(
        (line, index) =>
          `<text x="52" y="${286 + index * 30}" fill="#e4e4e7" font-family="DejaVu Sans, sans-serif" font-size="16">${escapeXml(truncate(line, 70))}</text>`,
      )
      .join("");

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <rect width="${width}" height="${height}" rx="24" fill="#09090b" />
      <rect x="18" y="18" width="${width - 36}" height="${height - 36}" rx="18" fill="#111114" stroke="#27272a" stroke-width="1.5" />
      <text x="36" y="66" fill="#f5a524" font-family="DejaVu Sans, sans-serif" font-size="28" font-weight="700">${escapeXml(truncate(input.eventName, 44))}</text>
      <text x="36" y="96" fill="#a1a1aa" font-family="DejaVu Sans, sans-serif" font-size="15">Podsumowanie eventu · Świat ${escapeXml(input.world)}</text>
      ${statBoxes}
      <rect x="36" y="236" width="${width - 72}" height="128" rx="14" fill="#18181b" stroke="#27272a" stroke-width="1.5" />
      <text x="52" y="260" fill="#f5a524" font-family="DejaVu Sans, sans-serif" font-size="13" font-weight="700">LIDERZY EVENTU</text>
      ${leaderLines}
      <text x="${width - 36}" y="${height - 28}" text-anchor="end" fill="#52525b" font-family="DejaVu Sans, sans-serif" font-size="12">lootlog.pl · Event Wrapped</text>
    </svg>`;

    const png = await sharp(Buffer.from(svg)).png().toBuffer();

    return new Uint8Array(png);
  });

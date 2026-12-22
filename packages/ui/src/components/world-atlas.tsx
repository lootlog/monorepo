import { useMaxWidth } from "../hooks/use-max-width";
import { useState } from "react";
import { ZoomIn, ZoomOut, Maximize, LocateFixed } from "lucide-react";
import { atlasLayout, type Region } from "../lib/atlas-layout";
import labels from "../i18n/translations/world-map.json";
import atlas from "../i18n/translations/world-atlas.json";
import { Button } from "./button";

interface Props {
  areas: readonly Region[] | undefined;
  selected?: number;
  onSelect: (id: number) => void;
  status: ReadonlyMap<number, string>;
  gaps: ReadonlySet<number>;
}

function scene(areas: readonly Region[]) {
  const { positions, paths } = atlasLayout(areas);

  const nodes = areas.flatMap(({ mapId, name }) => {
    const point = positions.get(mapId);

    return point ? [{ ...point, mapId, name }] : [];
  });

  const width = Math.max(180, ...nodes.map((n) => n.x + 90)),
    height = Math.max(94, ...nodes.map((n) => n.y + 47));

  const lines = nodes.flatMap((node) =>
    Array.from(paths.get(node.mapId)?.values() ?? []).flatMap((edge) => {
      const end = positions.get(edge.id);

      return end && edge.id > node.mapId
        ? [
            {
              interior: edge.interior,
              path: "M" + node.x + " " + node.y + "L" + end.x + " " + end.y,
            },
          ]
        : [];
    }),
  );

  return { nodes, positions, width, height, lines };
}

function frame(
  layout: ReturnType<typeof scene>,
  selected: number | undefined,
  zoom: number,
  narrow: boolean,
) {
  const { width, height, positions } = layout;
  const ratio = narrow ? 1 : 2;
  const fit = Math.max(width, height * ratio, narrow ? 360 : 420);
  const span = zoom === 0 ? fit : 900 / zoom;
  const center = zoom ? positions.get(selected ?? -1) : undefined;
  const shownHeight = span / ratio;
  let x = (center?.x ?? width / 2) - span / 2;
  let y = (center?.y ?? height / 2) - shownHeight / 2;

  if (narrow && center && zoom === 2.5) {
    const right = layout.nodes.some(
      (n) => n.x === center.x + 180 && Math.abs(n.y - center.y) < 188,
    );

    x = center.x - (right ? 90 : 270);
    y = center.y - 141;

    if (y + shownHeight > height) y = height - shownHeight;
  }

  if (width <= span) x = (width - span) / 2;
  else x = Math.max(0, Math.min(x, width - span));

  if (height <= shownHeight) y = (height - shownHeight) / 2;
  else y = Math.max(0, Math.min(y, height - shownHeight));

  return {
    x,
    y,
    fit,
    span,
    shownHeight,
    viewBox: [x, y, span, shownHeight].join(" "),
  };
}

export function WorldAtlas({ areas, selected, onSelect, gaps, status }: Props) {
  const narrow = useMaxWidth(640);
  const [override, setZoom] = useState<number>();
  const focus = narrow ? 2.5 : 1;
  const zoom = override ?? (narrow ? focus : 0);
  const [paths, showPaths] = useState(true);
  const layout = scene(areas ?? []);

  if (!areas?.length) return null;

  const { x, y, span, viewBox, shownHeight, fit } = frame(
    layout,
    selected,
    zoom,
    narrow,
  );

  const visible = layout.nodes.filter(
    (p) =>
      p.x >= x - 85 &&
      p.x <= x + span + 85 &&
      p.y >= y - 40 &&
      p.y <= y + shownHeight + 40,
  );

  const compact = visible.length > 100 || span > (narrow ? 480 : 1460);

  const zoomIn = zoom
    ? Math.min(zoom * 2, 2.5)
    : Math.min(2.5, Math.max(focus, 1800 / fit));

  const zoomOut = zoom <= 0.25 || 1800 / zoom >= fit ? 0 : zoom / 2;

  const choose = (id: number) => {
    onSelect(id);

    if (compact) setZoom(focus);
  };

  return (
    <section aria-label={atlas.overview} className="min-w-0 space-y-2 text-sm">
      <div className="flex flex-wrap items-center gap-1">
        <span className="mr-auto text-xs text-muted-foreground">
          {atlas.overview}
        </span>
        <Button
          variant="ghost"
          size="sm"
          aria-pressed={paths}
          onClick={() => showPaths(!paths)}
        >
          {labels.exits}
        </Button>
        <Button
          variant="outline"
          size="sm"
          aria-label={labels.fit}
          onClick={() => setZoom(0)}
        >
          <Maximize />
        </Button>
        <Button
          variant="outline"
          size="sm"
          aria-label={atlas.focus}
          onClick={() => setZoom(focus)}
        >
          <LocateFixed />
        </Button>
        <Button
          variant="outline"
          size="sm"
          aria-label={labels.zoomOut}
          disabled={!zoom}
          onClick={() => setZoom(zoomOut)}
        >
          <ZoomOut />
        </Button>
        <Button
          variant="outline"
          size="sm"
          aria-label={labels.zoomIn}
          disabled={zoom >= 2.5}
          onClick={() => setZoom(zoomIn)}
        >
          <ZoomIn />
        </Button>
      </div>
      <svg
        role="group"
        aria-label={atlas.overview}
        viewBox={viewBox}
        className="aspect-square w-full rounded-md border bg-muted/40 sm:aspect-2/1"
      >
        {paths &&
          [false, true].map((interior) => (
            <path
              key={String(interior)}
              d={layout.lines
                .filter((line) => line.interior === interior)
                .map((line) => line.path)
                .join("")}
              fill="none"
              stroke="currentColor"
              className="text-muted-foreground/60"
              strokeDasharray={interior ? "5 5" : undefined}
              strokeWidth={2}
            />
          ))}
        {compact &&
          [true, false].map((gap) => (
            <path
              key={String(gap)}
              d={visible
                .filter(
                  (n) => n.mapId !== selected && gaps.has(n.mapId) === gap,
                )
                .map(
                  (n) => "M" + (n.x - 77) + " " + (n.y - 31) + "h154v62h-154z",
                )
                .join("")}
              className={
                gap
                  ? "cursor-pointer fill-signal-alert"
                  : "cursor-pointer fill-muted-foreground"
              }
              aria-hidden
              onClick={(event) => {
                const matrix = event.currentTarget.getScreenCTM();

                if (!matrix) return;

                const hit = new DOMPoint(
                  event.clientX,
                  event.clientY,
                ).matrixTransform(matrix.inverse());

                const region = visible.find(
                  (n) =>
                    Math.abs(n.x - hit.x) <= 77 && Math.abs(n.y - hit.y) <= 31,
                );

                if (region) choose(region.mapId);
              }}
            />
          ))}
        {visible
          .filter((n) => !compact || n.mapId === selected)
          .map(({ mapId, name, x: cx, y: cy }) => {
            const note = status.get(mapId),
              gap = gaps.has(mapId),
              active = mapId === selected;

            const label = [name, note].filter(Boolean).join(" · ");

            return (
              <g
                key={mapId}
                transform={"translate(" + cx + " " + cy + ")"}
                role="button"
                aria-label={label}
                aria-pressed={active}
                tabIndex={compact ? -1 : 0}
                className="focus-ring cursor-pointer"
                onClick={() => choose(mapId)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    choose(mapId);
                  }
                }}
              >
                <title>{label}</title>
                {gap && (
                  <rect
                    x={-77}
                    y={-31}
                    width={154}
                    height={62}
                    rx={8}
                    className="fill-background"
                  />
                )}
                <rect
                  x={-77}
                  y={-31}
                  width={154}
                  height={62}
                  rx={8}
                  strokeWidth={active ? 5 : 2}
                  className={
                    (active
                      ? "stroke-foreground "
                      : gap
                        ? "stroke-signal-alert "
                        : "stroke-border ") +
                    (gap
                      ? "fill-signal-alert/20"
                      : active
                        ? "fill-secondary"
                        : "fill-background")
                  }
                />
                {!compact && (
                  <text
                    textAnchor="middle"
                    className="pointer-events-none fill-foreground text-sm"
                    y={note ? -3 : 5}
                  >
                    {name.length > 19 ? name.slice(0, 18) + "…" : name}
                  </text>
                )}
                {note && !compact && (
                  <text
                    textAnchor="middle"
                    className="pointer-events-none fill-foreground text-xs"
                    y={17}
                  >
                    {note.length > 23 ? note.slice(0, 22) + "…" : note}
                  </text>
                )}
              </g>
            );
          })}
      </svg>
      <p className="text-xs text-muted-foreground">{atlas.scheme}</p>
    </section>
  );
}

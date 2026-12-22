import { eventSpotId } from "@lootlog/domain/event-route";
import { cn } from "cn";
import { useState, type ReactNode } from "react";
import { ZoomIn, ZoomOut, Maximize, MapPin, ArrowRight } from "lucide-react";
import { Button } from "./button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select";
import labels from "../i18n/translations/world-map.json";

interface Area {
  mapId: number;
  name: string;
  file: string;
  width: number;
  height: number;
  gateways: { id: number; x: number; y: number }[];
  spawns: { name: string; lvl: number; pos: number[][] }[];
}

interface WorldMapProps {
  areas: Area[] | undefined;
  npcName: string;
  level?: number | null;
  selected?: number;
  onSelect: (mapId: number) => void;
  error: boolean;
  retry: () => void;
  checked?: ReadonlySet<number>;
  checkedMap?: boolean;
  positions?: Array<{ id: string; x: number; y: number; name: string }>;
  details?: ReactNode;
  toolbar?: ReactNode;
  className?: string;
}

export function WorldMap({
  areas,
  npcName,
  level,
  selected,
  onSelect,
  error,
  retry,
  checked,
  checkedMap,
  positions,
  details,
  toolbar,
  className,
}: WorldMapProps) {
  const [zoom, setZoom] = useState(1);
  const [failed, setFailed] = useState<string>();
  const active = areas?.find((area) => area.mapId === selected) ?? areas?.[0];

  if (error)
    return (
      <div role="alert">
        {labels.error}{" "}
        <Button size="sm" onClick={retry}>
          {labels.retry}
        </Button>
      </div>
    );

  if (!areas || !active)
    return (
      <p role="status" className="p-3 text-sm text-muted-foreground">
        {areas ? labels.empty : labels.loading}
      </p>
    );

  const points = active.spawns
    .filter(
      (s) =>
        s.name === npcName &&
        (level === undefined || level === null || s.lvl === level),
    )
    .flatMap((s) => s.pos);

  const links = areas.filter((a) =>
    active.gateways.some((g) => g.id === a.mapId),
  );

  const names = new Map(links.map((m) => [m.mapId, m.name]));

  const gates = active.gateways.flatMap((g) => {
    const name = names.get(g.id);

    return name ? [{ ...g, name }] : [];
  });

  const hasImage = Boolean(active.file) && failed !== active.file;

  return (
    <section
      aria-label={labels.title}
      className={cn("flex min-w-0 flex-col gap-2 text-sm", className)}
    >
      <div className="flex flex-wrap items-center gap-2">
        {toolbar ?? (
          <Select
            items={areas.map((area) => ({
              value: area.mapId,
              label: area.name,
            }))}
            value={active.mapId}
            onValueChange={(mapId) => {
              if (mapId !== null) onSelect(mapId);
            }}
          >
            <SelectTrigger
              size="sm"
              aria-label={labels.map}
              className="min-w-0 flex-1"
            >
              <SelectValue className="min-w-0 truncate" />
            </SelectTrigger>
            <SelectContent>
              {areas.map((area) => (
                <SelectItem key={area.mapId} value={area.mapId}>
                  {area.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {hasImage && (
          <>
            <Button
              size="sm"
              variant="outline"
              aria-label={labels.zoomOut}
              disabled={zoom <= 1}
              onClick={() => setZoom(zoom / 2)}
            >
              <ZoomOut />
            </Button>
            <Button
              size="sm"
              variant="outline"
              aria-label={labels.fit}
              onClick={() => setZoom(1)}
            >
              <Maximize />
              {zoom}×
            </Button>
            <Button
              size="sm"
              variant="outline"
              aria-label={labels.zoomIn}
              disabled={zoom >= 8}
              onClick={() => setZoom(zoom * 2)}
            >
              <ZoomIn />
            </Button>
          </>
        )}
      </div>
      {!hasImage ? (
        <p role="status">{labels.imageMissing}</p>
      ) : (
        <div
          className="focus-ring-inset max-h-[50dvh] overflow-auto rounded-md bg-muted"
          tabIndex={0}
          role="region"
          aria-label={active.name}
        >
          <div
            className="relative mx-auto"
            style={{
              width: `calc(min(100%, 50dvh * ${active.width / active.height}) * ${zoom})`,
              aspectRatio: active.width + "/" + active.height,
            }}
          >
            <img
              className="absolute inset-0 size-full"
              alt={active.name}
              referrerPolicy="no-referrer"
              loading="lazy"
              decoding="async"
              src={
                "https://micc.garmory-cdn.cloud/obrazki/miasta/" + active.file
              }
              onError={() => setFailed(active.file)}
            />
            {gates.map(({ id, x, y, name }, i) => (
              <button
                type="button"
                key={i}
                title={name + " (" + x + ", " + y + ")"}
                aria-label={name + " (" + x + ", " + y + ")"}
                onClick={() => onSelect(id)}
                className="focus-ring absolute flex size-6 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-background shadow-sm"
                style={{
                  left: ((x + 0.5) / active.width) * 100 + "%",
                  top: ((y + 0.5) / active.height) * 100 + "%",
                }}
              >
                <ArrowRight className="size-4" />
              </button>
            ))}
            {positions?.map(({ id, x, y, name }) => (
              <span
                key={id}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded bg-background px-1 text-xs text-foreground"
                style={{
                  left: ((x + 0.5) / active.width) * 100 + "%",
                  top: ((y + 0.5) / active.height) * 100 + "%",
                }}
              >
                {name}
              </span>
            ))}
            {points.map(([x, y]) =>
              x !== undefined && y !== undefined ? (
                <span
                  key={x + "," + y}
                  title={x + ", " + y}
                  className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-background p-0.5 shadow-sm"
                  style={{
                    left: ((x + 0.5) / active.width) * 100 + "%",
                    top: ((y + 0.5) / active.height) * 100 + "%",
                  }}
                >
                  <MapPin
                    aria-hidden
                    className={
                      checkedMap || checked?.has(eventSpotId(x, y))
                        ? "size-4 text-signal-ready"
                        : "size-4 text-signal-alert"
                    }
                  />
                </span>
              ) : null,
            )}
          </div>
        </div>
      )}
      {details}
      <p className="text-xs font-medium">
        {points.length ? labels.spawns : labels.none}
      </p>
      <ul className="flex flex-wrap gap-2 text-xs tabular-nums">
        {points.map(([x, y]) => (
          <li className="rounded bg-muted px-1.5 py-1" key={x + "," + y}>
            {x}, {y}
            {x !== undefined &&
            y !== undefined &&
            (checkedMap || checked?.has(eventSpotId(x, y)))
              ? " · " + labels.checked
              : ""}
          </li>
        ))}
      </ul>
      {links.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-xs text-muted-foreground">{labels.exits}</span>
          {links.map((area) => (
            <Button
              key={area.mapId}
              size="sm"
              variant="ghost"
              onClick={() => onSelect(area.mapId)}
            >
              <ArrowRight />
              {area.name}
            </Button>
          ))}
        </div>
      )}
    </section>
  );
}

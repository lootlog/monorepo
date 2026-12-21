import { eventSpotId } from "@lootlog/domain/event-route";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  updateEventSpots,
  type WorldMapObservation,
} from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import { Textarea } from "@lootlog/ui/components/textarea";
import type { EventMap } from "@/lib/api/event-types";
import { invalidateEventMapStructureQueries } from "../../hooks/mutations/invalidate-event-queries";

function parsePoints(text: string, width: number, height: number) {
  const rows = text.trim().split(/\n/u);

  if (rows.length > 64) return null;
  const result: number[][] = [];
  const seen = new Set<number>();

  for (const row of rows) {
    const match = /^\s*(\d{1,4})\s*[,]\s*(\d{1,4})\s*$/u.exec(row);

    if (!match) return null;
    const x = Number(match[1]);
    const y = Number(match[2]);
    const key = eventSpotId(x, y);

    if (x >= width || y >= height || seen.has(key)) return null;
    seen.add(key);
    result.push([x, y]);
  }

  return result;
}

export function EventSpotEditor({
  guildId,
  eventId,
  map,
  area,
}: {
  guildId: string;
  eventId: string;
  map: EventMap;
  area?: WorldMapObservation;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const previous = map.spotOverrides ?? null;
  const initial = previous ?? area?.spawns.flatMap((s) => s.pos) ?? [];

  const [text, setText] = useState(() =>
    initial.map((pair) => pair.join(", ")).join("\n"),
  );

  const points = parsePoints(text, area?.width ?? 1024, area?.height ?? 1024);

  const edit = useMutation({
    mutationFn: (spotOverrides: number[][] | null) =>
      updateEventSpots(
        { guildId, eventId, mapId: map.id },
        { spotOverrides, expectedSpotOverrides: previous },
      ),
    onSuccess: () =>
      invalidateEventMapStructureQueries(queryClient, guildId, eventId),
  });

  const saving = edit.isPending ? edit.variables : undefined;

  return (
    <details className="border-t p-3 text-sm">
      <summary className="focus-ring cursor-pointer font-medium">
        {t("events.atlas.override", { map: map.mapName })} ·{" "}
        {t(previous ? "events.atlas.custom" : "events.atlas.catalog")}
      </summary>
      <p className="my-2 text-muted-foreground">{t("events.atlas.spotHint")}</p>
      <Textarea
        value={text}
        rows={4}
        maxLength={1024}
        onChange={(event) => setText(event.currentTarget.value)}
        aria-label={t("events.atlas.spotList")}
        aria-invalid={Boolean(text && !points)}
      />
      {text && !points && (
        <p className="mt-1 text-sm text-destructive" role="alert">
          {t("events.atlas.spotInvalid")}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          size="sm"
          loading={Boolean(saving?.length)}
          disabled={edit.isPending || !points}
          onClick={() => points && edit.mutate(points)}
        >
          {t("events.atlas.spotSave")}
        </Button>
        <Button
          size="sm"
          variant="outline"
          loading={saving?.length === 0}
          disabled={edit.isPending}
          onClick={() => edit.mutate([])}
        >
          {t("events.atlas.spotExclude")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          loading={saving === null}
          disabled={edit.isPending || previous === null}
          onClick={() => edit.mutate(null)}
        >
          {t("events.atlas.spotRestore")}
        </Button>
      </div>
      {edit.isError && (
        <p className="mt-1 text-sm text-destructive" role="alert">
          {t("events.atlas.spotError")}
        </p>
      )}
    </details>
  );
}

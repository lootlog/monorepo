import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { getFixedT } from "@/i18n/translation";

const t = getFixedT("events");

const MAPS_PER_PAGE = 50;

export function EventMapPages<Row>({
  rows,
  next,
  children,
}: {
  rows: Row[];
  next: number | undefined;
  children: (row: Row) => ReactNode;
}) {
  const viewport = useRef<HTMLDivElement>(null);

  const [selection, setSelection] = useState<{
    page: number;
    next: number | undefined;
  }>();

  if (selection && selection.next !== next) setSelection(undefined);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- keep the current patrol destination visible in the list viewport
  useLayoutEffect(() => {
    if (next !== undefined && viewport.current) viewport.current.scrollTop = 0;
  }, [next]);

  const count = rows.length;
  const pages = Math.ceil(count / MAPS_PER_PAGE);
  const page = Math.min(selection?.page ?? 0, Math.max(0, pages - 1));
  const start = page * MAPS_PER_PAGE;
  const visible = pages > 1 ? rows.slice(start, start + MAPS_PER_PAGE) : rows;

  return (
    <>
      <ScrollArea ref={viewport} className="ll:flex-1 ll:min-h-0" key={page}>
        {visible.map(children)}
      </ScrollArea>
      {pages > 1 && (
        <div className="ll:flex ll:shrink-0 ll:justify-center ll:gap-1 ll:items-center ll:tabular-nums">
          <Button
            variant="quiet"
            size="icon-xs"
            aria-label={t("previousMaps")}
            disabled={page === 0}
            onClick={() => setSelection({ page: page - 1, next })}
          >
            <ChevronLeft />
          </Button>
          <span>
            {t("mapPage", {
              from: start + 1,
              to: start + visible.length,
              count,
            })}
          </span>
          <Button
            variant="quiet"
            size="icon-xs"
            aria-label={t("nextMaps")}
            disabled={page + 1 === pages}
            onClick={() => setSelection({ page: page + 1, next })}
          >
            <ChevronRight />
          </Button>
        </div>
      )}
    </>
  );
}

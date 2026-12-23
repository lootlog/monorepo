import { type ReactNode, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { getFixedT } from "@/i18n/translation";

const t = getFixedT("events");

const MAPS_PER_PAGE = 50;

export function EventMapPages<Row>({
  rows,
  children,
}: {
  rows: Row[];
  children: (row: Row) => ReactNode;
}) {
  const [selected, setSelected] = useState(0);

  const count = rows.length;
  const pages = Math.ceil(count / MAPS_PER_PAGE);
  const page = Math.min(selected, Math.max(0, pages - 1));
  const start = page * MAPS_PER_PAGE;
  const visible = pages > 1 ? rows.slice(start, start + MAPS_PER_PAGE) : rows;

  return (
    <>
      <ScrollArea className="ll:flex-1 ll:min-h-0" key={page}>
        {visible.map(children)}
      </ScrollArea>
      {pages > 1 && (
        <div className="ll:flex ll:shrink-0 ll:justify-center ll:gap-1 ll:items-center ll:tabular-nums">
          <Button
            variant="quiet"
            size="icon-xs"
            aria-label={t("previousMaps")}
            disabled={page === 0}
            onClick={() => setSelected(page - 1)}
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
            onClick={() => setSelected(page + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      )}
    </>
  );
}

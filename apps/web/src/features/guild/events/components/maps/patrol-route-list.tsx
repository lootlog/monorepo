import { Button } from "@lootlog/ui/components/button";
import { ArrowUp, ArrowDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { moveEventRouteItem } from "@lootlog/domain/event-route";

type Props = {
  items: { id: number; label: string; disabled?: boolean }[];
  onOrder: (ids: number[]) => void;
  selected?: number;
  onSelect?: (id: number) => void;
  title: string;
};

export function PatrolRouteList({
  items,
  onOrder,
  onSelect,
  selected,
  title,
}: Props) {
  const { t } = useTranslation();
  const ids = items.map((item) => item.id);

  if (!items.length) return null;

  return (
    <div className="min-w-0">
      <h4 className="wrap-anywhere pb-2 text-xs font-semibold text-muted-foreground">
        {title}
      </h4>
      <ol className="max-h-64 divide-y overflow-y-auto overscroll-contain rounded-lg border">
        {items.map(({ id, label, disabled }, index) => (
          <li
            key={id}
            className="flex items-center gap-2 py-1 px-2 data-[current=true]:bg-accent"
            data-current={selected === id}
          >
            <span className="text-xs tabular-nums text-muted-foreground">
              {index + 1}.
            </span>
            {onSelect ? (
              <button
                className="focus-ring-inset min-h-8 min-w-0 flex-1 cursor-pointer wrap-anywhere text-start hover:underline aria-[current=step]:font-semibold disabled:cursor-default disabled:text-muted-foreground disabled:no-underline"
                type="button"
                disabled={disabled}
                aria-current={selected === id ? "step" : undefined}
                onClick={() => onSelect(id)}
              >
                {label}
                {disabled && " · " + t("events.atlas.missing")}
              </button>
            ) : (
              <span className="min-w-0 flex-1 tabular-nums wrap-anywhere">
                {label}
              </span>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("events.atlas.up", { name: label })}
              disabled={!index}
              onClick={() => onOrder(moveEventRouteItem(ids, id, -1))}
            >
              <ArrowUp />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("events.atlas.down", { name: label })}
              disabled={index === items.length - 1}
              onClick={() => onOrder(moveEventRouteItem(ids, id, 1))}
            >
              <ArrowDown />
            </Button>
          </li>
        ))}
      </ol>
    </div>
  );
}

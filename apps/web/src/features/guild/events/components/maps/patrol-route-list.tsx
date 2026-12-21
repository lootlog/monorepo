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
      <h3 className="pb-2 font-medium">{title}</h3>
      <ol className="max-h-64 overflow-auto divide-y">
        {items.map(({ id, label, disabled }, index) => (
          <li key={id} className="flex items-center gap-1 py-1">
            <span className="text-xs tabular-nums text-muted-foreground">
              {index + 1}.
            </span>
            {onSelect ? (
              <button
                className="focus-ring min-h-8 flex-1 text-start aria-current:font-semibold"
                type="button"
                disabled={disabled}
                aria-current={selected === id ? "step" : undefined}
                onClick={() => onSelect(id)}
              >
                {label}
                {disabled && " · " + t("events.atlas.missing")}
              </button>
            ) : (
              <span className="flex-1">{label}</span>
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

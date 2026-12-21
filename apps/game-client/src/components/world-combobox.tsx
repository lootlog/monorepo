import { difference, intersection, upperFirst } from "es-toolkit";
import { cn } from "cn";
import { useTranslation } from "@/i18n/translation";
import { Combobox } from "@/components/ui/combobox";

export type WorldOption = { value: string; label: string };

export type WorldGroup = { value: string; label: string; items: WorldOption[] };

export const toWorldOption = (world: string): WorldOption => ({
  value: world,
  label: upperFirst(world),
});

export const getRecentWorldGroups = (
  worlds: ReadonlyArray<string>,
  recent: ReadonlyArray<string>,
  labels: { recent: string; rest: string },
): WorldGroup[] => {
  const recentWorlds = intersection(recent, worlds);

  return [
    { value: "recent", label: labels.recent, items: recentWorlds },
    {
      value: "rest",
      label: labels.rest,
      items: difference(worlds, recentWorlds),
    },
  ].flatMap(({ items, ...group }) =>
    items.length > 0 ? [{ ...group, items: items.map(toWorldOption) }] : [],
  );
};

type WorldComboboxProps = {
  groups: WorldGroup[];
  value: string | undefined;
  onValueChange: (value: string) => void;
  placeholder: string;
  disabled?: boolean;
  className?: string;
  variant?: "default" | "strip";
};

export const WorldCombobox = ({
  groups,
  value,
  onValueChange,
  placeholder,
  disabled = false,
  className,
  variant = "default",
}: WorldComboboxProps) => {
  const { t } = useTranslation("common");

  return (
    <Combobox
      groups={groups}
      value={value}
      onValueChange={onValueChange}
      placeholder={placeholder}
      searchPlaceholder={t("worldSelector.searchPlaceholder")}
      emptyLabel={t("worldSelector.empty")}
      aria-label={t("worldSelector.placeholder")}
      disabled={disabled}
      size="sm"
      variant={variant}
      className={cn(variant === "default" && "ll:mb-1", className)}
    />
  );
};

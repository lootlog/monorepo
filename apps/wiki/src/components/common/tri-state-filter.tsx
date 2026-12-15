import { AnimatedToggleGroup } from "@lootlog/ui/components/animated-toggle-group";
import { t } from "@/i18n/messages";

type TriStateFilterProps<Hidden extends string, Only extends string> = {
  label: string;
  value: string;
  hidden: Hidden;
  only: Only;
  onChange: (value: "" | Hidden | Only) => void;
  note?: string;
};

const ANY = "any";

export const FILTER_ROW_CLASS =
  "grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-2 gap-y-1.5";

export function TriStateFilter<Hidden extends string, Only extends string>({
  label,
  value,
  hidden,
  only,
  onChange,
  note,
}: TriStateFilterProps<Hidden, Only>) {
  const isLocked = note !== undefined;

  const selected = isLocked
    ? ANY
    : value === hidden
      ? hidden
      : value === only
        ? only
        : ANY;

  return (
    <div className={FILTER_ROW_CLASS}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <AnimatedToggleGroup
        size="sm"
        label={label}
        value={selected}
        onValueChange={(next) => onChange(next === ANY ? "" : next)}
        options={[
          { value: ANY, label: t("filters.triState.any") },
          {
            value: hidden,
            label: t("filters.triState.hide"),
            disabled: isLocked,
          },
          {
            value: only,
            label: t("filters.triState.only"),
            disabled: isLocked,
          },
        ]}
        className="w-full [&_button]:px-1 [&_button]:text-xs"
      />
      {note ? (
        <p className="col-span-2 text-xs text-muted-foreground/80">{note}</p>
      ) : null}
    </div>
  );
}

import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import { Button } from "@lootlog/ui/components/button";
import { CalculatorNumberField } from "@/components/calculators/calculator-number-field";
import { SettingGroup } from "@/components/common/setting-group";
import { t } from "@/i18n/messages";
import {
  hasOpponentCounts,
  type OpponentCounts,
} from "@/lib/build-finder/build-settings";

const MAX_COUNT = 999999;

type BuildOpponentCountsProps = {
  counts: OpponentCounts | undefined;
  onChange: (counts: OpponentCounts | undefined) => void;
  disabled: boolean;
};

export function BuildOpponentCounts({
  counts,
  onChange,
  disabled,
}: BuildOpponentCountsProps) {
  const selected = PROFESSION_SHORTNAMES.filter(
    (profession) => (counts?.[profession] ?? 0) > 0,
  );

  return (
    <SettingGroup title={t("buildFinder.counts.title")}>
      <fieldset
        disabled={disabled}
        className="flex min-w-0 flex-col gap-3 py-3"
      >
        <legend className="sr-only">{t("buildFinder.counts.title")}</legend>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">
            {t("buildFinder.counts.focus")}
          </span>
          <div className="flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="xs"
              variant={selected.length ? "outline" : "default"}
              aria-pressed={!selected.length}
              onClick={() => onChange(undefined)}
            >
              {t("buildFinder.counts.all")}
            </Button>
            {PROFESSION_SHORTNAMES.map((profession) => {
              const active =
                selected.length === 1 && selected[0] === profession;

              return (
                <Button
                  key={profession}
                  type="button"
                  size="xs"
                  variant={active ? "default" : "outline"}
                  aria-pressed={active}
                  onClick={() => onChange({ [profession]: 1 })}
                >
                  {t(`filters.professions.${profession}`)}
                </Button>
              );
            })}
          </div>
        </div>
        <p className="max-w-prose text-xs text-pretty text-muted-foreground">
          {t("buildFinder.counts.hint")}
        </p>
        <div className="grid grid-cols-2 gap-3 @xl:grid-cols-3">
          {PROFESSION_SHORTNAMES.map((profession) => (
            <CalculatorNumberField
              key={profession}
              label={t(`filters.professions.${profession}`)}
              min={0}
              max={MAX_COUNT}
              value={String(counts?.[profession] ?? "")}
              onChange={(value) => {
                const next = { ...counts };

                if (value === "") delete next[profession];
                else
                  next[profession] = Math.min(
                    MAX_COUNT,
                    Math.max(0, Math.trunc(Number(value))),
                  );

                onChange(next);
              }}
            />
          ))}
        </div>
        <span className="text-xs text-muted-foreground">
          {t(
            hasOpponentCounts(counts)
              ? "buildFinder.counts.weighted"
              : "buildFinder.counts.equal",
          )}
        </span>
      </fieldset>
    </SettingGroup>
  );
}

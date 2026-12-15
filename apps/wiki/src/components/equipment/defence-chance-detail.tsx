import { formatDecimal } from "@lootlog/domain/locale";
import { Hint } from "@/components/common/hint";
import { t } from "@/i18n/messages";
import { MAX_EVADE_OR_BLOCK_CHANCE } from "@/lib/character-stats";

type DefenceChanceDetailProps = {
  kind: "evade" | "block";
  chance: number;
  beforeCap: number;
};

export function DefenceChanceDetail({
  kind,
  chance,
  beforeCap,
}: DefenceChanceDetailProps) {
  const overflow = beforeCap - MAX_EVADE_OR_BLOCK_CHANCE;

  return (
    <>
      <span>{` (${formatDecimal(chance)}%)`}</span>
      <Hint
        className="max-w-72 text-pretty"
        label={
          <span className="flex flex-col gap-1">
            <span>
              {t(`setStats.defenceChance.${kind}`, {
                cap: MAX_EVADE_OR_BLOCK_CHANCE,
              })}
            </span>
            {overflow > 0 ? (
              <span className="font-semibold">
                {t("setStats.defenceChance.overflow", {
                  value: formatDecimal(Math.round(overflow * 100) / 100),
                })}
              </span>
            ) : null}
          </span>
        }
      >
        <button
          type="button"
          aria-label={t(`setStats.defenceChance.${kind}Label`)}
          className="-my-1 ml-0.5 cursor-help rounded-sm px-0.5 align-super text-[0.6875rem] font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          *
        </button>
      </Hint>
    </>
  );
}

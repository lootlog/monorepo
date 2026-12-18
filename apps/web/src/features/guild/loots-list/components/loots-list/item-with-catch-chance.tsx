import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { formatCatchChance } from "./format-catch-chance";

export const ItemWithCatchChance = ({
  chance,
  children,
}: {
  chance: number | undefined;
  children: ReactNode;
}) => {
  const { t } = useTranslation();

  if (chance === undefined) return children;

  const formatted = formatCatchChance(chance);

  return (
    <div className="flex flex-col items-center gap-0.5">
      {children}
      <span
        title={t("loots.list.catchChanceHint")}
        className="text-2xs font-medium leading-none tabular-nums text-muted-foreground"
      >
        <span className="sr-only">
          {t("loots.list.catchChanceLabel", { chance: formatted })}
        </span>
        <span aria-hidden="true">{formatted}</span>
      </span>
    </div>
  );
};

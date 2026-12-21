import type { ReactNode } from "react";
import { useTranslation } from "@/i18n/translation";

type UnderBagTimersHeaderProps = {
  actions: ReactNode;
};

export const UnderBagTimersHeader = ({
  actions,
}: UnderBagTimersHeaderProps) => {
  const { t } = useTranslation("timers");

  return (
    <div className="ll:-mt-1 ll:grid ll:h-7 ll:shrink-0 ll:grid-cols-[1fr_auto_1fr] ll:items-center ll:gap-1">
      <div className="ll:flex ll:items-center ll:justify-self-start">
        {actions}
      </div>
      <p className="ll:min-w-0 ll:truncate ll:text-center ll:text-xs ll:font-semibold ll:leading-none ll:tracking-wide ll:text-foreground">
        {t("underBag.title")}
      </p>
      <div aria-hidden="true" />
    </div>
  );
};

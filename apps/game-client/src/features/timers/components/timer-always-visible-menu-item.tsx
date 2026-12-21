import { ContextMenuItem } from "@/components/ui/context-menu";
import { Eye, EyeOff } from "lucide-react";
import type { FC } from "react";
import { useTranslation } from "@/i18n/translation";

type TimerAlwaysVisibleMenuItemProps = {
  active: boolean;
  onToggle: () => void;
};

export const TimerAlwaysVisibleMenuItem: FC<
  TimerAlwaysVisibleMenuItemProps
> = ({ active, onToggle }) => {
  const { t } = useTranslation("timers");
  const Icon = active ? EyeOff : Eye;

  return (
    <ContextMenuItem
      onClick={onToggle}
      data-active={active}
      className="ll:text-foreground ll:data-[active=true]:bg-primary ll:data-[active=true]:text-primary-foreground ll:data-[active=true]:data-[highlighted]:bg-primary/90 ll:data-[active=true]:hover:bg-primary/90 ll:data-[active=true]:focus-visible:bg-primary/90"
    >
      <Icon className="ll:h-4 ll:w-4 ll:mr-2" />
      {active ? t("contextMenu.hideAlways") : t("contextMenu.showAlways")}
    </ContextMenuItem>
  );
};

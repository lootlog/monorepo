import { ContextMenuItem } from "@/components/ui/context-menu";
import { Eye, EyeOff, Globe, Pin, PinOff } from "lucide-react";
import type { FC } from "react";
import { useTranslation } from "@/i18n/translation";

const ICON_CLASS_NAME = "ll:h-4 ll:w-4 ll:mr-2";

const TOGGLE_ITEM_CLASS_NAME =
  "ll:text-foreground ll:data-[active=true]:bg-primary ll:data-[active=true]:text-primary-foreground ll:data-[active=true]:data-[highlighted]:bg-primary/90 ll:data-[active=true]:hover:bg-primary/90 ll:data-[active=true]:focus-visible:bg-primary/90";

export type TimerVisibilityMenuItemsProps = {
  isPinned: boolean;
  isHidden: boolean;
  onPin: () => void;
  onPinAll: () => void;
  onUnpinAll: () => void;
  onHide: () => void;
  onHideAll: () => void;
  onShow: () => void;
  onShowAll: () => void;
};

export const TimerVisibilityMenuItems: FC<TimerVisibilityMenuItemsProps> = ({
  isPinned,
  isHidden,
  onPin,
  onPinAll,
  onUnpinAll,
  onHide,
  onHideAll,
  onShow,
  onShowAll,
}) => {
  const { t } = useTranslation("timers");
  const PinIcon = isPinned ? PinOff : Pin;
  const VisibilityIcon = isHidden ? Eye : EyeOff;

  return (
    <>
      <ContextMenuItem
        onClick={onPin}
        data-active={isPinned}
        className={TOGGLE_ITEM_CLASS_NAME}
      >
        <PinIcon className={ICON_CLASS_NAME} />
        {isPinned ? t("contextMenu.unpin") : t("contextMenu.pin")}
      </ContextMenuItem>
      <ContextMenuItem
        onClick={isPinned ? onUnpinAll : onPinAll}
        className="ll:text-foreground"
      >
        <Globe className={ICON_CLASS_NAME} />
        {isPinned ? t("contextMenu.unpinAll") : t("contextMenu.pinAll")}
      </ContextMenuItem>
      <ContextMenuItem
        onClick={isHidden ? onShow : onHide}
        data-active={isHidden}
        className={TOGGLE_ITEM_CLASS_NAME}
      >
        <VisibilityIcon className={ICON_CLASS_NAME} />
        {isHidden ? t("contextMenu.show") : t("contextMenu.hide")}
      </ContextMenuItem>
      <ContextMenuItem
        onClick={isHidden ? onShowAll : onHideAll}
        className="ll:text-foreground"
      >
        <Globe className={ICON_CLASS_NAME} />
        {isHidden ? t("contextMenu.showAll") : t("contextMenu.hideAll")}
      </ContextMenuItem>
    </>
  );
};

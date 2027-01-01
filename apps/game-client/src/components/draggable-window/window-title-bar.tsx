import { nextWindowOpacity, OPACITY_LEVELS } from "./next-window-opacity";
import { WindowTitle } from "./window-title";
import type { FC } from "react";
import { Blend, Lock, Unlock, X } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import type { WindowOpacity } from "@/store/windows.store";
import { getFixedT } from "@/i18n/translation";

const t = getFixedT("common");

const ICON_SIZE = 14;

interface WindowTitleBarProps {
  title: string;
  titleAction?: React.ReactNode;
  titleId: string;
  actions?: React.ReactNode;
  closable: boolean;
  opacity: WindowOpacity;
  isLocked: boolean;
  onOpacityChange: (opacity: WindowOpacity) => void;
  onLockToggle: () => void;
  onClose?: () => void;
  onPointerDown?: (event: React.PointerEvent<HTMLDivElement>) => void;
}

export const WindowTitleBar: FC<WindowTitleBarProps> = ({
  title,
  titleId,
  actions,
  titleAction,
  closable,
  opacity,
  isLocked,
  onOpacityChange,
  onLockToggle,
  onClose,
  onPointerDown,
}) => {
  const handleOpacityChange = () => {
    onOpacityChange(nextWindowOpacity(opacity));
  };

  const lockLabel = isLocked
    ? t("windowControls.unlockWindow")
    : t("windowControls.lockWindow");

  return (
    <div
      className="ll:grid ll:h-full ll:shrink-0 ll:grid-cols-[1fr_auto_1fr] ll:items-center ll:gap-1 ll:px-0.5"
      onPointerDown={onPointerDown}
      style={{ touchAction: "none" }}
    >
      <div
        className="ll:flex ll:items-center ll:justify-self-start"
        data-ll-draggable="false"
      >
        {actions}
      </div>
      <WindowTitle id={titleId} title={title} action={titleAction} />
      <div
        className="ll:flex ll:items-center ll:justify-self-end"
        data-ll-draggable="false"
      >
        <IconButton
          label={t("windowControls.opacityLevel", {
            level: opacity,
            max: OPACITY_LEVELS.length,
          })}
          onClick={handleOpacityChange}
        >
          <Blend size={ICON_SIZE} aria-hidden="true" />
        </IconButton>
        <IconButton label={lockLabel} active={isLocked} onClick={onLockToggle}>
          {isLocked ? (
            <Lock size={ICON_SIZE} aria-hidden="true" />
          ) : (
            <Unlock size={ICON_SIZE} aria-hidden="true" />
          )}
        </IconButton>
        {closable && (
          <IconButton
            label={t("windowControls.closeWindow")}
            onClick={() => onClose?.()}
          >
            <X size={ICON_SIZE} aria-hidden="true" />
          </IconButton>
        )}
      </div>
    </div>
  );
};

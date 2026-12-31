import type { FC } from "react";
import { upperFirst } from "es-toolkit";
import { getFixedT } from "@/i18n/translation";
import { WindowOverlayPanel } from "@/components/draggable-window/window-overlay-panel";
import { useLootlogGuilds } from "@/hooks/use-lootlog-guilds";
import { AddTimerForm } from "./add-timer-form";

const t = getFixedT("timers");

type AddTimerPanelProps = {
  guildId?: string;
  world: string;
  onClose: () => void;
  className?: string;
};

export const AddTimerPanel: FC<AddTimerPanelProps> = ({
  guildId,
  world,
  onClose,
  className,
}) => {
  const { visibleGuilds } = useLootlogGuilds();
  const guildName = visibleGuilds.find((guild) => guild.id === guildId)?.name;

  return (
    <WindowOverlayPanel
      title={t("window.addTitle")}
      subtitle={[upperFirst(world), guildName].filter(Boolean).join(" · ")}
      onClose={onClose}
      className={className}
    >
      <AddTimerForm guildId={guildId} world={world} onClose={onClose} />
    </WindowOverlayPanel>
  );
};

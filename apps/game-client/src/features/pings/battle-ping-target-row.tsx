import type { FC } from "react";
import { useTranslation } from "@/i18n/translation";
import { Notice } from "@/components/notice";
import { battlePingStore } from "./battle-ping-store";
import { PingBadge } from "./ping-badge";
import { getPingPresentation } from "./ping-presentation";

type BattlePingTargetRowProps = {
  ago: string;
  sender: string | null;
  target: string;
  warriorId: number;
};

export const BattlePingTargetRow: FC<BattlePingTargetRowProps> = ({
  ago,
  sender,
  target,
  warriorId,
}) => {
  const { t } = useTranslation("pings");
  const attack = getPingPresentation("attack");

  return (
    <Notice
      tone="destructive"
      className="ll:flex ll:gap-2"
      onMouseEnter={() => battlePingStore.highlightWarrior(warriorId)}
      onMouseLeave={() => battlePingStore.highlightWarrior(null)}
    >
      <PingBadge icon={attack.icon} size={20} tone={attack.tone} />
      <span className="ll:flex ll:min-w-0 ll:flex-col ll:leading-tight">
        <span className="ll:truncate ll:text-xs ll:font-semibold">
          {target}
        </span>
        <span className="ll:truncate ll:text-[11px] ll:text-muted-foreground">
          {sender === null
            ? t("battle.markedByYou")
            : t("battle.markedBy", { sender })}{" "}
          · {ago}
        </span>
      </span>
    </Notice>
  );
};

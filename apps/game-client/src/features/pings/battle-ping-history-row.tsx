import { ListRow } from "@/components/list-row";
import { cn } from "cn";
import type { FC } from "react";
import { getFixedT } from "@/i18n/translation";
import { battlePingStore } from "./battle-ping-store";
import { PingBadge } from "./ping-badge";
import {
  PING_TONES,
  type PingIconName,
  type PingTone,
} from "./ping-presentation";

const t = getFixedT("pings");

type BattlePingHistoryRowProps = {
  ago: string;
  dead: boolean;
  forMe: boolean;
  icon: PingIconName;
  label: string;
  onField: boolean;
  sender: string;
  target: string | null;
  tone: PingTone;
  warriorId: number;
};

export const BattlePingHistoryRow: FC<BattlePingHistoryRowProps> = ({
  ago,
  dead,
  forMe,
  icon,
  label,
  onField,
  sender,
  target,
  tone,
  warriorId,
}) => {
  return (
    <li
      className={cn("ll:flex", { "ll:opacity-55": !onField })}
      onMouseEnter={() => battlePingStore.highlightWarrior(warriorId)}
      onMouseLeave={() => battlePingStore.highlightWarrior(null)}
    >
      <ListRow
        className="ll:gap-1.5 ll:py-1 ll:font-normal"
        fill={forMe ? `${PING_TONES.gold.glow}1f` : undefined}
      >
        <PingBadge icon={icon} size={18} tone={tone} />
        <span className="ll:flex ll:min-w-0 ll:flex-1 ll:flex-col ll:leading-tight">
          <span className="ll:flex ll:items-baseline ll:gap-1.5">
            <span
              className="ll:min-w-0 ll:flex-1 ll:truncate ll:text-xs ll:font-semibold"
              style={{ color: PING_TONES[tone].glow }}
            >
              {label}
            </span>
            <span className="ll:shrink-0 ll:text-[11px] ll:tabular-nums ll:text-muted-foreground">
              {ago}
            </span>
          </span>
          <span className="ll:truncate ll:text-[11px] ll:text-foreground/80">
            <span className="ll:font-semibold ll:text-foreground">
              {sender}
            </span>
            {forMe && target !== null ? (
              <>
                {" → "}
                <span
                  className="ll:font-semibold"
                  style={{ color: PING_TONES.gold.glow }}
                >
                  {t("battle.you")}
                </span>
              </>
            ) : null}
            {!forMe && target !== null ? (
              <>
                {" → "}
                <span className={cn({ "ll:line-through": dead })}>
                  {target}
                </span>
              </>
            ) : null}
            {dead ? ` · ${t("battle.dead")}` : null}
          </span>
        </span>
      </ListRow>
    </li>
  );
};

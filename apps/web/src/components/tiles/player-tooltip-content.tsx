import { IdentityCard } from "./identity-card";
import { formatLevel, getShortnameByProf } from "@lootlog/domain/profession";
import type { FC } from "react";

type PlayerTooltipContentProps = {
  name?: string;
  lvl?: number;
  prof?: string;
};

export const PlayerTooltipContent: FC<PlayerTooltipContentProps> = ({
  name,
  lvl,
  prof,
}) => (
  <IdentityCard
    kind="player"
    name={name}
    profession={
      prof && (getShortnameByProf(prof.toUpperCase()) ?? prof.toLowerCase())
    }
    detail={lvl !== undefined ? formatLevel(lvl, prof) : undefined}
  />
);

import { AccessRequirement } from "@lootlog/domain/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";

export const useLootPermissions = () => {
  const { data: accessPolicy } = useGuildPermissions();

  return {
    canArchive: accessPolicy?.allows(Capability.LOOTLOG_LOOTS_ARCHIVE) ?? false,
    canDraw: accessPolicy?.allowsAny(AccessRequirement.DRAW_LOOTS) ?? false,
  };
};

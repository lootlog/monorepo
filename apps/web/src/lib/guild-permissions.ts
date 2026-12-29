import { Capability } from "@lootlog/schema/permissions";
import type { AccessPolicy } from "@lootlog/domain/access-policy";

export const canManageGuild = (accessPolicy: AccessPolicy | undefined) =>
  accessPolicy?.allows(Capability.ADMIN) ?? false;

export const canViewMemberLocations = (access: AccessPolicy | undefined) =>
  Boolean(
    access?.allows(Capability.LOOTLOG_ONLINE_PLAYERS_READ) &&
    access.allows(Capability.LOOTLOG_PRESENCE_LOCATION_READ),
  );

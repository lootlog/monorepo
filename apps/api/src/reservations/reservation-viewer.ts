import {
  AccessRequirement,
  createAccessPolicy,
} from "@lootlog/domain/access-policy";
import type { Capability as PermissionValue } from "@lootlog/schema/permissions";

export type ReservationViewerContext = {
  guildId: string;
  userId: string;
  discordId: string;
  permissions: PermissionValue[];
};

export function canModerateReservations(
  context: ReservationViewerContext,
): boolean {
  return createAccessPolicy({ capabilities: context.permissions }).allowsAny(
    AccessRequirement.MODERATE,
  );
}

export const reservationViewer = (context: ReservationViewerContext) => ({
  guildId: context.guildId,
  userId: context.userId,
  canModerateCurrentGuild: canModerateReservations(context),
});

import {
  AccessRequirement,
  type AccessPolicy,
} from "@lootlog/domain/access-policy";
import { Capability } from "@lootlog/schema/permissions";

export const canManageEvent = (accessPolicy: AccessPolicy | undefined) =>
  accessPolicy?.allowsAny(AccessRequirement.MANAGE_EVENTS) ?? false;

export const canJoinEvent = (accessPolicy: AccessPolicy | undefined) =>
  accessPolicy?.allows(Capability.LOOTLOG_EVENTS_WRITE) ?? false;

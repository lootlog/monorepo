import { isEventPublished } from "./event-activity";
import {
  AccessRequirement,
  type AccessPolicy,
} from "@lootlog/domain/access-policy";
import { Capability } from "@lootlog/schema/permissions";

export const getEventOperationPolicy = (
  policy: AccessPolicy | undefined,
  status: string | undefined,
) => (isEventPublished(status) ? policy : undefined);

export const canManageEvent = (accessPolicy: AccessPolicy | undefined) =>
  accessPolicy?.allowsAny(AccessRequirement.MANAGE_EVENTS) ?? false;

export const canJoinEvent = (accessPolicy: AccessPolicy | undefined) =>
  accessPolicy?.allows(Capability.LOOTLOG_EVENTS_WRITE) ?? false;

export const canAdjustPoints = (policy: AccessPolicy | undefined) =>
  policy?.allowsAny(AccessRequirement.MANAGE_EVENT_POINTS) ?? false;

export const canReadPointHistory = (policy: AccessPolicy | undefined) =>
  policy?.allowsAny(AccessRequirement.ADMINISTER) ?? false;

export const canConfigureScoring = (policy: AccessPolicy | undefined) =>
  policy?.allowsAny(AccessRequirement.MANAGE_EVENT_SCORING) ?? false;

export const canRemoveEvent = (policy: AccessPolicy | undefined) =>
  policy?.allowsAny(AccessRequirement.DELETE_EVENTS) ?? false;

export const canManageAssignments = (policy: AccessPolicy | undefined) =>
  policy?.allowsAny(AccessRequirement.MANAGE_EVENT_ASSIGNMENTS) ?? false;

export const canManageWindows = (policy: AccessPolicy | undefined) =>
  policy?.allowsAny(AccessRequirement.MANAGE_EVENT_WINDOWS) ?? false;

export const canSettleWindows = (policy: AccessPolicy | undefined) =>
  policy?.allowsAny(AccessRequirement.SETTLE_EVENT_WINDOWS) ?? false;

export const canUpdateSharedTimer = (policy: AccessPolicy | undefined) =>
  Boolean(
    policy?.allows(Capability.LOOTLOG_MANAGE) ||
    (policy?.allows(Capability.LOOTLOG_TIMERS_WRITE) &&
      policy.allows(Capability.LOOTLOG_TIMERS_RESET)),
  );

export const canReadMemberActivity = (
  policy: AccessPolicy | undefined,
  self: boolean,
) => self || canAdjustPoints(policy) || canConfigureScoring(policy);

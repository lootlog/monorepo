import { Schema } from "effect";

export const ORGANIZATION_ANNOUNCEMENT_MAX_LENGTH = 500;

export const OrganizationAnnouncementText = Schema.String.check(
  Schema.isTrimmed(),
  Schema.isMinLength(1),
  Schema.isMaxLength(ORGANIZATION_ANNOUNCEMENT_MAX_LENGTH),
);

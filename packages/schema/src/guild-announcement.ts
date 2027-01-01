import { Schema } from "effect";

export const GUILD_ANNOUNCEMENT_MAX_LENGTH = 500;

export const GuildAnnouncementText = Schema.String.check(
  Schema.isTrimmed(),
  Schema.isMinLength(1),
  Schema.isMaxLength(GUILD_ANNOUNCEMENT_MAX_LENGTH),
);

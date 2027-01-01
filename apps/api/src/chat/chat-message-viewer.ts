import type { Capability } from "@lootlog/schema/permissions";
import type { roleTable } from "#src/database/drizzle/guild.schema";

type Role = typeof roleTable.$inferSelect;

export type ChatMessageViewer = {
  readonly discordId: string;
  readonly permissions: ReadonlyArray<Capability>;
  readonly roles: ReadonlyArray<Role>;
};

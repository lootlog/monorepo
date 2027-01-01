import type { AccessPolicySnapshot } from "@lootlog/protocol/realtime/access-policy";

export const indexPolicyGuilds = ({
  organizations: guilds,
}: AccessPolicySnapshot) =>
  new Map(guilds.map((guild) => [guild.organizationId, guild]));

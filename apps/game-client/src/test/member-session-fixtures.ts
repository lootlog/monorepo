import { createTestGuild } from "./guild-fixtures";

export const MEMBER_GUILD = createTestGuild("guild-1", "Test guild", {
  ownerId: "discord-1",
});

export const MEMBER_SESSION = {
  user: {
    id: "user",
    discordId: "discord-1",
    name: "Tester",
    email: "member@example.test",
    emailVerified: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  session: {
    id: "session",
    userId: "user",
    expiresAt: "2099-01-01T00:00:00.000Z",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
};

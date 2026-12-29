import { Capability } from "@lootlog/schema/permissions";
import { getGetGuildPermissionsQueryKey } from "@lootlog/client/main";
import { QueryClient } from "@tanstack/react-query";
import { loadGuildSettings } from "./router/guild-settings-loader";
import { describe, expect, it, onTestFinished } from "vitest";
import { canManageGuild } from "./guild-permissions";

describe("Organization management access", () => {
  it.each([Capability.ADMIN, Capability.OWNER])(
    "grants %s access to settings only in the authorized Organization",
    async (capability) => {
      const queryClient = new QueryClient();

      onTestFinished(() => queryClient.clear());
      queryClient.setQueryData(
        getGetGuildPermissionsQueryKey({ guildId: "a" }),
        [capability],
      );
      queryClient.setQueryData(
        getGetGuildPermissionsQueryKey({ guildId: "b" }),
        [Capability.LOOTLOG_LOOTS_READ],
      );

      const open = (guildId: string) =>
        loadGuildSettings({
          abortController: new AbortController(),
          context: { queryClient },
          params: { guildId },
          preload: false,
        });

      await expect(open("a")).resolves.toBeNull();
      await expect(open("b")).rejects.toMatchObject({ status: 403 });
    },
  );

  it("hides management actions until a policy is available", () => {
    expect(canManageGuild(undefined)).toBe(false);
  });
});

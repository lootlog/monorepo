// @vitest-environment happy-dom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RealtimeRequestError } from "@lootlog/client/realtime";
import { createTestGateway } from "@/lib/testing/gateway";
import { GuildPresence } from "@/lib/guild-presence";
import { loadAuthenticatedTranslations } from "@/i18n/config";
import { GuildPresenceStatus } from "./guild-presence-status";

await loadAuthenticatedTranslations();

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it.each([
  new Error("timeout"),
  new RealtimeRequestError(
    "COMMAND_REJECTED",
    "guild access denied",
    false,
    undefined,
    "organization-access-denied",
  ),
])("allows presence recovery after %s", async (error) => {
  const gateway = createTestGateway();
  gateway.request.mockRejectedValueOnce(error).mockResolvedValueOnce({
    organizationId: "guild",
    revision: 1,
    presences: [],
  });
  render(<GuildPresenceStatus guildId="guild" />, {
    wrapper: gateway.wrapper,
  });

  const notice = await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Spróbuj ponownie" }));
  await waitFor(() =>
    expect(
      GuildPresence.for(gateway.socket, "guild").getSnapshot().status,
    ).toBe("ready"),
  );
  expect(notice.isConnected).toBe(false);
});

it("offers manual fetch recovery only after the gateway is connected and joined", async () => {
  const options = { connected: false, joined: false };
  const gateway = createTestGateway(options);
  gateway.request
    .mockRejectedValueOnce(new Error("timeout"))
    .mockResolvedValueOnce({
      organizationId: "guild",
      revision: 1,
      presences: [],
    });

  const { rerender } = render(<GuildPresenceStatus guildId="guild" />, {
    wrapper: gateway.wrapper,
  });

  expect(screen.queryByRole("button", { name: "Spróbuj ponownie" })).toBeNull();
  expect(gateway.request).not.toHaveBeenCalled();
  options.connected = true;
  rerender(<GuildPresenceStatus guildId="guild" />);
  expect(screen.queryByRole("button", { name: "Spróbuj ponownie" })).toBeNull();
  expect(gateway.request).not.toHaveBeenCalled();
  options.joined = true;
  rerender(<GuildPresenceStatus guildId="guild" />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Spróbuj ponownie" }),
  );
  await waitFor(() =>
    expect(
      GuildPresence.for(gateway.socket, "guild").getSnapshot().status,
    ).toBe("ready"),
  );
});

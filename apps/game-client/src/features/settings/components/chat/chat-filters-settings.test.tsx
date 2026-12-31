import type { SettingsDocuments } from "@/lib/settings-persistence/settings-documents";
import { QueryClientProvider } from "@tanstack/react-query";
import { getCurrentSettingsDocumentsQueryKey } from "@/lib/settings-persistence/settings-patch-client";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createGuildPreferencesTest } from "@/test/guild-preferences-test";
import { ChatFiltersSettings } from "./chat-filters-settings";

let harness: ReturnType<typeof createGuildPreferencesTest>;

const patchRequest = vi.fn<typeof fetch>();

const settingsDocuments: SettingsDocuments = {
  domains: {
    chat: {
      effective: { hiddenNpcTypes: ["TITAN"] },
      layers: [],
      sources: {},
      schemaVersion: 1,
    },
  },
};

describe("ChatFiltersSettings", () => {
  beforeEach(() => {
    harness = createGuildPreferencesTest();
    harness.setPreferences({ userId: "user-1" });
    harness.queryClient.setQueryData(
      getCurrentSettingsDocumentsQueryKey(),
      settingsDocuments,
    );
    patchRequest
      .mockReset()
      .mockResolvedValue(Response.json(settingsDocuments));
    harness.request.mockImplementation(patchRequest);
  });

  it("shows hidden ranks as disabled and persists a toggle", async () => {
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={harness.queryClient}>
        <ChatFiltersSettings />
      </QueryClientProvider>,
    );
    expect(screen.getByRole("switch", { name: "Tytan" })).not.toBeChecked();
    expect(screen.getByRole("switch", { name: "Heros" })).toBeChecked();

    await user.click(screen.getByRole("switch", { name: "Elita II" }));

    await waitFor(() => {
      expect(patchRequest.mock.calls[0]?.[1]?.body).toBe(
        JSON.stringify({
          operations: [
            {
              domain: "chat",
              scope: { type: "USER", id: "user-1" },
              set: { hiddenNpcTypes: ["ELITE2", "TITAN"] },
              unset: [],
              expectedUpdatedAt: null,
            },
          ],
          context: {},
        }),
      );
    });
  });

  it("stores the organization announcements toggle for the Discord account, not the game account", async () => {
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={harness.queryClient}>
        <ChatFiltersSettings />
      </QueryClientProvider>,
    );

    await user.click(
      screen.getByRole("switch", { name: "Pokazuj ogłoszenia organizacji" }),
    );

    await waitFor(() => {
      expect(patchRequest.mock.calls[0]?.[1]?.body).toBe(
        JSON.stringify({
          operations: [
            {
              domain: "chat",
              scope: { type: "USER", id: "user-1" },
              set: { showOrganizationAnnouncements: false },
              unset: [],
            },
          ],
          context: {},
        }),
      );
    });
  });
});

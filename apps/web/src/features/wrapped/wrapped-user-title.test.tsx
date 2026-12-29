// @vitest-environment happy-dom

import { queryClient } from "@/lib/query-client";
import { initializeTestTranslations } from "@/lib/testing/i18n";
import { configureApiClients } from "@lootlog/client/transport";
import { focusManager, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { expect, it, onTestFinished } from "vitest";
import { WrappedUserTitle } from "./wrapped-user-title";

await initializeTestTranslations({ "wrappedTitles.sponsor": "Sponsor ekipy" });

it("hides a cached title when Wrapped is disabled while the tab is away", async () => {
  let features = ["wrapped"];
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.test",
        fetch: async (url) =>
          Response.json(
            String(url).endsWith("/features")
              ? { features }
              : { title: "sponsor" },
          ),
      },
    }),
  );
  onTestFinished(() => {
    cleanup();
    queryClient.clear();
    focusManager.setFocused(undefined);
  });

  render(
    <QueryClientProvider client={queryClient}>
      <WrappedUserTitle />
    </QueryClientProvider>,
  );
  await screen.findByText("Sponsor ekipy");

  focusManager.setFocused(false);
  features = [];
  focusManager.setFocused(true);

  await waitFor(() => expect(screen.queryByText("Sponsor ekipy")).toBeNull());
});

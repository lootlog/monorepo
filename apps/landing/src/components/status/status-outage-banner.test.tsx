import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { StatusOutageBanner } from "./status-outage-banner";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("links to the current environment during an outage after hydration and clears the alert on recovery", async () => {
  const client = new QueryClient();
  const i18n = createInstance();
  await i18n.init({ lng: "pl", resources: {} });
  let overall = "major_outage";
  const requests: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    requests.push(url);

    return Response.json({
      overall,
      updatedAt: "2026-12-01T10:00:00Z",
      stale: false,
      services: [],
      history: [],
      incidents: [],
      activeIncident: null,
    });
  });

  const tree = (
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <StatusOutageBanner />
      </QueryClientProvider>
    </I18nextProvider>
  );

  const container = document.body.appendChild(document.createElement("div"));
  container.innerHTML = renderToString(tree);
  expect(requests).toEqual([]);
  render(tree, { container, hydrate: true });
  const link = await screen.findByRole("link");
  expect(link.getAttribute("href")).toBe("https://dev-status.lootlog.pl");
  expect(requests).toEqual(["https://dev-status.lootlog.pl/api/status"]);
  overall = "operational";
  await client.refetchQueries();
  await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
  expect(screen.queryByRole("link")).toBeNull();
  client.clear();
});

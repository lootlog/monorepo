// @vitest-environment happy-dom

import { initializeTestTranslations } from "@/lib/testing/i18n";
import { configureApiClients } from "@lootlog/client/transport";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { HeroManageDialog } from "./hero-manage-dialog";

await initializeTestTranslations();

afterEach(cleanup);

it("preserves hero edits across query refreshes and initializes new editing sessions", async () => {
  const client = new QueryClient();
  const onOpenChange = vi.fn();
  const requests: Request[] = [];

  const hero = {
    id: "hero-1",
    npcId: 1,
    npcName: "Heros",
    npcLvl: null,
    npcIcon: null,
    guardMode: "AUTOMATIC" as const,
  };

  onTestFinished(() => client.clear());
  onTestFinished(
    configureApiClients({
      main: {
        baseUrl: "https://api.test",
        fetch: async (input, init) => {
          requests.push(new Request(input, init));

          return new Response(null, { status: 204 });
        },
      },
    }),
  );

  const dialog = (
    open: boolean,
    currentHero: typeof hero,
    canScore = false,
    windowId = "active",
  ) => (
    <QueryClientProvider client={client}>
      {open && (
        <HeroManageDialog
          key={currentHero.id}
          open={open}
          onOpenChange={onOpenChange}
          guildId="guild-1"
          eventId="event-1"
          canScore={canScore}
          windowId={windowId}
          hero={currentHero}
        />
      )}
    </QueryClientProvider>
  );

  const view = render(dialog(true, hero));
  expect(screen.queryByText("events.guard.applyNow")).toBeNull();
  fireEvent.change(screen.getByLabelText("events.createDialog.heroIdLabel"), {
    target: { value: "42" },
  });
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: "Corrected hero" },
  });

  const refreshedHero = { ...hero, npcName: "Updated server name" };
  view.rerender(dialog(true, refreshedHero));
  expect(
    screen.getByLabelText("events.createDialog.heroIdLabel"),
  ).toHaveProperty("value", "42");
  expect(screen.getByRole("textbox")).toHaveProperty("value", "Corrected hero");
  fireEvent.click(screen.getByRole("button", { name: "common.save" }));
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));

  expect(requests).toHaveLength(1);
  const request = requests[0];

  if (!request) throw new Error("Expected a hero update request");
  expect(new URL(request.url).pathname).toBe(
    "/guilds/guild-1/events/event-1/heroes/hero-1",
  );
  expect(await request.json()).toMatchObject({
    guardMode: "AUTOMATIC",
    npcId: 42,
    npcName: "Corrected hero",
  });

  view.rerender(dialog(false, refreshedHero));
  view.rerender(dialog(true, refreshedHero));
  await waitFor(() => {
    expect(
      screen.getByLabelText("events.createDialog.heroIdLabel"),
    ).toHaveProperty("value", "1");
    expect(screen.getByRole("textbox")).toHaveProperty(
      "value",
      "Updated server name",
    );
  });

  view.rerender(dialog(true, refreshedHero, true));

  const apply = () =>
    screen.getByRole("checkbox", { name: "events.guard.applyNow" });

  expect(apply().getAttribute("aria-checked")).toBe("false");
  fireEvent.click(apply());
  expect(apply().getAttribute("aria-checked")).toBe("true");
  view.rerender(dialog(true, refreshedHero, true, "replacement"));
  expect(apply().getAttribute("aria-checked")).toBe("false");
  fireEvent.click(apply());
  fireEvent.change(screen.getByLabelText("events.guard.pointsMultiplier"), {
    target: { value: "0.02" },
  });
  fireEvent.click(screen.getByRole("button", { name: "common.save" }));
  await waitFor(() => expect(requests).toHaveLength(2));
  expect(await requests[1]?.json()).toMatchObject({
    applyScoringToWindowId: "replacement",
    pointsMultiplier: 0.02,
  });
  view.rerender(
    dialog(true, {
      id: "hero-2",
      npcId: 2,
      npcName: "Other hero",
      npcLvl: null,
      npcIcon: null,
      guardMode: "AUTOMATIC",
    }),
  );
  await waitFor(() => {
    expect(
      screen.getByLabelText("events.createDialog.heroIdLabel"),
    ).toHaveProperty("value", "2");
    expect(screen.getByRole("textbox")).toHaveProperty("value", "Other hero");
  });
});

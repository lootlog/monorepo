import { configureApiClients } from "@lootlog/client/transport";
import type { GuildResponseDto } from "@lootlog/client/main";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
// @vitest-environment happy-dom

import { initializeTestTranslations } from "@/lib/testing/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { ReservationsSettingsForm } from "./reservations-settings-form";

await initializeTestTranslations({
  "settings.reservations.fields.minDuration.label": "Minimalna długość",
  "settings.reservations.fields.maxDuration.label": "Maksymalna długość",
  "settings.reservations.validation.minGreaterThanMax":
    "Minimalna długość nie może być większa niż maksymalna.",
  "settings.reservations.validation.range":
    "Podaj liczbę całkowitą od {{min}} do {{max}}.",
  "settings.reservations.validation.rangeStep":
    "Podaj wielokrotność {{step}} od {{min}} do {{max}}.",
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const guild = {
  id: "guild-1",
  name: "Guild",
  ownerId: "owner",
  publicStatsCardEnabled: false,
  reservationMaxDurationMinutes: 120,
  reservationMinDurationMinutes: 30,
  reservationTimeGranularityMinutes: 15,
  reservationMaxAdvanceDays: 7,
  reservationActiveLimitPerSpot: 1,
  lootDrawExcludedNpcTypes: [],
} satisfies GuildResponseDto;

const renderForm = async () => {
  const save = vi.fn(() => Promise.resolve(Response.json(guild)));

  onTestFinished(
    configureApiClients({ main: { baseUrl: "https://api.test", fetch: save } }),
  );

  const root = createRootRoute();

  const settings = createRoute({
    getParentRoute: () => root,
    path: "$guildId/settings",
    component: () => <ReservationsSettingsForm guild={guild} />,
  });

  const router = createRouter({
    routeTree: root.addChildren([settings]),
    history: createMemoryHistory({ initialEntries: ["/guild-1/settings"] }),
    defaultPendingMinMs: 0,
  });

  await router.load();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  const field = async (name: string) =>
    screen.findByRole<HTMLInputElement>("spinbutton", { name });

  const submit = async () =>
    fireEvent.click(await screen.findByRole("button", { name: "common.save" }));

  return { field, submit, save };
};

it("explains in Polish why a minimum above the maximum cannot be saved", async () => {
  const { field, submit, save } = await renderForm();

  fireEvent.change(await field("Minimalna długość"), {
    target: { value: "150" },
  });
  await submit();

  await screen.findByText(
    "Minimalna długość nie może być większa niż maksymalna.",
  );
  expect(save).not.toHaveBeenCalled();
});

it("keeps a cleared number field empty and asks for a value in range", async () => {
  const { field, submit, save } = await renderForm();
  const maximum = await field("Maksymalna długość");

  fireEvent.change(maximum, { target: { value: "" } });
  await submit();

  await screen.findByText("Podaj wielokrotność 5 od 30 do 720.");
  expect(maximum.value).toBe("");
  expect(save).not.toHaveBeenCalled();
});

it.each(["725", "182"])(
  "explains in Polish why a maximum duration of %s minutes cannot be saved",
  async (value) => {
    const { field, submit, save } = await renderForm();

    fireEvent.change(await field("Maksymalna długość"), {
      target: { value },
    });
    await submit();

    await screen.findByText("Podaj wielokrotność 5 od 30 do 720.");
    expect(save).not.toHaveBeenCalled();
  },
);

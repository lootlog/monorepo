import { RouterProvider } from "@tanstack/react-router";
import { createOrganizationTestRouter } from "@/lib/testing/router";
// @vitest-environment happy-dom

import { initializeTestTranslations } from "@/lib/testing/i18n";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { EventMap, EventMapLocation } from "@/lib/api/event-types";
import { EventMapGrid } from "./event-map-grid";

await initializeTestTranslations();

const eventMap: EventMap = {
  id: "map-1",
  mapId: 2310,
  mapName: "Moczary Rybiego Oka",
  locationId: "location-1",
  assignedMembers: [],
};

const location: EventMapLocation = {
  id: "location-1",
  name: "Mazury",
  order: 0,
  maps: [eventMap],
};

describe("EventMapGrid location sections", () => {
  afterEach(cleanup);

  it("hides collapsed map rows without unmounting them", async () => {
    const router = createOrganizationTestRouter(
      <EventMapGrid locations={[location]} maps={[]} vertical />,
    );

    await router.load();
    render(<RouterProvider router={router} />);

    const locationToggle = screen.getByRole("button", { name: /Mazury/ });
    const mapRow = screen.getByText("Moczary Rybiego Oka");

    fireEvent.click(locationToggle);

    expect(mapRow.isConnected).toBe(true);
    await waitFor(() => expect(mapRow.closest("[hidden]")).not.toBeNull());

    fireEvent.click(locationToggle);

    expect(screen.getByText("Moczary Rybiego Oka")).toBe(mapRow);
    expect(mapRow.closest("[hidden]")).toBeNull();
  });
});

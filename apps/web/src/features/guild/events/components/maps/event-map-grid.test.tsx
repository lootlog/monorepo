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
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAccessPolicy } from "@lootlog/domain/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import type { EventMap, EventMapLocation } from "@/lib/api/event-types";
import { createMemberDirectoryTestWrapper } from "@/lib/testing/member-directory";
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

const occupancy = {
  now: 0,
  occupancyOf: () => ({ state: "EMPTY" as const }),
};

describe("EventMapGrid location sections", () => {
  afterEach(cleanup);

  it("hides collapsed map rows without unmounting them", async () => {
    const router = createOrganizationTestRouter(
      <EventMapGrid
        {...occupancy}
        actions={{ assign: vi.fn(), leave: vi.fn() }}
        locations={[location]}
        maps={[]}
        vertical
      />,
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

  it("signs up for a whole location at once and keeps the maps that failed selected", async () => {
    const taken = { ...eventMap, id: "map-2", mapName: "Zajęta" };

    const mine = {
      ...eventMap,
      id: "map-3",
      mapName: "Moja",
      assignedMembers: [{ id: 7, userId: "user-7", name: "Ja", avatar: null }],
    };

    const assign = vi.fn(async () => [taken.id]);

    const router = createOrganizationTestRouter(
      <EventMapGrid
        {...occupancy}
        accessPolicy={createAccessPolicy({
          capabilities: [Capability.LOOTLOG_EVENTS_WRITE],
        })}
        actions={{ assign, leave: vi.fn() }}
        currentMemberId={7}
        locations={[{ ...location, maps: [eventMap, taken, mine] }]}
        maps={[]}
      />,
    );

    await router.load();
    render(<RouterProvider router={router} />, {
      wrapper: await createMemberDirectoryTestWrapper(),
    });

    fireEvent.click(
      screen.getByRole("checkbox", { name: "events.maps.selection.location" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "events.maps.selection.join" }),
    );

    expect(assign).toHaveBeenCalledWith([eventMap.id, taken.id]);
    await waitFor(() =>
      expect(
        screen
          .getAllByRole("checkbox", { name: "events.maps.selection.map" })
          .map((checkbox) => checkbox.getAttribute("aria-checked")),
      ).toEqual(["false", "true", "false"]),
    );
  });
});

// @vitest-environment happy-dom

import { initializeTestTranslations } from "@/lib/testing/i18n";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemberDirectoryTestWrapper } from "@/lib/testing/member-directory";
import type { EventMap } from "@/lib/api/event-types";
import { MapCard } from "./map-card";

await initializeTestTranslations();

const wrapper = await createMemberDirectoryTestWrapper();

const createMap = (assignedToCurrentMember: boolean): EventMap => ({
  id: "map-1",
  mapId: 2354,
  mapName: "Sala Mroźnych Szeptów",
  locationId: "location-1",
  assignedMembers: assignedToCurrentMember
    ? [
        {
          id: 8112,
          userId: "user-1",
          name: "Wild",
          avatar: null,
        },
      ]
    : [],
});

const renderMapCard = ({
  assignedToCurrentMember = false,
  assignedMembers,
  assignmentDisabled = false,
  assignmentCap,
  canJoin = true,
  onSelfAssignClick = vi.fn(async () => []),
  onSelfUnassignClick = vi.fn(async () => []),
}: {
  assignedToCurrentMember?: boolean;
  assignedMembers?: EventMap["assignedMembers"];
  assignmentDisabled?: boolean;
  assignmentCap?: number;
  canJoin?: boolean;
  onSelfAssignClick?: (mapId: string) => Promise<readonly string[]>;
  onSelfUnassignClick?: (mapId: string) => Promise<readonly string[]>;
} = {}) => {
  const map = {
    ...createMap(assignedToCurrentMember),
    ...(assignedMembers && { assignedMembers }),
  };

  render(
    <MapCard
      map={map}
      occupancy={{ state: "EMPTY" }}
      now={0}
      canManage={false}
      canJoin={canJoin}
      currentMemberId={8112}
      presenceData={new Map()}
      assignmentDisabled={assignmentDisabled}
      assignmentCap={assignmentCap}
      onSelfAssignClick={onSelfAssignClick}
      onSelfUnassignClick={onSelfUnassignClick}
      windowStatus="OPEN"
    />,
    { wrapper },
  );

  return { map, onSelfAssignClick, onSelfUnassignClick };
};

describe("MapCard interactions", () => {
  it("keeps the assignment action busy and blocks row activation until completion", async () => {
    let finish = (_failed: string[]) => {};

    const pending = new Promise<string[]>((resolve) => {
      finish = resolve;
    });

    const onSelfAssignClick = vi.fn(() => pending);
    renderMapCard({ onSelfAssignClick });

    const button = screen.getByRole("button", {
      name: "events.maps.assignSelf",
    });

    fireEvent.click(button);
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.hasAttribute("disabled")).toBe(true);
    fireEvent.doubleClick(screen.getByText("Sala Mroźnych Szeptów"));
    expect(onSelfAssignClick).toHaveBeenCalledOnce();
    await act(async () => {
      finish([]);
      await pending;
    });
    expect(button.hasAttribute("disabled")).toBe(false);
  });

  afterEach(cleanup);

  it("offers no self-assignment to a member who cannot join events", () => {
    const onSelfAssignClick = vi.fn(async () => []);
    renderMapCard({ canJoin: false, onSelfAssignClick });

    fireEvent.doubleClick(screen.getByText("Sala Mroźnych Szeptów"));

    expect(
      screen.queryByRole("button", { name: "events.maps.assignSelf" }),
    ).toBeNull();
    expect(onSelfAssignClick).not.toHaveBeenCalled();
  });

  it("assigns the current member by double-clicking the map row", () => {
    const onSelfAssignClick = vi.fn(async () => []);
    renderMapCard({ onSelfAssignClick });

    fireEvent.doubleClick(screen.getByText("Sala Mroźnych Szeptów"));

    expect(onSelfAssignClick).toHaveBeenCalledOnce();
    expect(onSelfAssignClick).toHaveBeenCalledWith("map-1");
  });

  it("unassigns the current member by double-clicking the map row", () => {
    const onSelfUnassignClick = vi.fn(async () => []);
    renderMapCard({ assignedToCurrentMember: true, onSelfUnassignClick });

    fireEvent.doubleClick(screen.getByText("Sala Mroźnych Szeptów"));

    expect(onSelfUnassignClick).toHaveBeenCalledOnce();
    expect(onSelfUnassignClick).toHaveBeenCalledWith("map-1");
  });

  it("does not change assignment by double-click when assignments are disabled", () => {
    const onSelfAssignClick = vi.fn(async () => []);
    renderMapCard({ assignmentDisabled: true, onSelfAssignClick });

    fireEvent.doubleClick(screen.getByText("Sala Mroźnych Szeptów"));

    expect(onSelfAssignClick).not.toHaveBeenCalled();
  });

  it("blocks signing up for a full map but still lets its guard leave after signups close", () => {
    const guard = { id: 1, userId: "other", name: "Kora", avatar: null };
    const onSelfAssignClick = vi.fn(async () => []);
    renderMapCard({
      assignedMembers: [guard],
      assignmentCap: 1,
      onSelfAssignClick,
    });
    fireEvent.doubleClick(screen.getByText("Sala Mroźnych Szeptów"));
    expect(onSelfAssignClick).not.toHaveBeenCalled();
    cleanup();

    const onSelfUnassignClick = vi.fn(async () => []);
    renderMapCard({
      assignedToCurrentMember: true,
      assignmentCap: 1,
      assignmentDisabled: true,
      onSelfUnassignClick,
    });
    fireEvent.doubleClick(screen.getByText("Sala Mroźnych Szeptów"));
    expect(onSelfUnassignClick).toHaveBeenCalledWith("map-1");
  });

  it("does not trigger the row action by double-clicking an action icon", () => {
    const onSelfAssignClick = vi.fn(async () => []);
    renderMapCard({ onSelfAssignClick });

    fireEvent.doubleClick(
      screen.getByRole("button", { name: "events.maps.assignSelf" }),
    );

    expect(onSelfAssignClick).not.toHaveBeenCalled();
  });
});

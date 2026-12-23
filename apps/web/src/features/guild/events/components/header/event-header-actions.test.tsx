// @vitest-environment happy-dom

import { createEventOverview } from "@/lib/testing/event";
import { initializeTestTranslations } from "@/lib/testing/i18n";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EventHeaderActions } from "./event-header-actions";

const i18n = await initializeTestTranslations();

const renderActions = ({
  canManage,
  canDeleteEvent,
  pinnedAfterEnd = false,
  upcoming = false,
}: {
  canManage: boolean;
  canDeleteEvent: boolean;
  pinnedAfterEnd?: boolean;
  upcoming?: boolean;
}) => {
  const handlers = {
    togglePin: vi.fn(),
    navigateToEventEdit: vi.fn(),
    navigateToRules: vi.fn(),
    openEventStatusDialog: vi.fn(),
    setDeleteDialogOpen: vi.fn(),
  };

  render(
    <EventHeaderActions
      t={i18n.t}
      event={createEventOverview()}
      eventId="event-1"
      canScore={false}
      changeStatus={vi.fn()}
      saveAsTemplate={vi.fn()}
      isPinPending={() => false}
      eventIsPinned={pinnedAfterEnd}
      pinActionLabel={pinnedAfterEnd ? "events.unpinEvent" : "events.pinEvent"}
      isEventActive={!pinnedAfterEnd && !upcoming}
      isEventEnded={pinnedAfterEnd}
      canManage={canManage}
      canDeleteEvent={canDeleteEvent}
      isUpdatePending={false}
      isDeletePending={false}
      {...handlers}
    />,
  );

  return handlers;
};

describe("EventHeaderActions", () => {
  afterEach(cleanup);

  it("lets a member remove a pin after the event ends", () => {
    const handlers = renderActions({
      canManage: false,
      canDeleteEvent: false,
      pinnedAfterEnd: true,
    });

    fireEvent.click(screen.getByRole("button", { pressed: true }));
    expect(handlers.togglePin).toHaveBeenCalledWith(
      expect.objectContaining({ id: "event-1" }),
    );
  });

  it("offers a regular member only the rules", async () => {
    const handlers = renderActions({ canManage: false, canDeleteEvent: false });

    fireEvent.click(
      screen.getByRole("button", { name: "events.header.manage" }),
    );

    const rules = await screen.findByRole("menuitem", {
      name: "events.tabs.rules",
    });

    expect(screen.getAllByRole("menuitem")).toHaveLength(1);
    fireEvent.click(rules);
    expect(handlers.navigateToRules).toHaveBeenCalledOnce();
  });

  it("lets a deletion-only role request deletion without editing or resuming", async () => {
    const handlers = renderActions({ canManage: false, canDeleteEvent: true });
    fireEvent.click(
      screen.getByRole("button", { name: "events.header.manage" }),
    );
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "events.delete" }),
    );
    expect(handlers.setDeleteDialogOpen).toHaveBeenCalledWith(true);
  });

  it("offers neither ending nor resuming an event that has not started", async () => {
    renderActions({ canManage: true, canDeleteEvent: false, upcoming: true });
    fireEvent.click(
      screen.getByRole("button", { name: "events.header.manage" }),
    );
    await screen.findByRole("menuitem", { name: "events.editButton" });
    expect(screen.queryByRole("menuitem", { name: "events.end" })).toBeNull();
    expect(
      screen.queryByRole("menuitem", { name: "events.resume" }),
    ).toBeNull();
  });

  it("lets a manager edit and end without granting deletion", async () => {
    const handlers = renderActions({ canManage: true, canDeleteEvent: false });

    const openMenu = () =>
      fireEvent.click(
        screen.getByRole("button", { name: "events.header.manage" }),
      );

    openMenu();

    const edit = await screen.findByRole("menuitem", {
      name: "events.editButton",
    });

    expect(
      screen.queryByRole("menuitem", { name: "events.delete" }),
    ).toBeNull();

    fireEvent.click(edit);
    openMenu();
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "events.end" }),
    );

    expect(handlers.navigateToEventEdit).toHaveBeenCalledOnce();
    expect(handlers.openEventStatusDialog).toHaveBeenCalledOnce();
  });
});

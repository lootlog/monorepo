import { createOrganizationTestWrapper } from "@/lib/testing/router";
import { ImmediateIntersectionObserver } from "@/lib/testing/intersection-observer";
// @vitest-environment happy-dom

import { initializeTestTranslations } from "@/lib/testing/i18n";
import type { ReactNode } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stubResultsTableViewport } from "@/lib/testing/viewport";

import type { KillHistoryMemberEntry } from "@lootlog/client/main";
import { createHistoryQuery } from "../shared/create-history-query";
import { MemberKillsList } from "./member-kills-list";

await initializeTestTranslations();

const wrapper = await createOrganizationTestWrapper();

const renderList = (ui: ReactNode) => render(ui, { wrapper });

beforeEach(() => stubResultsTableViewport());

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("MemberKillsList", () => {
  it("shows stable loading, error, and empty states", () => {
    const commonProps = {
      allKills: [],
      eventId: "event-1",
      guildId: "guild-1",
      resetKey: "all",
      scrollElement: document.createElement("div"),
    };

    const { rerender } = renderList(
      <MemberKillsList
        {...commonProps}
        query={createHistoryQuery({ isLoading: true })}
      />,
    );

    expect(screen.getByLabelText("events.kills.loading")).toBeTruthy();

    rerender(
      <MemberKillsList
        {...commonProps}
        query={createHistoryQuery({ isError: true })}
      />,
    );
    expect(screen.getByText("events.error")).toBeTruthy();

    rerender(<MemberKillsList {...commonProps} query={createHistoryQuery()} />);
    expect(screen.getByText("events.kills.noKills")).toBeTruthy();
  });

  it("shows kills when data arrives after the loading state", () => {
    const commonProps = {
      eventId: "event-1",
      guildId: "guild-1",
      resetKey: "all",
      scrollElement: document.createElement("div"),
    };

    const { rerender } = renderList(
      <MemberKillsList
        {...commonProps}
        allKills={[]}
        query={createHistoryQuery({ isLoading: true })}
      />,
    );

    rerender(
      <MemberKillsList
        {...commonProps}
        allKills={[createKill()]}
        query={createHistoryQuery()}
      />,
    );

    expect(
      screen.getByRole("link", { name: "events.kills.openKillDetails" }),
    ).toBeTruthy();
  });

  it("keeps the settlement link without offering to reconstruct hidden corrections", () => {
    renderList(
      <MemberKillsList
        allKills={[
          createKill({
            points: 1.75,
            basePoints: 1,
            manualAdjustmentPoints: null,
            trackingDurationSeconds: null,
            trackingDurationPercentage: null,
            bonusBreakdown: null,
          }),
        ]}
        guildId="guild-1"
        eventId="event-1"
        query={createHistoryQuery()}
        resetKey="all"
        scrollElement={document.createElement("div")}
      />,
    );
    expect(screen.getByText("1.75")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "events.kills.openKillDetails" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "events.kills.expandBreakdown" }),
    ).toBeNull();
  });
  it("links to kill details and expands the scoring breakdown separately", () => {
    renderList(
      <MemberKillsList
        allKills={[
          createKill({
            basePoints: 1,
            bonusBreakdown: null,
            manualAdjustmentPoints: 0.25,
            points: 1.5,
            trackingDurationPercentage: 70,
            trackingDurationSeconds: 10_320,
          }),
        ]}
        eventId="event-1"
        guildId="guild-1"
        query={createHistoryQuery()}
        resetKey="all"
        scrollElement={document.createElement("div")}
      />,
    );

    const link = screen.getByRole("link", {
      name: "events.kills.openKillDetails",
    });

    expect(link.getAttribute("href")).toBe(
      "/guild-1/events/event-1/heroes/hero-1/kills/kill-1",
    );
    expect(link.textContent).toContain("Zorin");

    const rowLinks = within(link.closest("tr") ?? document.body).getAllByRole(
      "link",
    );

    expect(rowLinks.length).toBeGreaterThan(1);
    expect(
      rowLinks.every(
        (rowLink) =>
          rowLink.getAttribute("href") ===
          "/guild-1/events/event-1/heroes/hero-1/kills/kill-1",
      ),
    ).toBe(true);
    expect(rowLinks.filter((rowLink) => rowLink.tabIndex === 0)).toEqual([
      link,
    ]);
    expect(screen.getByText("1.5")).toBeTruthy();
    expect(screen.getByLabelText("events.points.modified")).toBeTruthy();
    expect(screen.queryByText("events.kills.manualClose")).toBeNull();
    expect(
      screen.queryByText("events.kills.pointsTooltip.basePoints"),
    ).toBeNull();

    const expandButton = screen.getByRole("button", {
      name: "events.kills.expandBreakdown",
    });

    expect(expandButton.closest("a")).toBeNull();
    expect(
      screen.getByLabelText("events.points.modified").closest("a"),
    ).toBeNull();
    fireEvent.click(expandButton);

    expect(link.getAttribute("href")).toBe(
      "/guild-1/events/event-1/heroes/hero-1/kills/kill-1",
    );

    expect(
      screen
        .getByRole("button", { name: "events.kills.collapseBreakdown" })
        .getAttribute("aria-expanded"),
    ).toBe("true");
    expect(screen.getByText("events.kills.scoringBreakdown")).toBeTruthy();
    expect(screen.getByText("events.kills.manualClose")).toBeTruthy();
    expect(screen.getByText("events.points.modified")).toBeTruthy();
    expect(
      screen.getByText("events.kills.pointsTooltip.basePoints"),
    ).toBeTruthy();
    expect(
      screen.getByText("events.kills.pointsTooltip.bonusTotal"),
    ).toBeTruthy();
    expect(
      screen.getByText("events.kills.pointsTooltip.manualAdjustment"),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "events.kills.collapseBreakdown" }),
    );

    expect(screen.queryByText("events.kills.scoringBreakdown")).toBeNull();
  });

  it("loads the next page when the table loader approaches the viewport", async () => {
    const fetchNextPage = vi.fn();

    vi.stubGlobal("IntersectionObserver", ImmediateIntersectionObserver);

    renderList(
      <MemberKillsList
        allKills={[createKill()]}
        eventId="event-1"
        guildId="guild-1"
        query={createHistoryQuery({ hasNextPage: true, fetchNextPage })}
        resetKey="all"
        scrollElement={document.createElement("div")}
      />,
    );

    await waitFor(() => expect(fetchNextPage).toHaveBeenCalledTimes(1));
  });

  it("preserves loaded member history after a failed page and retries on request", () => {
    const fetchNextPage = vi.fn();
    vi.stubGlobal("IntersectionObserver", ImmediateIntersectionObserver);

    renderList(
      <MemberKillsList
        allKills={[createKill()]}
        eventId="event-1"
        guildId="guild-1"
        scrollElement={document.createElement("div")}
        resetKey="all"
        query={createHistoryQuery({
          isError: true,
          isFetchNextPageError: true,
          hasNextPage: true,
          fetchNextPage,
        })}
      />,
    );

    expect(
      screen.getByRole("link", { name: "events.kills.openKillDetails" }),
    ).toBeTruthy();
    expect(fetchNextPage).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "common.actions.retry" }),
    );
    expect(fetchNextPage).toHaveBeenCalledOnce();
  });
});

function createKill(
  memberPoint: KillHistoryMemberEntry["memberPoint"] = {
    points: 1,
    basePoints: 1,
    manualAdjustmentPoints: 0,
    bonusBreakdown: null,
    trackingDurationSeconds: 60,
    trackingDurationPercentage: 100,
  },
): KillHistoryMemberEntry {
  return {
    heroNpc: {
      id: "hero-1",
      npcIcon: "zorin.gif",
      npcId: 123,
      npcLvl: 100,
      npcName: "Zorin",
    },
    heroNpcId: "hero-1",
    id: "kill-1",
    isManualClose: true,
    killedAt: "2026-07-31T01:27:00.000Z",
    maxSpawnTimeAtKill: "2026-07-31T01:27:00.000Z",
    memberPoint,
    participantCount: 1,
    killNumber: 1,
    minSpawnTimeAtKill: "2026-07-31T01:27:00.000Z",
  };
}

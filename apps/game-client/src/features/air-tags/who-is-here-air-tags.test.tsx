import { Profiler } from "react";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import { createAccessPolicySnapshot } from "@lootlog/protocol/realtime/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import { createOnlinePlayersTest } from "@/test/online-players-fixtures";
import { getSocket } from "@/lib/socket";
import { useGlobalStore } from "@/store/global.store";
import userEvent from "@testing-library/user-event";
import { translate } from "@/i18n/translation";
import type { AirTagTarget } from "@lootlog/schema/air-tag";
import { useOthersStore } from "@/store/others.store";
import {
  setTestRuntimeGame,
  testRuntimeWindow,
} from "@/test/test-runtime-window";
import { airTagReceiveController } from "./air-tag-receive-controller";
import { WhoIsHereAirTags } from "./who-is-here-air-tags";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(fixedNow);
});

afterEach(() => {
  vi.useRealTimers();
});

const target = (overrides: Partial<AirTagTarget>): AirTagTarget => ({
  targetId: "1",
  nickname: "Target",
  relation: 6,
  x: 80,
  y: 80,
  observedAt: fixedNow.getTime(),
  ...overrides,
});

const RED_MAP = { id: 7, name: "Ithan", visibility: 30, pvp: 2 };

beforeEach(() => setTestRuntimeGame({ map: RED_MAP }));

afterEach(() => {
  airTagReceiveController.clear();
  useOthersStore.getState().clearOthers();
  document.body.innerHTML = "";
});

it("lists enemies seen through AirTags under the native players list and starts a private message on click", async () => {
  document.body.innerHTML =
    '<div class="whoishere-window"><div class="scroll-pane"><div class="player-list"></div></div></div>';
  const setPrivateMessageProcedure = vi.fn<(nick: string) => void>();

  testRuntimeWindow.Engine = {
    chatController: {
      getChatInputWrapper: () => ({ setPrivateMessageProcedure }),
    },
  };
  useOthersStore.getState().replaceOthers({
    seen: {
      accountId: "1",
      characterId: "seen",
      icon: "",
      level: 1,
      name: "Seen",
      profession: "w",
    },
  });
  render(<WhoIsHereAirTags />);

  act(() => {
    airTagReceiveController.beginSubscription("request", "aether", 7);
    airTagReceiveController.applySubscriptionAck({
      status: "accepted",
      requestId: "request",
      scopes: [
        {
          guildId: "guild-1",
          world: "aether",
          mapId: 7,
          epochId: "epoch",
          epochStartedAt: 1,
          revision: 1,
          serverTime: fixedNow.getTime(),
          targets: [
            target({ targetId: "hidden", nickname: "Hidden", lvl: 250 }),
            target({ targetId: "seen", nickname: "Seen" }),
            target({ targetId: "left", nickname: "Left", x: 3, y: 4 }),
            target({ targetId: "neutral", nickname: "Neutral", relation: 1 }),
          ],
        },
      ],
    });
  });

  const section = await screen.findByRole("region", {
    name: translate("settings:airTags.whoIsHereTitle"),
  });

  expect(section.closest(".player-list")).toBeNull();
  expect(section.parentElement?.previousElementSibling).toHaveClass(
    "player-list",
  );
  const rows = within(section).getAllByRole("button");
  expect(rows).toHaveLength(1);

  await userEvent.click(rows[0]!);
  expect(setPrivateMessageProcedure).toHaveBeenCalledWith("Hidden");
});

it("does not re-render the section while AirTag updates only move players", async () => {
  document.body.innerHTML =
    '<div class="whoishere-window"><div class="player-list"></div></div>';
  testRuntimeWindow.Engine = { whoIsHere: { isShow: () => true } };
  const commits = vi.fn();
  const enemy = target({ targetId: "hidden", nickname: "Hidden" });

  render(
    <Profiler id="section" onRender={commits}>
      <WhoIsHereAirTags />
    </Profiler>,
  );
  act(() => {
    airTagReceiveController.beginSubscription("request", "aether", 7);
    airTagReceiveController.applySubscriptionAck({
      status: "accepted",
      requestId: "request",
      scopes: [
        {
          guildId: "guild-1",
          world: "aether",
          mapId: 7,
          epochId: "epoch",
          epochStartedAt: 1,
          revision: 1,
          serverTime: fixedNow.getTime(),
          targets: [enemy],
        },
      ],
    });
  });
  await screen.findByRole("button", { name: /Hidden/ });
  commits.mockClear();

  act(() => {
    for (let revision = 2; revision < 30; revision += 1) {
      airTagReceiveController.handleScopeUpdate({
        guildId: "guild-1",
        world: "aether",
        mapId: 7,
        epochId: "epoch",
        epochStartedAt: 1,
        revision,
        targets: [{ ...enemy, x: revision, observedAt: fixedNow.getTime() }],
        removedTargetIds: [],
      });
    }
  });
  await act(() => new Promise((resolve) => requestAnimationFrame(resolve)));

  expect(commits).not.toHaveBeenCalled();
});

it("lists enemies only once the closed window opens", async () => {
  document.body.innerHTML =
    '<div class="whoishere-window" style="display: none"><div class="player-list"></div></div>';

  const whoIsHereWindow =
    document.querySelector<HTMLElement>(".whoishere-window")!;

  testRuntimeWindow.Engine = {
    whoIsHere: { isShow: () => whoIsHereWindow.style.display !== "none" },
  };
  render(<WhoIsHereAirTags />);

  act(() => {
    airTagReceiveController.beginSubscription("request", "aether", 7);
    airTagReceiveController.applySubscriptionAck({
      status: "accepted",
      requestId: "request",
      scopes: [
        {
          guildId: "guild-1",
          world: "aether",
          mapId: 7,
          epochId: "epoch",
          epochStartedAt: 1,
          revision: 1,
          serverTime: fixedNow.getTime(),
          targets: [target({ targetId: "hidden", nickname: "Hidden" })],
        },
      ],
    });
  });
  await act(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  expect(screen.queryByRole("button", { name: /Hidden/ })).toBeNull();

  act(() => {
    whoIsHereWindow.style.display = "block";
  });

  expect(await screen.findByRole("button", { name: /Hidden/ })).toBeVisible();
});

it("hides an online member of the Organization whom another clan's member reports as an enemy", async () => {
  const harness = createOnlinePlayersTest();
  getSocket().connect();
  harness.open();
  await harness.join(
    ["guild-1"],
    createAccessPolicySnapshot(
      [
        {
          guild: { id: "guild-1", ownerId: "owner" },
          roles: [
            {
              permissions: [Capability.LOOTLOG_ONLINE_PLAYERS_READ],
              lvlRangeFrom: 1,
              lvlRangeTo: 300,
            },
          ],
        },
      ],
      "user",
    ),
  );
  setTestRuntimeGame({ world: "alpha", map: RED_MAP });
  useGlobalStore.getState().setSocketState({ joinedGuilds: ["guild-1"] });
  document.body.innerHTML =
    '<div class="whoishere-window"><div class="player-list"></div></div>';
  testRuntimeWindow.Engine = { whoIsHere: { isShow: () => true } };
  render(<WhoIsHereAirTags />);

  act(() => {
    airTagReceiveController.beginSubscription("request", "alpha", 7);
    airTagReceiveController.applySubscriptionAck({
      status: "accepted",
      requestId: "request",
      scopes: [
        {
          guildId: "guild-1",
          world: "alpha",
          mapId: 7,
          epochId: "epoch",
          epochStartedAt: 1,
          revision: 1,
          serverTime: fixedNow.getTime(),
          targets: [
            target({ targetId: "hidden", nickname: "Hidden" }),
            target({ targetId: "10", nickname: "Hero" }),
          ],
        },
      ],
    });
  });

  expect(await screen.findByRole("button", { name: /Hidden/ })).toBeVisible();
  await waitFor(() =>
    expect(harness.fetchPresence).toHaveBeenCalledWith("guild-1", "alpha"),
  );
  await waitFor(() =>
    expect(screen.queryByRole("button", { name: /Hero/ })).toBeNull(),
  );
  expect(screen.getByRole("button", { name: /Hidden/ })).toBeVisible();
  useGlobalStore.getState().setSocketState({ joinedGuilds: [] });
});

it("lists no enemies on a map without full PvP", async () => {
  setTestRuntimeGame({ map: { ...RED_MAP, pvp: 0 } });
  document.body.innerHTML =
    '<div class="whoishere-window"><div class="player-list"></div></div>';
  render(<WhoIsHereAirTags />);

  act(() => {
    airTagReceiveController.beginSubscription("request", "aether", 7);
    airTagReceiveController.applySubscriptionAck({
      status: "accepted",
      requestId: "request",
      scopes: [
        {
          guildId: "guild-1",
          world: "aether",
          mapId: 7,
          epochId: "epoch",
          epochStartedAt: 1,
          revision: 1,
          serverTime: fixedNow.getTime(),
          targets: [target({ targetId: "hidden", nickname: "Hidden" })],
        },
      ],
    });
  });
  await act(() => new Promise((resolve) => requestAnimationFrame(resolve)));

  expect(screen.queryByRole("button", { name: /Hidden/ })).toBeNull();
});

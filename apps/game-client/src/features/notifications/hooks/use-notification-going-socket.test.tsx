import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useSession } from "@/hooks/auth/use-session";
import {
  selectNotificationGoing,
  useNotificationGoingStore,
} from "@/store/notification-going.store";
import { getNpcWorldKey } from "@/store/notifications.store";
import { createRealtimeTest } from "@/test/realtime-test";
import { ownerAccessPolicy } from "@/test/realtime-wire";
import { seedSettingsDocumentValues } from "@/test/settings-documents-fixtures";
import {
  renderRuntimeMessage,
  testRuntimeWindow,
} from "@/test/test-runtime-window";
import { useNotificationGoingSocket } from "./use-notification-going-socket";

afterEach(() => {
  vi.useRealTimers();
  delete testRuntimeWindow.message;
  useNotificationGoingStore.setState({ byNotification: {} });
});

const REPORTER = "user";

const player = (userId: string, nick: string) => ({
  userId,
  characterId: `${userId}-character`,
  nick,
  lvl: 150,
  prof: "w",
  icon: "hero.gif",
});

const going = (
  reporterUserId: string,
  players: ReturnType<typeof player>[],
  guildId = "guild-1",
) => ({
  v: 1 as const,
  type: "notification.going" as const,
  data: {
    organizationId: guildId,
    payload: {
      guildId,
      world: "luvia",
      notificationId: "notification-1",
      reporterUserId,
      npcName: "Orla",
      npcId: 7,
      npc: { type: "TITAN", lvl: 151 },
      going: players,
    },
  },
});

const render = async (discordId: string, show: boolean | "loading" = true) => {
  const test = createRealtimeTest();

  const setReplies = (enabled: boolean) => {
    seedSettingsDocumentValues(test.queryClient, {
      "notifications.presentation": { goingReplies: { show: enabled } },
    });
  };

  if (show !== "loading") setReplies(show);
  const shown: string[] = [];

  testRuntimeWindow.message = (raw) => {
    shown.push(renderRuntimeMessage(raw).rendered.body.textContent ?? "");
  };

  act(() => test.setSessionDiscordId(discordId));

  const view = renderHook(
    () => {
      useNotificationGoingSocket();

      return useSession().data?.user.discordId;
    },
    { wrapper: test.wrapper },
  );

  await waitFor(() => expect(view.result.current).toBe(discordId));
  await test.join(["guild-1", "guild-2"]);
  vi.useFakeTimers();

  return { test, shown, setReplies, unmount: view.unmount };
};

it("reports only the settled answer when a player repeatedly changes their mind", async () => {
  const { test, shown } = await render("reporter");
  const archer = player("a", "Szybka Strzała");
  const mage = player("b", "Lodowy Mag");
  const yes = going(REPORTER, [archer]);
  const no = going(REPORTER, []);

  await test.receive(yes, no, yes);
  vi.advanceTimersByTime(1_000);
  await test.receive(no, yes, going(REPORTER, [archer, mage]), yes);
  vi.advanceTimersByTime(1_000);
  expect(shown).toEqual([]);
  expect(
    selectNotificationGoing(useNotificationGoingStore.getState(), {
      notificationIds: ["notification-1"],
    }),
  ).toEqual([archer]);

  vi.advanceTimersByTime(500);
  expect(shown).toEqual(["Szybka Strzała idzie na Orla"]);
});

it("tells the reporter who goes to their NPC and who takes it back", async () => {
  const { test, shown } = await render("reporter");

  await test.receive(going(REPORTER, [player("a", "Szybka Strzała")]));
  await test.receive(
    going(REPORTER, [player("a", "Szybka Strzała")], "guild-2"),
  );
  await test.receive(
    going(REPORTER, [player("a", "Szybka Strzała"), player("b", "Lodowy Mag")]),
  );
  vi.advanceTimersByTime(1_500);
  await test.receive(going(REPORTER, [player("b", "Lodowy Mag")]));
  await test.receive(going(REPORTER, [], "guild-2"));
  vi.advanceTimersByTime(1_500);

  expect(shown).toEqual([
    "Szybka Strzała idzie na Orla",
    "Lodowy Mag idzie na Orla",
    "Szybka Strzała jednak nie idzie na Orla",
  ]);
});

it.each([
  { reporter: "other-user", show: true },
  { reporter: REPORTER, show: false },
])(
  "keeps the list live without alerting a non-reporter or muted reporter ($reporter, $show)",
  async ({ reporter, show }) => {
    const { test, shown } = await render("member", show);

    await test.receive(going(reporter, [player("a", "Szybka Strzała")]));

    expect(
      useNotificationGoingStore.getState().byNotification["notification-1"]
        ?.byGuild["guild-1"],
    ).toHaveLength(1);
    vi.advanceTimersByTime(1_500);
    expect(shown).toEqual([]);
  },
);

it("uses the preferences that load or change while a reply is pending", async () => {
  const { test, shown, setReplies } = await render("reporter", "loading");
  await test.receive(going(REPORTER, [player("a", "Szybka Strzała")]));
  await act(async () => {
    setReplies(true);
    await vi.advanceTimersByTimeAsync(0);
  });
  vi.advanceTimersByTime(1_500);
  expect(shown).toEqual(["Szybka Strzała idzie na Orla"]);

  await test.receive(going(REPORTER, []));
  await act(async () => {
    setReplies(false);
    await vi.advanceTimersByTimeAsync(0);
  });
  vi.advanceTimersByTime(1_500);
  expect(shown).toHaveLength(1);
});

it("drops pending messages when the listener unmounts", async () => {
  const { test, shown, unmount } = await render("reporter");
  await test.receive(going(REPORTER, [player("a", "Szybka Strzała")]));
  unmount();
  vi.advanceTimersByTime(1_500);
  expect(shown).toEqual([]);
});

it("discards a pending answer if the reporter loses access to the report", async () => {
  const { test, shown } = await render("reporter");
  await test.receive(going(REPORTER, [player("a", "Szybka Strzała")]));
  await test.receive({
    v: 1,
    type: "permissions.updated",
    data: {
      accessPolicy: ownerAccessPolicy(["guild-2"]),
      changes: [],
      organizationIds: ["guild-2"],
      subscriptionScopes: [],
    },
  });
  vi.advanceTimersByTime(1_500);
  expect(shown).toEqual([]);
});

it("lists answers to another report of the same NPC under the row", async () => {
  const { test } = await render("reporter");

  const row = (npcId: number) =>
    selectNotificationGoing(useNotificationGoingStore.getState(), {
      notificationIds: ["notification-2"],
      npcKey: getNpcWorldKey(npcId, "luvia"),
    }).map((player) => player.nick);

  await test.receive(going(REPORTER, [player("a", "Szybka Strzała")]));

  expect(row(7)).toEqual(["Szybka Strzała"]);
  expect(row(8)).toEqual([]);
});

import { decodeEquipmentSet } from "@lootlog/domain/equipment-set";
import { configureApiClients } from "@lootlog/client/transport";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, onTestFinished } from "vitest";
import { useCharacterBuildStore } from "@/store/character-build.store";
import {
  setTestRuntimeGame,
  testRuntimeWindow,
} from "@/test/test-runtime-window";
import { WikiCharacterExportSettings } from "./wiki-character-export-settings";

const HERO_ID = 101;

const heroItem = (tpl: number, cl: number, st: number, own = HERO_ID) => ({
  tpl,
  cl,
  st,
  own,
  loc: "g",
  stat: "lvl=200;rarity=unique",
});

const installHeroItems = () => {
  const items = [
    heroItem(1_001, 1, 5),
    heroItem(1_002, 9, 1),
    heroItem(1_003, 25, 10),
    heroItem(1_004, 8, 0),
    heroItem(1_005, 13, 3, 999),
  ];

  testRuntimeWindow.Engine = {
    hero: { d: { id: HERO_ID } },
    items: {
      fetchLocationItems: (location: string) => (location === "g" ? items : []),
    },
  };
  onTestFinished(() => {
    delete testRuntimeWindow.Engine;
  });
};

const captureSaveRequests = (response: Response) => {
  const requests: {
    method: string;
    path: string;
    body: { name?: unknown; code?: unknown };
  }[] = [];

  const restore = configureApiClients({
    main: {
      baseUrl: "https://api.example.test",
      fetch: async (input, init) => {
        const request = new Request(input, init);

        requests.push({
          method: request.method,
          path: new URL(request.url).pathname,
          body: await request.json(),
        });

        return response;
      },
    },
  });

  onTestFinished(restore);

  return requests;
};

const renderTab = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { mutations: { retry: false } } })
      }
    >
      <WikiCharacterExportSettings />
    </QueryClientProvider>,
  );

describe("WikiCharacterExportSettings", () => {
  beforeEach(() => {
    setTestRuntimeGame();
    installHeroItems();
    useCharacterBuildStore.setState({
      characters: {
        "202:101": {
          skills: { ranks: { "15": 10, "90": 5 }, capturedAt: 1_000 },
          mastery: { actions: [89, -1], repeat: true, capturedAt: 2_000 },
        },
      },
    });
  });

  it("copies a set link with the worn equipment, skills and mastery of the current character", async () => {
    const user = userEvent.setup();
    renderTab();

    await user.click(screen.getByRole("button", { name: "Kopiuj link" }));

    const link = new URL(await navigator.clipboard.readText());

    expect(link.origin + link.pathname).toBe("https://wiki.lootlog.pl/set");
    expect(decodeEquipmentSet(link.searchParams.get("set") ?? "")).toEqual({
      profession: "w",
      level: 230,
      items: { weapon: 1_001, helmet: 1_002, blessing: 1_003 },
      upgrades: {},
      skills: { 15: 10, 90: 5 },
      mastery: { actions: [89, -1], repeat: true },
      tactics: { mode: "queue", rules: [], fallback: "queue" },
    });
  });

  it("saves the character as a new wiki set named after its nick", async () => {
    const user = userEvent.setup();

    const requests = captureSaveRequests(
      Response.json(
        {
          id: "set-1",
          name: "Tester",
          description: "",
          code: "w230",
          createdAt: "2026-12-02T10:00:00.000Z",
          updatedAt: "2026-12-02T10:00:00.000Z",
        },
        { status: 201 },
      ),
    );

    renderTab();

    await user.click(
      screen.getByRole("button", { name: "Zapisz w moich postaciach" }),
    );

    expect(
      await screen.findByText("Zapisano „Tester” w Twoich postaciach na wiki."),
    ).toBeInTheDocument();
    expect(requests).toEqual([
      {
        method: "POST",
        path: "/users/@me/equipment-sets",
        body: { name: "Tester", code: expect.any(String) },
      },
    ]);
    expect(decodeEquipmentSet(String(requests[0]?.body.code)).items).toEqual({
      weapon: 1_001,
      helmet: 1_002,
      blessing: 1_003,
    });
  });

  it("explains the saved set limit when the wiki refuses a new set", async () => {
    const user = userEvent.setup();

    captureSaveRequests(
      Response.json(
        {
          message: "Equipment set limit reached",
          code: "USER_EQUIPMENT_SET_LIMIT_REACHED",
          details: { equipmentSetLimit: 5 },
        },
        { status: 409 },
      ),
    );

    renderTab();

    await user.click(
      screen.getByRole("button", { name: "Zapisz w moich postaciach" }),
    );

    expect(
      await screen.findByText(
        "Masz już 5 zapisanych postaci. Usuń którąś na wiki, żeby zapisać nową.",
      ),
    ).toBeInTheDocument();
  });
});

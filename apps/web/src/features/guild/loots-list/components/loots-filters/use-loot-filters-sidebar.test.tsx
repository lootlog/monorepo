// @vitest-environment happy-dom
import { createOrganizationTestWrapper } from "@/lib/testing/router";
import { initializeTestTranslations } from "@/lib/testing/i18n";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Storage as MemoryStorage } from "happy-dom";
import type { PropsWithChildren } from "react";
import { afterEach, assert, expect, it, vi } from "vitest";
import { useLootFiltersSidebar } from "./use-loot-filters-sidebar";
import { useQuickFilterDraft } from "./use-quick-filter-draft";

await initializeTestTranslations();

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const setup = async (url: string) => {
  const RouterWrapper = await createOrganizationTestWrapper(url);

  const client = new QueryClient();

  const wrapper = ({ children }: PropsWithChildren) => (
    <RouterWrapper>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </RouterWrapper>
  );

  return { wrapper, client };
};

it("recognizes a saved selection in a different order and toggles it off without offering a duplicate", async () => {
  vi.stubGlobal("localStorage", new MemoryStorage());

  const savedFilters = {
    npcLevelMin: "100",
    rarities: ["LEGENDARY", "HEROIC"],
  };

  localStorage.setItem(
    "loots-custom-quick-filters",
    JSON.stringify([
      { id: "custom-1", label: "High level drops", filters: savedFilters },
    ]),
  );

  const { wrapper, client } = await setup(
    "/guild-1?rarities=HEROIC,LEGENDARY&npcLevelMin=100&search=sword",
  );

  const { result, unmount } = renderHook(
    () => {
      const state = useLootFiltersSidebar();
      const draft = useQuickFilterDraft(state, null);

      return { ...state, draft };
    },
    { wrapper },
  );

  try {
    expect(result.current.isQuickFilterApplied(savedFilters)).toBe(true);
    expect(result.current.draft.duplicateLabel).toBe("High level drops");
    expect(
      result.current.isQuickFilterApplied({
        ...savedFilters,
        npcLevelMin: "101",
      }),
    ).toBe(false);
    expect(
      result.current.isQuickFilterApplied({
        ...savedFilters,
        rarities: ["LEGENDARY"],
      }),
    ).toBe(false);
    act(() => result.current.toggleQuickFilter(savedFilters));
    await waitFor(() => expect(result.current.filters.rarities).toEqual([]));
    expect(result.current.filters.npcLevelMin).toBe("");
    expect(result.current.filters.search).toBe("sword");
    expect(result.current.isQuickFilterApplied(savedFilters)).toBe(false);
    expect(
      JSON.parse(localStorage.getItem("loots-custom-quick-filters") ?? "[]")[0]
        .filters,
    ).toEqual(savedFilters);
  } finally {
    unmount();
    client.clear();
  }
});

it("edits a legacy shortcut without changing the live selection and restores its position after remount", async () => {
  vi.stubGlobal("localStorage", new MemoryStorage());
  localStorage.setItem(
    "loots-custom-quick-filters",
    JSON.stringify([
      { id: "custom-1", label: "Old", filters: { players: ["Ada"] } },
    ]),
  );

  const { wrapper, client } = await setup(
    "/guild-1?search=sword&npcLevelMin=200",
  );

  const editor = renderHook(
    () => {
      const state = useLootFiltersSidebar();
      const draft = useQuickFilterDraft(state, "custom-1");

      return { state, draft };
    },
    { wrapper },
  );

  try {
    const { result } = editor;

    act(() =>
      result.current.draft.fields.updateFilters({ itemLevelMax: "150" }),
    );
    expect(result.current.state.filters.itemLevelMax).toBe("");
    expect(result.current.state.filters.npcLevelMin).toBe("200");
    expect(result.current.draft.initialColor).toBe("default");
    act(() => result.current.draft.save("Ada 150", "heart", "orange"));
    act(() =>
      result.current.state.moveQuickFilter("custom-1", "default-legendary"),
    );
    editor.unmount();

    const sidebar = renderHook(useLootFiltersSidebar, { wrapper });
    const [saved] = sidebar.result.current.allQuickFilters;

    assert.isDefined(saved);
    expect(saved).toMatchObject({
      id: "custom-1",
      label: "Ada 150",
      iconKey: "heart",
      color: "orange",
      filters: { players: ["Ada"], itemLevelMax: "150" },
    });

    act(() => sidebar.result.current.toggleQuickFilter(saved.filters));
    await waitFor(() =>
      expect(sidebar.result.current.filters.players).toEqual(["Ada"]),
    );
    expect(sidebar.result.current.filters).toMatchObject({
      itemLevelMax: "150",
      npcLevelMin: "",
      search: "sword",
    });
    act(() => sidebar.result.current.handleRemoveCustomFilter(saved.id));
    expect(
      sidebar.result.current.allQuickFilters.some(
        (filter) => filter.id === saved.id,
      ),
    ).toBe(false);
    sidebar.unmount();
  } finally {
    client.clear();
  }
});

it("keeps an inverted range out of saved filters until both bounds are corrected", async () => {
  vi.stubGlobal("localStorage", new MemoryStorage());
  const { wrapper, client } = await setup("/guild-1");

  const { result, unmount } = renderHook(
    () => {
      const state = useLootFiltersSidebar();

      return { state, draft: useQuickFilterDraft(state, null) };
    },
    { wrapper },
  );

  try {
    act(() =>
      result.current.draft.fields.updateFilters({
        playerLevelMin: "200",
        playerLevelMax: "90",
      }),
    );
    act(() => result.current.draft.save("Levels", "star", "default"));
    expect(
      result.current.state.allQuickFilters.some(
        ({ label }) => label === "Levels",
      ),
    ).toBe(false);
    act(() =>
      result.current.draft.fields.updateFilters({ playerLevelMax: "200" }),
    );
    act(() => result.current.draft.save("Levels", "star", "default"));
    expect(
      result.current.state.allQuickFilters.find(
        ({ label }) => label === "Levels",
      )?.filters,
    ).toEqual({ playerLevelMin: "200", playerLevelMax: "200" });
  } finally {
    unmount();
    client.clear();
  }
});

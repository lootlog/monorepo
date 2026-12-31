import { createTestGuild } from "@/test/guild-fixtures";
import { setTestRuntimeGame } from "@/test/test-runtime-window";
import { render as renderUi, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { getGetWorldsByGuildIdQueryKey } from "@lootlog/client/main";
import { createGuildPreferencesTest } from "@/test/guild-preferences-test";
import { useSettingsStore } from "@/store/settings.store";
import { WorldSelector } from "./world-selector";

let harness: ReturnType<typeof createGuildPreferencesTest>;

const render = () => renderUi(<WorldSelector />, { wrapper: harness.wrapper });

describe("WorldSelector", () => {
  beforeEach(() => {
    harness = createGuildPreferencesTest();
    harness.queryClient.setQueryData(harness.guildsKey, [
      createTestGuild("guild-1", "Alpha"),
    ]);
    harness.queryClient.setQueryData(
      getGetWorldsByGuildIdQueryKey({ guildId: "guild-1" }),
      ["tempest"],
    );
    setTestRuntimeGame({
      hero: { characterId: "123" },
      world: "tempest",
    });
    useSettingsStore.setState({
      guildIdByCharId: { "123": "guild-1" },
      worldByGuildId: { "guild-1": "tempest" },
    });
  });

  it("renders when the selected guild is visible", () => {
    render();

    expect(screen.getByRole("combobox")).toBeInTheDocument();
  });

  it("does not render when every accessible guild is hidden", () => {
    harness.setPreferences({ hiddenGuildIds: ["guild-1"] });

    render();

    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });
});

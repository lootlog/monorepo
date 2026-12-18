// @vitest-environment happy-dom
import { createBattle, createBattleWarrior } from "@/lib/testing/battle";
import { initializeTestTranslations } from "@/lib/testing/i18n";
import { createOrganizationTestWrapper } from "@/lib/testing/router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { stubResultsTableViewport } from "@/lib/testing/viewport";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BattlesTable } from "./battles-table";

await initializeTestTranslations();

beforeEach(() => stubResultsTableViewport());

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("selects and clears a battle exactly once when clicking the whole selection cell", async () => {
  const Wrapper = await createOrganizationTestWrapper();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BattlesTable battles={[createBattle()]} />
    </QueryClientProvider>,
    { wrapper: Wrapper },
  );
  await screen.findByRole("checkbox", {
    name: "battlePanel.bulk.selectRow",
  });

  const checkbox = () =>
    screen.getByRole("checkbox", { name: "battlePanel.bulk.selectRow" });

  const clickSelectionCell = () => {
    const label = checkbox().parentElement?.querySelector("label");

    if (!label) throw new Error("Missing selection label");
    fireEvent.click(label);
  };

  clickSelectionCell();
  expect(checkbox().getAttribute("aria-checked")).toBe("true");
  clickSelectionCell();
  expect(checkbox().getAttribute("aria-checked")).toBe("false");
  fireEvent.click(checkbox());
  expect(checkbox().getAttribute("aria-checked")).toBe("true");
});

it("attributes poison to the attacker in a duel without tagging a solo fighter in a group battle", async () => {
  const Wrapper = await createOrganizationTestWrapper();

  const mage = createBattleWarrior({
    originalId: "mage",
    team: 1,
    name: "Mage",
    prof: "m",
    fireDamage: 100,
    poisonDamageTaken: 45,
  });

  const hunter = createBattleWarrior({
    originalId: "hunter",
    team: 2,
    name: "Hunter",
    prof: "h",
  });

  const duel = createBattle({
    type: "1v1",
    characterId: mage.originalId,
    warriors: [mage, hunter],
  });

  const group = createBattle({
    id: "group",
    type: "1v2",
    characterId: mage.originalId,
    warriors: [mage, hunter, createBattleWarrior({ team: 2 })],
  });

  render(
    <QueryClientProvider client={new QueryClient()}>
      <BattlesTable battles={[duel, group]} />
    </QueryClientProvider>,
    { wrapper: Wrapper },
  );

  await screen.findAllByRole("checkbox", {
    name: "battlePanel.bulk.selectRow",
  });
  expect(
    screen.getAllByRole("img", { name: "battlePanel.list.damageTags.fire" }),
  ).toHaveLength(1);
  expect(
    screen.getByRole("link", {
      name: /Hunter.*battlePanel.list.damageTags.poison/,
    }),
  ).toBeTruthy();
});

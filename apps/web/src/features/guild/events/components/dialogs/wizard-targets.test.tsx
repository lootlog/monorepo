// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  getGetMapsQueryKey,
  getGetMapTemplatesQueryKey,
} from "@lootlog/client/main";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { it, onTestFinished, expect, vi } from "vitest";
import { initializeTestTranslations } from "@/lib/testing/i18n";
import { getTargetPolicy } from "../../utils/target-policy";
import { WizardTargets } from "./wizard-targets";

await initializeTestTranslations();

it("adds new maps from a template without replacing any existing groups or checkpoints", () => {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  });

  onTestFinished(() => {
    cleanup();
    client.clear();
  });
  const guildId = "guild-1";

  const maps = [
    { id: 14, name: "Las" },
    { id: 17, name: "Miasto" },
  ];

  client.setQueryData(getGetMapsQueryKey(), maps);
  client.setQueryData(getGetMapTemplatesQueryKey({ guildId }), [
    { id: "source", name: "Północ", maps },
  ]);

  const existing = {
    mapId: 14,
    mapName: "Las",
    locationName: "Grupa",
    spotOverrides: [[4, 8]],
  };

  const target = {
    npcName: "Kotołak",
    policy: getTargetPolicy(),
    maps: [existing],
    locations: [{ name: "Grupa", order: 0 }],
  };

  const onChange = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <WizardTargets
        guildId={guildId}
        world="fobos"
        targets={[target]}
        onChange={onChange}
      />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Północ" }));
  expect(onChange).toHaveBeenCalledWith([
    { ...target, maps: [existing, { mapId: 17, mapName: "Miasto" }] },
  ]);
});

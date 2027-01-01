import { beforeEach, describe, expect, it, vi } from "vitest";
import { useNpcsStore } from "./npcs.store";

const createNpc = (id: number, nick: string) => ({
  id,
  templateId: id,
  x: 1,
  y: 2,
  icon: "npc.gif",
  name: nick,
  profession: "m",
  type: 3,
  weight: 90,
  level: 240,
});

describe("useNpcsStore", () => {
  beforeEach(() => {
    useNpcsStore.setState(useNpcsStore.getInitialState(), true);
    useNpcsStore.getState().clearNpcs();
  });

  it("keeps immutable npc snapshots while applying map changes", () => {
    const firstNpc = createNpc(501, "Pierwszy");
    useNpcsStore
      .getState()
      .replaceNpcs([
        firstNpc,
        createNpc(502, "Drugi"),
        createNpc(310_289, "Trzeci"),
      ]);
    const before = useNpcsStore.getState().npcsById;

    firstNpc.name = "Zmieniony poza storem";
    expect(useNpcsStore.getState().getNpc(501)?.name).toBe("Pierwszy");

    const updated = { ...createNpc(501, "Zaktualizowany"), x: 8 };
    useNpcsStore.getState().applyNpcBatch({
      removeIds: [502],
      upserts: [updated],
    });
    updated.x = 9;

    expect(before[501]?.x).toBe(1);
    expect(before[502]?.name).toBe("Drugi");
    expect(useNpcsStore.getState().getNpc(310_289)?.name).toBe("Trzeci");
    expect(useNpcsStore.getState().getNpc(501)).toEqual(
      expect.objectContaining({ name: "Zaktualizowany", x: 8 }),
    );
    expect(useNpcsStore.getState().getNpc(502)).toBeUndefined();
    expect(Object.isFrozen(useNpcsStore.getState().getNpc(501))).toBe(true);
    expect(useNpcsStore.getState().status).toBe("ready");
  });

  it("does not publish semantically unchanged batches", () => {
    const npc = createNpc(501, "Pierwszy");
    useNpcsStore.getState().replaceNpcs([npc]);
    const initialState = useNpcsStore.getState();
    const listener = vi.fn<Parameters<typeof useNpcsStore.subscribe>[0]>();
    const unsubscribe = useNpcsStore.subscribe(listener);

    useNpcsStore.getState().applyNpcBatch({
      removeIds: [999],
      upserts: [{ ...npc }],
    });

    expect(useNpcsStore.getState()).toBe(initialState);
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it("keeps a removed NPC identifiable on its map until the map changes", () => {
    const npc = createNpc(501, "Usunięty");
    useNpcsStore.getState().replaceNpcs([npc]);

    useNpcsStore.getState().applyNpcBatch({ removeIds: [501] });

    expect(useNpcsStore.getState().getNpc(501)).toBeUndefined();
    expect(useNpcsStore.getState().getMapNpc(501)).toEqual(npc);

    const respawned = { ...npc, x: 9 };
    useNpcsStore.getState().applyNpcBatch({ upserts: [respawned] });
    useNpcsStore.getState().applyNpcBatch({ removeIds: [501] });
    expect(useNpcsStore.getState().getMapNpc(501)).toEqual(respawned);

    useNpcsStore.getState().replaceNpcs([], true);
    expect(useNpcsStore.getState().getMapNpc(501)).toBeUndefined();
  });

  it("represents an empty but ready map without polling", () => {
    useNpcsStore.getState().replaceNpcs([], true);

    expect(useNpcsStore.getState()).toMatchObject({
      mapEpoch: 1,
      npcsById: {},
      status: "ready",
    });
  });
});

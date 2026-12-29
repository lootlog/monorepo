import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePartyStore } from "./party.store";
import {
  MARGONEM_RELATION,
  useSocialRelationsStore,
} from "./social-relations.store";

describe("runtime membership stores", () => {
  beforeEach(() => {
    useSocialRelationsStore.setState({ characters: {}, clans: {} });
    usePartyStore.getState().clearParty();
  });

  it("does not publish a semantically identical party", () => {
    const members = [
      {
        accountId: "1",
        characterId: "2",
        currentHp: 100,
        icon: "hero.gif",
        isLeader: true,
        maxHp: 100,
        name: "Hero",
        profession: "w",
      },
    ] as const;

    usePartyStore.getState().replaceParty(members);
    const currentMembers = usePartyStore.getState().members;
    const subscriber = vi.fn<Parameters<typeof usePartyStore.subscribe>[0]>();
    const unsubscribe = usePartyStore.subscribe(subscriber);

    usePartyStore.getState().replaceParty([{ ...members[0] }]);

    expect(usePartyStore.getState().members).toBe(currentMembers);
    expect(subscriber).not.toHaveBeenCalled();
    unsubscribe();
  });

  it("applies a map's relation changes in order without changing the prior snapshot", () => {
    const scopes = { character: "hero", clan: "hero-clan" };
    const { observePlayers } = useSocialRelationsStore.getState();

    observePlayers(scopes, [
      { characterId: "2", relation: MARGONEM_RELATION.FRIEND },
      { characterId: "3", relation: MARGONEM_RELATION.ENEMY },
      { characterId: "4", clanId: 7, relation: MARGONEM_RELATION.CLAN_ALLY },
    ]);
    const previous = useSocialRelationsStore.getState();

    observePlayers(scopes, [
      { characterId: "2", relation: MARGONEM_RELATION.ENEMY },
      { characterId: "3", relation: MARGONEM_RELATION.FRIEND },
      { characterId: "4", clanId: 7, relation: MARGONEM_RELATION.CLAN_ENEMY },
      { characterId: "5", clanId: 8, relation: MARGONEM_RELATION.CLAN_ALLY },
      { characterId: "6", clanId: 8, relation: MARGONEM_RELATION.NONE },
    ]);

    const current = useSocialRelationsStore.getState();
    expect(current.characters.hero).toEqual({
      friends: { "3": true },
      enemies: { "2": true },
    });
    expect(current.clans["hero-clan"]).toEqual({ "7": "enemy" });
    expect(previous.characters.hero).toEqual({
      friends: { "2": true },
      enemies: { "3": true },
    });
    expect(previous.clans["hero-clan"]).toEqual({ "7": "ally" });
  });

  it("does not publish when players met on the map confirm known relations", () => {
    const scopes = { character: "hero", clan: "hero-clan" };

    const observations = [
      { characterId: "2", relation: MARGONEM_RELATION.FRIEND },
      { characterId: "3", clanId: 7, relation: MARGONEM_RELATION.CLAN_ALLY },
    ];

    useSocialRelationsStore.getState().observePlayers(scopes, observations);

    const subscriber =
      vi.fn<Parameters<typeof useSocialRelationsStore.subscribe>[0]>();

    const unsubscribe = useSocialRelationsStore.subscribe(subscriber);

    useSocialRelationsStore.getState().observePlayers(scopes, observations);

    expect(subscriber).not.toHaveBeenCalled();
    unsubscribe();
  });
});

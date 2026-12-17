import { useGetUserCharacters } from "@lootlog/client/battlelog";

const NO_CHARACTERS: never[] = [];

export const useBattleCharacters = () =>
  useGetUserCharacters().data?.characters ?? NO_CHARACTERS;

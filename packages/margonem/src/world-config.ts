export type WorldConfig = {
  getDropDestroyLvl?: () => number;
  getWorldName: () => string;
  getNpcResp: () => number;
};

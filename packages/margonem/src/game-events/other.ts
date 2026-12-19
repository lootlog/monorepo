type OtherMovement = {
  x: number;
  y: number;
  dir: number;
};

export type OtherDelete =
  | {
      action: "REMOVE";
    }
  | {
      del: number;
    };

export type OtherCreate = {
  action: "CREATE";
  account: number;
  nick: string;
  icon: string;
  x: number;
  y: number;
  dir?: number;
  stasis?: number;
  stasis_incoming_seconds?: unknown;
  rights?: unknown;
  lvl: number;
  oplvl?: unknown;
  prof: string;
  attr?: unknown;
  is_blessed?: unknown;
  relation: number;
  clan?: { id: number; name: string };
  pet?: { name: string; outfit: string; elite: number; action: number };
  wanted?: number;
  guest?: number;
  matchmaking_champion?: number;
  sex?: boolean;
};

export type OtherUpdate = Partial<
  Pick<OtherCreate, "x" | "y" | "dir" | "stasis" | "lvl" | "relation" | "clan">
>;

export type OtherEntry =
  | OtherMovement
  | OtherDelete
  | OtherUpdate
  | OtherCreate;

export type Other = Record<string, OtherEntry>;

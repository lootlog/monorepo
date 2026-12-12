export const seededRandom = (seed: number) => {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
};

export const fightSeed = (seed: number, run: number) =>
  (seed + Math.imul(run, 0x9e3779b9)) >>> 0;

export const randomSeed = () =>
  crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

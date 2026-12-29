const gusts = [
  [504, 1.5],
  [449, 0.64],
  [417, 0.95],
  [364, 0.72],
  [321, 1.35],
  [283, 0.8],
  [225, 1.05],
  [192, 0.65],
  [145, 1.6],
  [94, 0.75],
  [43, 0.93],
  [3, 0.68],
] as const;

export const windAt = (seconds: number) => {
  const cycle = seconds % 550;
  const [start, strength] = gusts.find(([at]) => cycle >= at) ?? [0, 0];
  const age = cycle - start;

  const gust = (delay: number, length: number) => {
    const phase = (age - delay) / length;

    return phase > 0 && phase < 1
      ? strength * Math.sin(phase * Math.PI) ** 2
      : 0;
  };

  return { age, strength, gust };
};

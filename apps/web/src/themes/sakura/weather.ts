export const windAt = (seconds: number) => {
  const cycle = seconds % 161;
  const start = cycle >= 145 ? 145 : cycle >= 94 ? 94 : cycle >= 36 ? 36 : 0;
  const age = cycle - start;

  const strength =
    start === 145 ? 1.6 : start === 94 ? 0.86 : start === 36 ? 0.6 : 0;

  const gust = (delay: number, length: number) => {
    const phase = (age - delay) / length;

    return phase > 0 && phase < 1
      ? strength * Math.sin(phase * Math.PI) ** 2
      : 0;
  };

  return { age, strength, gust };
};

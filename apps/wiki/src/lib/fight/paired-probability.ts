const lowerBinomialTail = (n: number, limit: number) => {
  if (limit < 0) return 0;

  let logProbability = -n * Math.LN2;

  for (let k = 1; k <= limit; k += 1) {
    logProbability += Math.log((n - k + 1) / k);
  }

  let probability = Math.exp(logProbability);
  let tail = probability;

  for (let k = limit; k > 0; k -= 1) {
    probability *= k / (n - k + 1);
    tail += probability;
  }

  return tail;
};

export const regressionProbability = (worse: number, better: number) => {
  const count = worse + better;

  return worse > better
    ? lowerBinomialTail(count, better)
    : 1 - lowerBinomialTail(count, worse - 1);
};

const POLL_INTERVAL_MS = 10;

export const waitFor = async (
  predicate: () => boolean | Promise<boolean>,
  timeoutMs = 5_000,
): Promise<void> => {
  const deadline = performance.now() + timeoutMs;

  while (!(await predicate())) {
    if (performance.now() >= deadline)
      throw new Error(`Condition not met within ${timeoutMs} ms`);
    await Bun.sleep(POLL_INTERVAL_MS);
  }
};

function defineMissing<Target extends object, Name extends keyof Target>(
  target: Target,
  name: Name,
  value: Target[Name],
): void {
  if (name in target) return;

  Object.defineProperty(target, name, {
    value,
    writable: true,
    configurable: true,
  });
}

defineMissing(Promise, "withResolvers", function withResolvers<
  T,
>(this: PromiseConstructor): PromiseWithResolvers<T> {
  let resolve!: PromiseWithResolvers<T>["resolve"];
  let reject!: PromiseWithResolvers<T>["reject"];

  const promise = new this<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });

  return { promise, resolve, reject };
});

defineMissing(Array.prototype, "toSorted", function toSorted<
  T,
>(this: T[], compareFn?: (left: T, right: T) => number): T[] {
  return Array.from(this).sort(compareFn);
});

defineMissing(Array.prototype, "toReversed", function toReversed<
  T,
>(this: T[]): T[] {
  return Array.from(this).reverse();
});

defineMissing(Object, "groupBy", function groupBy<
  Key extends PropertyKey,
  T,
>(items: Iterable<T>, keySelector: (item: T, index: number) => Key): Partial<
  Record<Key, T[]>
> {
  const groups: Partial<Record<Key, T[]>> = Object.create(null);
  let index = 0;

  for (const item of items) {
    const key = keySelector(item, index++);
    (groups[key] ??= []).push(item);
  }

  return groups;
});

defineMissing(
  AbortSignal,
  "any",
  function any(signals: Iterable<AbortSignal>): AbortSignal {
    const sources = Array.from(signals);
    const controller = new AbortController();
    const alreadyAborted = sources.find((signal) => signal.aborted);

    if (alreadyAborted) {
      controller.abort(alreadyAborted.reason);

      return controller.signal;
    }

    for (const source of sources) {
      source.addEventListener("abort", () => controller.abort(source.reason), {
        once: true,
        signal: controller.signal,
      });
    }

    return controller.signal;
  },
);

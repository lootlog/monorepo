import { afterEach, describe, expect, it, vi } from "vitest";

const natives = {
  withResolvers: Promise.withResolvers,
  toSorted: Array.prototype.toSorted,
  toReversed: Array.prototype.toReversed,
  groupBy: Object.groupBy,
  any: AbortSignal.any,
};

const restoreNatives = () => {
  Object.defineProperty(Promise, "withResolvers", {
    value: natives.withResolvers,
    writable: true,
    configurable: true,
  });
  Object.defineProperty(Array.prototype, "toSorted", {
    value: natives.toSorted,
    writable: true,
    configurable: true,
  });
  Object.defineProperty(Array.prototype, "toReversed", {
    value: natives.toReversed,
    writable: true,
    configurable: true,
  });
  Object.defineProperty(Object, "groupBy", {
    value: natives.groupBy,
    writable: true,
    configurable: true,
  });
  Object.defineProperty(AbortSignal, "any", {
    value: natives.any,
    writable: true,
    configurable: true,
  });
};

const installPolyfillsOnChrome109 = async () => {
  Reflect.deleteProperty(Promise, "withResolvers");
  Reflect.deleteProperty(Array.prototype, "toSorted");
  Reflect.deleteProperty(Array.prototype, "toReversed");
  Reflect.deleteProperty(Object, "groupBy");
  Reflect.deleteProperty(AbortSignal, "any");
  vi.resetModules();
  await import("./polyfills");
};

describe("Chrome 109 polyfills", () => {
  afterEach(restoreNatives);

  it("keeps native implementations where the browser has them", async () => {
    vi.resetModules();
    await import("./polyfills");

    expect(Promise.withResolvers).toBe(natives.withResolvers);
    expect(Array.prototype.toSorted).toBe(natives.toSorted);
    expect(Object.groupBy).toBe(natives.groupBy);
    expect(AbortSignal.any).toBe(natives.any);
  });

  it("matches native array copies without mutating the source", async () => {
    const source = [3, undefined, 1, 2];

    const expectedSorted = natives.toSorted.call(
      source,
      (a, b) => (a ?? 0) - (b ?? 0),
    );

    const expectedReversed = natives.toReversed.call(source);

    await installPolyfillsOnChrome109();

    expect(source.toSorted((a, b) => (a ?? 0) - (b ?? 0))).toEqual(
      expectedSorted,
    );
    expect([3, 1, 2].toSorted()).toEqual([1, 2, 3]);
    expect(source.toReversed()).toEqual(expectedReversed);
    expect(source).toEqual([3, undefined, 1, 2]);
    expect(Object.keys(Array.prototype)).not.toContain("toSorted");
  });

  it("matches native Object.groupBy", async () => {
    const items = ["ant", "bee", "cat", "ape"];

    const keyOf = (item: string, index: number) =>
      index === 3 ? "last" : item[0]!;

    const expected = natives.groupBy(items, keyOf);

    await installPolyfillsOnChrome109();
    const grouped = Object.groupBy(items, keyOf);

    expect(grouped).toEqual(expected);
    expect(Object.getPrototypeOf(grouped)).toBeNull();
  });

  it("resolves and rejects through Promise.withResolvers", async () => {
    await installPolyfillsOnChrome109();

    const resolved = Promise.withResolvers<string>();
    resolved.resolve("hello");
    const rejected = Promise.withResolvers<never>();
    rejected.reject(new Error("closed"));

    await expect(resolved.promise).resolves.toBe("hello");
    await expect(rejected.promise).rejects.toThrow("closed");
  });

  it("aborts AbortSignal.any with the first source's reason", async () => {
    await installPolyfillsOnChrome109();

    const first = new AbortController();
    const second = new AbortController();
    const combined = AbortSignal.any([first.signal, second.signal]);

    expect(combined.aborted).toBe(false);
    second.abort("timeout");
    first.abort("cancelled");

    expect(combined.aborted).toBe(true);
    expect(combined.reason).toBe("timeout");
    expect(AbortSignal.any([first.signal]).reason).toBe("cancelled");
  });
});

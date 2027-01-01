import { Predicate, Schema } from "effect";

const SettingsJsonRecordSchema = Schema.Record(Schema.String, Schema.Json);

export type SettingsJsonRecord = Record<string, Schema.Json>;

export const decodeSettingsRecord = Schema.decodeUnknownSync(
  SettingsJsonRecordSchema,
);

export const isSettingsRecord = (
  value: Schema.Json | undefined,
): value is SettingsJsonRecord => Predicate.isObject(value);

const FORBIDDEN_SEGMENTS = new Set(["__proto__", "constructor", "prototype"]);

const TIMER_COLOR_PREFIX = "timers.timersColors.";

const splitPath = (path: string) =>
  path.startsWith(TIMER_COLOR_PREFIX)
    ? ["timers", "timersColors", path.slice(TIMER_COLOR_PREFIX.length)]
    : path.split(".");

const splitWritablePath = (path: string) => {
  const segments = splitPath(path);

  for (const segment of segments) {
    if (FORBIDDEN_SEGMENTS.has(segment)) {
      throw new Error(`Unsafe setting path: ${path}`);
    }
  }

  return segments;
};

const MISSING_PATH = Symbol("missing-settings-path");

const readPath = (
  value: SettingsJsonRecord,
  path: string,
): Schema.Json | undefined | typeof MISSING_PATH => {
  let currentValue: Schema.Json | undefined = value;

  for (const segment of splitPath(path)) {
    if (!isSettingsRecord(currentValue) || !(segment in currentValue)) {
      return MISSING_PATH;
    }

    currentValue = currentValue[segment];
  }

  return currentValue;
};

export const getPath = (
  value: SettingsJsonRecord,
  path: string,
): Schema.Json | undefined => {
  const result = readPath(value, path);

  return result === MISSING_PATH ? undefined : result;
};

export const setPath = (
  target: SettingsJsonRecord,
  path: string,
  value: Schema.Json,
) => {
  const segments = splitWritablePath(path);
  const finalSegment = segments.pop();

  if (!finalSegment) {
    return;
  }

  let currentTarget = target;

  for (const segment of segments) {
    const nestedValue = currentTarget[segment];
    const child = isSettingsRecord(nestedValue) ? nestedValue : {};
    currentTarget[segment] = child;
    currentTarget = child;
  }

  currentTarget[finalSegment] = structuredClone(value);
};

export const unsetPath = (target: SettingsJsonRecord, path: string) => {
  const segments = splitWritablePath(path);
  const finalSegment = segments.pop();

  if (!finalSegment) {
    return;
  }

  const parents: Array<{ parent: SettingsJsonRecord; segment: string }> = [];
  let currentTarget = target;

  for (const segment of segments) {
    const nestedValue = currentTarget[segment];

    if (!isSettingsRecord(nestedValue)) {
      return;
    }

    parents.push({ parent: currentTarget, segment });
    currentTarget = nestedValue;
  }

  delete currentTarget[finalSegment];

  for (const { parent, segment } of parents.reverse()) {
    const nestedValue = parent[segment];

    if (
      isSettingsRecord(nestedValue) &&
      Object.keys(nestedValue).length === 0
    ) {
      delete parent[segment];
    }
  }
};

export const collectLeafPaths = (
  value: SettingsJsonRecord,
  prefix = "",
): Array<{ path: string; value: Schema.Json }> => {
  const paths: Array<{ path: string; value: Schema.Json }> = [];

  for (const [key, nestedValue] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;

    if (isSettingsRecord(nestedValue)) {
      const nestedPaths = collectLeafPaths(nestedValue, path);

      if (nestedPaths.length > 0) {
        paths.push(...nestedPaths);
        continue;
      }
    }

    paths.push({ path, value: nestedValue });
  }

  return paths;
};

export const pathsOverlap = (leftPath: string, rightPath: string) =>
  leftPath === rightPath ||
  (!rightPath.startsWith(TIMER_COLOR_PREFIX) &&
    leftPath.startsWith(`${rightPath}.`)) ||
  (!leftPath.startsWith(TIMER_COLOR_PREFIX) &&
    rightPath.startsWith(`${leftPath}.`));

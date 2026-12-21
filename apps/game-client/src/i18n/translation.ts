import { Predicate } from "effect";
import { once } from "es-toolkit";
import { TRANSLATIONS } from "./resources";

export const LANGUAGE = "pl";

type TranslationTree = { [key: string]: string | TranslationTree };

type TranslationValue = string | number | boolean | null | undefined;

type TranslationOptions = {
  count?: number;
  defaultValue?: string;
  ns?: string;
  [value: string]: TranslationValue;
};

export type TFunction = (key: string, options?: TranslationOptions) => string;

type TranslationScope = {
  namespaces: readonly string[];
  keyPrefix?: string;
};

const translations: TranslationTree = TRANSLATIONS;

const getPluralRules = once(() => new Intl.PluralRules(LANGUAGE));

const INTERPOLATION = /\{\{\s*(\w+)\s*\}\}/g;

const NAMESPACED_KEY = /^(\w+):(.+)$/s;

const isTree = (
  value: string | TranslationTree | undefined,
): value is TranslationTree =>
  value !== undefined && !Predicate.isString(value);

const readPath = (tree: TranslationTree, path: string) => {
  let node: string | TranslationTree | undefined = tree;

  for (const segment of path.split(".")) {
    if (!isTree(node) || !Object.hasOwn(node, segment)) return undefined;
    node = node[segment];
  }

  return Predicate.isString(node) ? node : undefined;
};

const interpolate = (text: string, values: TranslationOptions) =>
  text.replace(INTERPOLATION, (_placeholder, name: string) =>
    String(values[name] ?? ""),
  );

const findText = (
  namespaces: readonly string[],
  path: string,
  count: number | undefined,
) => {
  for (const namespace of namespaces) {
    const tree = namespace === "" ? translations : translations[namespace];

    if (!isTree(tree)) continue;

    const text =
      (count === undefined
        ? undefined
        : readPath(tree, `${path}_${getPluralRules().select(count)}`)) ??
      readPath(tree, path);

    if (text !== undefined) return text;
  }

  return undefined;
};

const createTranslator =
  ({ namespaces, keyPrefix }: TranslationScope): TFunction =>
  (key, options = {}) => {
    const namespaced = NAMESPACED_KEY.exec(key);

    const keyNamespace =
      namespaced?.[1] !== undefined && isTree(translations[namespaced[1]])
        ? namespaced[1]
        : undefined;

    const ownKey = keyNamespace === undefined ? key : (namespaced?.[2] ?? key);

    const path = keyPrefix === undefined ? ownKey : `${keyPrefix}.${ownKey}`;
    const namespace = options.ns ?? keyNamespace;

    const text =
      findText(
        namespace === undefined ? namespaces : [namespace],
        path,
        options.count,
      ) ??
      options.defaultValue ??
      path;

    return text.includes("{{") ? interpolate(text, options) : text;
  };

const translators = new Map<string, { t: TFunction }>();

const scopedTranslation = (
  namespace: string | readonly string[] = "",
  keyPrefix?: string,
) => {
  const namespaces = Predicate.isString(namespace) ? [namespace] : namespace;
  const id = `${namespaces.join(",")}|${keyPrefix ?? ""}`;
  const cached = translators.get(id);

  if (cached) return cached;

  const translation = { t: createTranslator({ namespaces, keyPrefix }) };

  translators.set(id, translation);

  return translation;
};

export const getFixedT = (
  namespace?: string | readonly string[],
  keyPrefix?: string,
) => scopedTranslation(namespace, keyPrefix).t;

export const translate = getFixedT();

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const mergeInto = (target: TranslationTree, source: TranslationTree) => {
  for (const [key, value] of Object.entries(source)) {
    if (UNSAFE_KEYS.has(key)) continue;

    const existing = Object.hasOwn(target, key) ? target[key] : undefined;

    if (isTree(value) && isTree(existing)) mergeInto(existing, value);
    else target[key] = value;
  }
};

export const addTranslations = (additions: TranslationTree) => {
  mergeInto(translations, additions);
};

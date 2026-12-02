import {
  formatItemDisplayValue,
  getItemStatTemplateValues,
  ITEM_STAT_TAG_CLASS_NAMES,
  type ItemDisplayValue,
} from "@lootlog/ui/components/item-stat-utils";
import { createTranslationLookup } from "@lootlog/ui/i18n/translation-lookup";
import itemStats from "@lootlog/ui/i18n/translations/item-stats.json";

const translations = createTranslationLookup(itemStats);

const resolveTranslation = (path: string) =>
  translations.get(
    path.startsWith("itemStats.") ? path.slice("itemStats.".length) : path,
  );

const ITEM_STAT_TAG_NAMES = Object.keys(ITEM_STAT_TAG_CLASS_NAMES).join("|");

export const itemStatTagPattern = () =>
  new RegExp(`<(${ITEM_STAT_TAG_NAMES})>(.*?)</\\1>`, "gs");

export const itemStatTemplate = (displayValue: ItemDisplayValue) => {
  const template = displayValue.key && resolveTranslation(displayValue.key);

  if (!template) return undefined;

  const values: Partial<Record<string, string | number | boolean>> =
    getItemStatTemplateValues(
      displayValue,
      (key, fallback) => resolveTranslation(key) ?? fallback,
    );

  return template.replace(/{{\s*(\w+)\s*}}/g, (_match, name: string) =>
    String(values[name] ?? ""),
  );
};

const unwrapTags = (template: string, pattern: () => RegExp) => {
  let text = template;
  let untagged = text.replace(pattern(), "$2");

  while (untagged !== text) {
    text = untagged;
    untagged = text.replace(pattern(), "$2");
  }

  return text;
};

const stripItemStatTags = (template: string) =>
  unwrapTags(template, itemStatTagPattern);

const NON_VALUE_TAG_NAMES = Object.keys(ITEM_STAT_TAG_CLASS_NAMES)
  .filter((name) => name !== "value")
  .join("|");

const nonValueTagPattern = () =>
  new RegExp(`<(${NON_VALUE_TAG_NAMES})>(.*?)</\\1>`, "gs");

export const itemStatText = (displayValue: ItemDisplayValue) => {
  if (!displayValue.key) return "";

  const template = itemStatTemplate(displayValue);

  if (!template) {
    return `${displayValue.key}: ${formatItemDisplayValue(displayValue.value)}`;
  }

  return stripItemStatTags(template);
};

const VALUE_TAG = /<value>.*?<\/value>/gs;

export type ItemStatParts = {
  label: string;
  valueTemplate: string | undefined;
};

export const itemStatParts = (
  displayValue: ItemDisplayValue,
): ItemStatParts => {
  const template = itemStatTemplate(displayValue);

  if (!template) {
    return {
      label: displayValue.key ?? "",
      valueTemplate: `<value>${formatItemDisplayValue(displayValue.value)}</value>`,
    };
  }

  const flat = unwrapTags(template, nonValueTagPattern);

  const values = [...flat.matchAll(VALUE_TAG)];
  const first = values[0];
  const last = values[values.length - 1];

  if (!first || !last) {
    return { label: stripItemStatTags(template), valueTemplate: undefined };
  }

  const end = last.index + last[0].length;
  const before = stripItemStatTags(flat.slice(0, first.index)).trim();
  const after = stripItemStatTags(flat.slice(end)).trim();

  return {
    label: [before, before && after ? "…" : "", after]
      .filter(Boolean)
      .join(" ")
      .replace(/:$/, ""),
    valueTemplate: flat.slice(first.index, end),
  };
};

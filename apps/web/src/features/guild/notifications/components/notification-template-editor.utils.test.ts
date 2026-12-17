import { expect, it } from "vitest";
import { loadAuthenticatedTranslations } from "@/i18n/config";
import { getDefaultContentTemplate } from "../utils/notification-rule-form-values.utils";
import {
  getTemplateVariableKeys,
  renderTemplatePreview,
} from "./notification-template-editor.utils";

await loadAuthenticatedTranslations();

const cases: {
  trigger: Parameters<typeof getDefaultContentTemplate>[0];
  values: Record<string, string>;
}[] = [
  {
    trigger: "GUILD_LOOT_DROPPED",
    values: { itemNames: "Miecz", world: "Berufs" },
  },
  {
    trigger: "PARTY_GATHERING_CREATED",
    values: { description: "Zbiórka", organizerName: "Grimm", world: "Berufs" },
  },
  {
    trigger: "PERIODIC_DIGEST",
    values: {
      ruleName: "Podsumowanie",
      periodLabel: "7 dni",
      totalKills: "123",
      totalLoots: "42",
      topNpcs: "Tanroth",
    },
  },
];

it.each(cases)(
  "previews $trigger with only variables the dispatcher can fill",
  ({ trigger, values }) => {
    const preview = renderTemplatePreview(
      getDefaultContentTemplate(trigger),
      values,
    );

    for (const value of Object.values(values)) expect(preview).toContain(value);

    expect(preview).not.toContain("{{");
    expect(new Set(getTemplateVariableKeys(trigger))).toEqual(
      new Set(Object.keys(values)),
    );
  },
);

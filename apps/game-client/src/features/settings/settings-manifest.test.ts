import { expect, it } from "vitest";
import {
  resolveSettingsPath,
  SETTINGS_DOMAIN_VALUES,
  SETTINGS_SUBSECTION_VALUES,
} from "@/constants/settings-tabs";
import { SETTINGS_MANIFEST } from "./settings-manifest";

it("reopens every saved section under its current domain and defaults to its first section", () => {
  const domains = SETTINGS_MANIFEST.map(({ id }) => id);

  const sections = SETTINGS_MANIFEST.flatMap(({ subsections }) =>
    subsections.map(({ id }) => id),
  );

  expect(domains.toSorted()).toEqual(SETTINGS_DOMAIN_VALUES.toSorted());
  expect(sections.toSorted()).toEqual(SETTINGS_SUBSECTION_VALUES.toSorted());

  for (const { id, subsections } of SETTINGS_MANIFEST) {
    expect(resolveSettingsPath(id)).toEqual({
      domain: id,
      subsection: subsections[0].id,
    });

    for (const subsection of subsections) {
      expect(resolveSettingsPath(undefined, subsection.id)).toEqual({
        domain: id,
        subsection: subsection.id,
      });
    }
  }
});

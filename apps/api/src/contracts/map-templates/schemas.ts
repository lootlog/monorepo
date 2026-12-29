import * as Schema from "effect/Schema";
import { MapTemplateResponseSchema } from "#src/map-templates/map-template.schema";

export const MapTemplateOrganizationPath = Schema.Struct({
  guildId: Schema.String,
});

export const MapTemplatesResponse = Schema.Array(MapTemplateResponseSchema);

export const MapTemplatePath = Schema.Struct({
  templateId: Schema.String,
  guildId: Schema.String,
});

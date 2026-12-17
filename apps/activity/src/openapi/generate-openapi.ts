import { writeOpenApiDocument } from "@lootlog/protocol/openapi/document";
import { ActivityApi } from "#src/http-api/activity-api";

await writeOpenApiDocument(
  ActivityApi,
  new URL("../../openapi.yaml", import.meta.url),
);

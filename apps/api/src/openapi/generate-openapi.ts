import { writeOpenApiDocument } from "@lootlog/protocol/openapi/document";
import { LootlogApi } from "../http-api/lootlog-api.js";

await writeOpenApiDocument(
  LootlogApi,
  new URL("../../openapi.yaml", import.meta.url),
);

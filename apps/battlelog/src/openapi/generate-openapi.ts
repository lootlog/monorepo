import { writeOpenApiDocument } from "@lootlog/protocol/openapi/document";
import { BattlelogApi } from "../http-api/battlelog-api.js";

await writeOpenApiDocument(
  BattlelogApi,
  new URL("../../openapi.yaml", import.meta.url),
);

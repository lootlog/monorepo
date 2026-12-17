import { writeOpenApiDocument } from "@lootlog/protocol/openapi/document";
import { SearchApi } from "#src/http-api/search-api";

await writeOpenApiDocument(
  SearchApi,
  new URL("../../openapi.yaml", import.meta.url),
);

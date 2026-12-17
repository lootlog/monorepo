import { writeOpenApiDocument } from "@lootlog/protocol/openapi/document";
import { CatalogApi } from "#src/http-api/catalog-api";

await writeOpenApiDocument(
  CatalogApi,
  new URL("../../openapi.yaml", import.meta.url),
);

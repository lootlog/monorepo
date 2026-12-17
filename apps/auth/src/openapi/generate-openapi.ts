import { writeOpenApiDocument } from "@lootlog/protocol/openapi/document";
import { AuthApi } from "#src/http-api/auth-api";

await writeOpenApiDocument(
  AuthApi,
  new URL("../../openapi.yaml", import.meta.url),
);

import { writeOpenApiDocument } from "@lootlog/protocol/openapi/document";
import { GatewayApi } from "../http-api/gateway-api.js";

await writeOpenApiDocument(
  GatewayApi,
  new URL("../../openapi.yaml", import.meta.url),
);

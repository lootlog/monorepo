import { decodeOpenApiDocument } from "./generation.js";
import { sanitizeOpenApiDocument } from "@lootlog/protocol/openapi";

export default function transformOpenApiDocument(inputDocument: unknown) {
  return decodeOpenApiDocument(sanitizeOpenApiDocument(inputDocument));
}

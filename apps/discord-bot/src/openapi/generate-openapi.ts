import { writeOpenApiDocument } from "@lootlog/protocol/openapi/document";
import { DiscordBotApi } from "#src/http-api/discord-bot-api";

await writeOpenApiDocument(
  DiscordBotApi,
  new URL("../../openapi.yaml", import.meta.url),
);
